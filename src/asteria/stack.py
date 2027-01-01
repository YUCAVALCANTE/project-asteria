"""Add up every sector of one star, years apart, to reach smaller planets.

One passage of a small planet is lost in the noise. Each window of the curve
gets a depth and an error, and the depths are folded on hundreds of thousands
of orbits. The passages add up only on the orbit of the planet.

The public report has counts. The name of a star with an unlisted signal goes
only to the private message, never to the repository, the log or an artifact.
"""

import hashlib
import os
import sys
import time
import warnings
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy.ndimage import median_filter

from . import sky
from .batch import ROOT, write
from .dips import DEEPEST, STEP, box, grid, noise

try:
    from numba import njit
except ImportError:  # The tests use short curves, where plain Python is enough.

    def njit(**_):
        return lambda function: function


PROTOCOL = "26.1"
PATH = ROOT / "watch" / "stack.json"
HOURS = (2, 3, 4, 6, 8)
SHORTEST, LONGEST = 2.0, 100.0
# Slow changes of the star, longer than this many days, are removed.
WINDOW = 2.0
# A single dip cannot carry the sum: above this ratio it counts as this ratio.
CEILING = 5
# Cuts chosen on 140 stars with planets and 120 without, upside down as well.
POWER = 8
EXCESS = 7.5
# Stars seen at least this many times, up to this many sectors each.
SEEN, MOST = 8, 30
LIMIT = 800
MIRROR = 4
CONTROLS = 40
PIXELS = 6


def flatten(y):
    """Remove slow changes in 10 minute bins. Long gaps split the curve."""
    good = np.flatnonzero(np.isfinite(y))
    result = np.full(len(y), np.nan)
    size = round(WINDOW / STEP) // 2 * 2 + 1
    for part in np.split(good, np.flatnonzero(np.diff(good) > 0.5 / STEP) + 1):
        if len(part) < 2 or part[-1] - part[0] < 1 / STEP:
            continue
        full = np.interp(np.arange(part[0], part[-1] + 1), part, y[part])
        trend = median_filter(full, size=size, mode="reflect")
        if np.all(trend > 0):
            result[part] = y[part] / trend[part - part[0]]
    return result


def binned(rows):
    """Time and light of each sector in 10 minute bins, still with slow changes."""
    return [grid(c[0], np.where(c[3], c[1], np.nan)) for _, c, _ in rows]


def clean(parts, flip=False):
    """Flat curves, in order of time. Upside down, any dip is a false alarm."""
    rows = [(t, flatten(y)) for t, y in sorted(parts, key=lambda p: p[0][0])]
    return [(t, 2 - y if flip else y) for t, y in rows if np.isfinite(y).sum() > 500]


@njit(cache=True, nogil=True)
def fold(t, value, weight, width, periods):
    """Best moment of each orbit: sum of weighted depths over the square root
    of the sum of weights."""
    power = np.zeros(len(periods), np.float32)
    epoch = np.zeros(len(periods), np.float64)
    size = int(periods.max() / width) + 2
    top, base = np.zeros(size, np.float32), np.zeros(size, np.float32)
    for k in range(len(periods)):
        n = int(periods[k] / width)
        rate = 1 / periods[k]
        top[:n] = 0
        base[:n] = 0
        for i in range(len(t)):
            x = t[i] * rate
            j = int((x - int(x)) * n)
            top[j] += value[i]
            base[j] += weight[i]
        best, place = 0.0, 0
        for j in range(n):
            if base[j] > 0 and top[j] > 0:
                s = top[j] * top[j] / base[j]
                if s > best:
                    best, place = s, j
        power[k] = np.sqrt(best)
        epoch[k] = (place + 0.5) / n * periods[k]
    return power, epoch


def windows(parts, hours):
    """Time, depth and error of every window of this duration, all sectors."""
    rows = []
    for t, y in parts:
        depth = box(y, hours)[0]
        spread = noise(depth)
        if spread > 0:
            seen = np.isfinite(depth)
            rows.append((t[seen], depth[seen], np.full(seen.sum(), spread)))
    if not rows:
        return None
    return tuple(np.concatenate(v) for v in zip(*rows, strict=True))


def limited(depth, error, ceiling=CEILING):
    return np.clip(depth / error, -ceiling, ceiling)


def total(depth, error, ceiling=CEILING):
    """Joint significance of several windows, the closest measured the heaviest."""
    ratio = limited(depth, error, ceiling)
    return float((ratio / error).sum() / np.sqrt((error**-2.0).sum()))


def passages(series, period, epoch):
    """Number of the orbit, time, depth and error where a dip is expected."""
    t, depth, error = series
    turns = np.arange(
        np.ceil((t[0] - epoch) / period), np.floor((t[-1] - epoch) / period) + 1
    )
    centers = epoch + turns * period
    i = np.clip(np.searchsorted(t, centers), 1, len(t) - 1)
    i -= centers - t[i - 1] < t[i] - centers
    near = abs(t[i] - centers) <= STEP * 0.75
    return turns[near], t[i][near], depth[i][near], error[i][near]


def strength(series, period, epoch, ceiling=CEILING):
    _, _, depth, error = passages(series, period, epoch)
    return total(depth, error, ceiling) if len(depth) >= 3 else -np.inf


def refine(series, period, epoch, width, ceiling=CEILING):
    """Climb to the best orbit near a peak. The epoch moves to the middle of the
    curve, where its error does not depend on the error of the period."""
    t = series[0]
    middle = (t[0] + t[-1]) / 2
    epoch += np.round((middle - epoch) / period) * period
    best = (-np.inf, period, epoch)
    turns = max((t[-1] - t[0]) / 2 / period, 1)
    steps = np.arange(-6, 7) * width / 4
    for scale in (1, 0.3):
        _, p0, e0 = best
        for p in p0 + steps * scale / turns:
            for e in e0 + steps * scale:
                if (value := strength(series, p, e, ceiling)) > best[0]:
                    best = (value, p, e)
    return best


def usual(period, radius, mass):
    """Hours of a central transit on a circular orbit."""
    axis = 4.21 * (mass * period**2) ** (1 / 3) / radius
    return period * 24 / np.pi / axis


def weight(info):
    """Radius and mass of the star. The Sun stands in for an unknown one."""
    from .vet import mass

    if not info["radius"]:
        return 1.0, 1.0
    return info["radius"], mass(info)


def scan(parts, radius=1.0, mass=1.0, keep=6):
    """Strongest orbits of one star, over every duration that fits the star."""
    if not parts:
        return []
    span = parts[-1][0][-1] - parts[0][0][0]
    longest = min(LONGEST, span / 2)
    found = []
    for hours in HOURS:
        series = windows(parts, hours)
        if series is None or longest <= SHORTEST:
            continue
        width = hours / 24 / 4
        periods = np.exp(np.arange(np.log(SHORTEST), np.log(longest), width / span))
        ideal = usual(periods, radius, mass)
        periods = periods[(hours >= 0.4 * ideal - 0.5) & (hours <= 1.3 * ideal + 1)]
        if len(periods) < 100:
            continue
        t, depth, error = series
        slot = np.round(t / STEP).astype(int) % max(1, round(width / STEP)) == 0
        unit = np.median(error)
        power, epoch = fold(
            t[slot] - t[0],
            (limited(depth, error) / error)[slot].astype("f4") * np.float32(unit),
            (error[slot] ** -2.0 * unit**2).astype("f4"),
            width,
            periods,
        )
        middle, spread = np.median(power), noise(power)
        tried = []
        for i in np.argsort(power)[::-1]:
            if any(abs(periods[i] / p - 1) < 0.002 for p in tried):
                continue
            tried.append(periods[i])
            value, period, best = refine(series, periods[i], t[0] + epoch[i], width)
            if np.isfinite(value):
                found.append(
                    {
                        "period": float(period),
                        "epoch": float(best),
                        "hours": hours,
                        "power": value,
                        "excess": float((power[i] - middle) / spread)
                        if spread > 0
                        else 99.0,
                    }
                )
            if len(tried) == keep:
                break
    return sorted(found, key=lambda r: -r["power"])


def elsewhere(series, period, epoch, hours):
    """The same sum in the rest of the orbit: strongest dip and strongest bump.

    A spotted or pulsating star changes all the time. A planet does it once.
    """
    t, depth, error = series
    n = max(8, int(period * 24 / hours * 4))
    turns = (t - epoch) / period + 0.5
    bins = np.minimum((turns % 1 * n).astype(int), n - 1)
    # Neighbouring windows share the light, so each passage counts only once.
    _, first = np.unique(np.floor(turns).astype(int) * n + bins, return_index=True)
    bins, depth, error = bins[first], depth[first], error[first]
    base = np.bincount(bins, error**-2.0, n)
    top = np.bincount(bins, limited(depth, error) / error, n)
    seen = np.bincount(bins, minlength=n) >= 3
    power = np.zeros(n)
    power[seen] = top[seen] / np.sqrt(base[seen])
    # The windows on both sides of a dip make two bumps next to it.
    away = abs((np.arange(n) + 0.5) / n - 0.5) * period * 24 > 2.5 * hours
    if not away.any():
        return 0.0, 0.0
    return float(power[away].max()), float(-power[away].min())


def weigh(parts, peak):
    """Measures that tell a planet from noise, spots and double stars."""
    period, epoch, hours = peak["period"], peak["epoch"], peak["hours"]
    series = windows(parts, hours)
    turns, times, depth, error = passages(series, period, epoch)
    if len(depth) < 3:
        return None
    rest = np.arange(len(depth)) != np.argmax(limited(depth, error) / error)
    odd = turns % 2 == 1
    pair = gap = 0.0
    if min(odd.sum(), (~odd).sum()) >= 2:
        w = error**-2.0
        a, b = ((depth[k] * w[k]).sum() / w[k].sum() for k in (odd, ~odd))
        gap = abs(a - b)
        pair = gap / np.sqrt(1 / w[odd].sum() + 1 / w[~odd].sum())
    rival, bump = elsewhere(series, period, epoch, hours)
    _, _, *half = passages(series, period, epoch + period / 2)
    # Two independent halves of the data must agree about the dip.
    cut = np.searchsorted(np.cumsum(error**-2.0), (error**-2.0).sum() / 2) + 1
    return peak | {
        "depth": float((depth * error**-2.0).sum() / (error**-2.0).sum()),
        "middle": float(np.median(depth)),
        "events": len(depth),
        "without": total(depth[rest], error[rest]),
        "share": float(np.mean(depth > 0)),
        "pair": float(pair),
        "gap": float(gap),
        "rival": rival,
        "bump": bump,
        "second": total(*half) if len(half[0]) >= 3 else 0.0,
        "halves": [
            total(depth[k], error[k]) if len(depth[k]) else 0.0
            for k in (slice(None, cut), slice(cut, None))
        ],
        "times": times.tolist(),
        "ratios": (depth / error).tolist(),
    }


def accept(row):
    """Rules 26.1. Every one of them has to hold."""
    power, middle = row["power"], row["middle"]
    return bool(
        power >= POWER
        and row["excess"] >= EXCESS
        and row["without"] >= 0.75 * power
        and row["share"] >= 0.75
        and row["depth"] <= DEEPEST
        and row["depth"] / 2 <= middle <= 2 * row["depth"]
        and max(row["rival"], row["bump"]) <= power / 2
        and not (row["second"] > 4 and row["second"] > power / 5)
        and not (row["pair"] > 4 and row["gap"] > 0.3 * middle)
        and min(row["halves"]) >= 3
    )


def measure(parts, row, groups=8):
    """Period, epoch and their errors: how much both change when an eighth of
    the passages leaves the sum (jackknife). Here deep dips count in full, since
    the ceiling would hide the exact center."""
    t, depth, error = windows(parts, row["hours"])
    width = row["hours"] / 24 / 4

    def best(keep, period, epoch):
        series = t[keep], depth[keep], error[keep]
        return refine(series, period, epoch, width, np.inf)[1:]

    period, epoch = best(slice(None), row["period"], row["epoch"])
    turns = np.round((t - epoch) / period).astype(int)
    answers = [best(turns % groups != k, period, epoch) for k in range(groups)]
    periods, epochs = np.array(answers).T
    # Leaving passages out can move the middle of the curve by whole orbits.
    epochs = (epochs - epoch + period / 2) % period
    wrong, late = (np.sqrt(groups - 1) * np.std(v) for v in (periods, epochs))
    floor = STEP / 4
    turns = max((t[-1] - t[0]) / 2 / period, 1)
    return {
        "period": float(period),
        "periodError": float(max(wrong, floor / turns)),
        "epoch": float(epoch),
        "epochError": float(max(late, floor)),
    }


def seek(parts, radius=1.0, mass=1.0):
    """The best accepted orbit of one star, or None."""
    for peak in scan(parts, radius, mass):
        if peak["power"] < POWER:
            break
        row = weigh(parts, peak)
        if row and accept(row):
            return row
    return None


def signal(parts, row):
    """What the later stages need, in the format of the long period search."""
    ratios = np.array(row["ratios"])
    return {
        **measure(parts, row),
        "hours": row["hours"],
        "depth": round(row["depth"] * 1e6, 1),
        "snr": round(row["power"], 2),
        "times": [round(x, 4) for x in row["times"]],
        "ratios": np.round(ratios, 2).tolist(),
        "halves": [round(x, 1) for x in row["halves"]],
    }


def clearest(infos, spans, row):
    """The sectors where the dips stand out, the only ones worth the pixels."""
    times, ratios = np.array(row["times"]), np.maximum(row["ratios"], 0)
    marks = {
        i["sector"]: float((ratios[(times >= a) & (times <= b)] ** 2).sum())
        for i, (a, b) in zip(infos, spans, strict=True)
    }
    best = sorted(marks, key=lambda n: -marks[n])[:PIXELS]
    return sorted(n for n in best if marks[n] > 0)


def spread(sectors, most=MOST):
    """All sectors, or a fixed number spread over the whole mission."""
    names = sorted(sectors)
    if len(names) > most:
        names = [names[i] for i in np.linspace(0, len(names) - 1, most).astype(int)]
    return [(n, sectors[n]) for n in names]


def examine(job):
    from .wide import load, planetary

    tic, files, period, mirrored = job
    rows = load("short", tic, files)
    if len(rows) < 3:
        return {"tic": tic, "curves": 0}
    infos = [r[0] for r in rows]
    raw, star = binned(rows), weight(infos[0])
    parts = clean(raw)
    row = seek(parts, *star)
    if period:
        hit = row is not None and same(row["period"], period)
        return {"tic": tic, "curves": len(rows), "hit": hit}
    radius = infos[0]["radius"]
    if row and not planetary(row["depth"] * 1e6, radius):
        row = None
    back = seek(clean(raw, flip=True), *star) if mirrored else None
    return {
        "tic": tic,
        "curves": len(rows),
        "magnitude": infos[0]["magnitude"],
        "level": "stack" if row else None,
        "found": row and {"slow": signal(parts, row), "lone": [], "verdict": None},
        "infos": infos if row else None,
        "closest": row and clearest(infos, [(t[0], t[-1]) for t, _ in raw], row),
        "mirrored": mirrored,
        "mirror": bool(back and planetary(back["depth"] * 1e6, radius)),
    }


def same(found, period):
    return abs(found / period - 1) < 0.005


def attempt(job):
    try:
        return examine(job)
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        # The reason could name the star, so only the count is public.
        return {"tic": job[0], "curves": 0}


def start():
    warnings.simplefilter("ignore")


def survey():
    """Star -> sector -> file, for every star with enough sectors."""
    numbers = sky.sectors("short")
    stars = {}
    with ThreadPoolExecutor(4) as pool:
        for n, found in zip(numbers, pool.map(sky.curves, numbers), strict=True):
            for tic, key in found.items():
                stars.setdefault(tic, {})[n] = key
    return {t: seen for t, seen in stars.items() if len(seen) >= SEEN}


def order(tic):
    return hashlib.sha256(f"26:{tic}".encode()).hexdigest()


def level(rows, found):
    """Fall under the normal light of the star, and difference between the light
    before and after the passage. Both are divided by the depth.

    The depth compares each passage with the light right beside it, so noise
    that rises on both sides also looks like a dip. So does a ramp of stray light.
    """
    parts = clean(binned(rows))
    if not parts:
        return None
    t, y = (np.concatenate(v) for v in zip(*parts, strict=True))
    period, hours = found["period"], found["hours"]
    x = ((t - found["epoch"] + period / 2) % period - period / 2) * 24
    good = np.isfinite(y)
    reach = max(12, 3 * hours)
    inside = y[good & (abs(x) < 0.4 * hours)]
    normal = y[good & (abs(x) > 1.5 * hours) & (abs(x) < reach)]
    sides = [y[good & (s * x > 0.75 * hours) & (s * x < reach)] for s in (-1, 1)]
    if min(len(v) for v in (inside, normal, *sides)) < 10:
        return None
    unit = found["depth"] / 1e6
    step = abs(np.median(sides[0]) - np.median(sides[1]))
    return float((np.median(normal) - inside.mean()) / unit), float(step / unit)


def steady(rows, found):
    """Strength of the sum without the passages on a ramp of light: those where
    the light before and after differs by more than the depth.

    `level` looks at the mean of all passages and can miss a ramp in only one.
    """
    parts = clean(binned(rows))
    series = windows(parts, found["hours"]) if parts else None
    if series is None:
        return None
    _, times, depth, error = passages(series, found["period"], found["epoch"])
    if len(depth) < 3:
        return None
    t, y = (np.concatenate(v) for v in zip(*parts, strict=True))
    good, hours = np.isfinite(y), found["hours"]
    keep = []
    for center in times:
        x = (t - center) * 24
        sides = [
            y[good & (s * x > 0.75 * hours) & (s * x < max(12, 3 * hours))]
            for s in (-1, 1)
        ]
        # Too little light on one side cannot show a ramp.
        known = min(len(v) for v in sides) >= 6
        step = abs(np.median(sides[1]) - np.median(sides[0])) if known else 0
        keep.append(step <= found["depth"] / 1e6)
    keep = np.array(keep)
    return total(depth[keep], error[keep]) if keep.sum() >= 3 else 0.0


def draw(stars, excluded):
    """Every star in a fixed draw. New stars fall in place as they appear."""
    return sorted((order(t), t) for t in stars if t not in excluded)


def planets(official, stars):
    """Known planets alone in their list, inside the range of this search."""
    count = Counter(r["tic"] for r in official)
    return {
        r["tic"]: r["period"]
        for r in official
        if r["disposition"] in ("CP", "KP")
        and count[r["tic"]] == 1
        and r["period"]
        and SHORTEST < r["period"] < LONGEST
        and r["tic"] in stars
    }


def work(state, part=0, folder=None, lists=None, limit=LIMIT):
    """The search of one machine: its slice of the draw after the last batch."""
    from .monitor import now
    from .wide import PLACES, deliver, excluded

    begun = time.monotonic()
    official, names = excluded(lists)
    stars = survey()
    able = draw(stars, names)
    ahead = [r for r in able if r[0] > state["cursor"]]
    lap = state["pass"] + (not ahead)
    chosen = (ahead or able)[part * limit : (part + 1) * limit]
    if not chosen:
        # The other machines already reach the end of the list.
        return None, 0
    sample = [t for _, t in chosen]
    known = planets(official, stars)
    # Another group of known planets on each run.
    day = len(state["batches"]) + part
    tests = sorted(known, key=lambda t: order(f"{day}:{t}"))[:CONTROLS]
    files = {t: spread(stars[t]) for t in sample + tests}
    print("estrelas", len(sample), "de", len(able), flush=True)
    jobs = [(t, files[t], None, i % MIRROR == 0) for i, t in enumerate(sample)]
    jobs += [(t, files[t], known[t], False) for t in tests]
    with ProcessPoolExecutor(os.cpu_count(), initializer=start) as pool:
        results = list(pool.map(attempt, jobs, chunksize=2))
    searched, checked = results[: len(sample)], results[len(sample) :]
    valid = [r for r in searched if r["curves"]]
    if len(valid) < 0.8 * len(sample):
        raise ValueError("Muitas curvas indisponíveis")
    hits = [r for r in valid if r["level"]]
    strong, sent, places = (
        deliver(hits, "short", files, folder) if folder else (0, 0, None)
    )
    batch = {
        "at": now(),
        "pass": lap,
        "cursor": chosen[-1][0],
        "able": len(able),
        "minutes": round((time.monotonic() - begun) / 60, 1),
        "stars": len(valid),
        "curves": sum(r["curves"] for r in valid),
        "signals": len(hits),
        "strong": strong,
        "pixels": {k: (places or {}).get(k, 0) for k in PLACES},
        "mirror": [
            sum(r["mirror"] for r in valid),
            sum(r["mirrored"] for r in valid),
        ],
        "controls": [sum(r.get("hit", False) for r in checked), len(checked)],
    }
    print("Estrelas", len(valid), "minutos", batch["minutes"], flush=True)
    return batch, sent


def current(path=PATH):
    from .monitor import read

    return read(path) if path.exists() else {"batches": [], "cursor": "", "pass": 1}


def record(batches, path=PATH):
    """Join the machines. The next run starts after the last star of them all."""
    state = current(path)
    batches = sorted(batches, key=lambda b: (b["pass"], b["cursor"]))
    last = batches[-1]
    state.update(
        protocol=PROTOCOL,
        at=last["at"],
        cursor=last["cursor"],
        **{"pass": last["pass"]},
    )
    state["batches"] += [{k: v for k, v in b.items() if k != "cursor"} for b in batches]
    write(path, state)


def main(step, folder, part=0):
    from .monitor import read

    folder = Path(folder)
    if step == "part":
        batch, _ = work(current(), int(part), os.getenv("ASTERIA_PRIVATE"))
        write(folder / f"batch-{part}.json", batch)
    elif step == "merge":
        found = [read(f) for f in sorted(folder.glob("**/batch-*.json"))]
        record([b for b in found if b])
    else:
        raise SystemExit("Use part ou merge")


if __name__ == "__main__":
    main(*sys.argv[1:])
