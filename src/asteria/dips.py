"""Dips that the sector-by-sector search cannot see: rare or lonely ones.

A box compares the light inside a window with the light just before and after
it. The noise of each box comes from the curve itself, so an active star needs a
deeper dip than a calm one.
"""

import numpy as np
from astropy.timeseries import BoxLeastSquares

STEP = 10 / 1440
HOURS = (2, 3, 4, 6, 8)
LONGEST = 40
# Cuts chosen on curves turned upside down, where no planet can exist.
LONE = 12
EACH = 4
TOGETHER = 10
FILLED = 0.65
# Of 515 dips of confirmed planets, 95% stay below 0.09.
LOPSIDED = 0.1
# A deeper dip needs an object larger than a planet for almost every star.
DEEPEST = 0.025


def grid(t, *values):
    """Average into 10 minute bins. Empty bins stay as NaN."""
    index = np.floor((t - t[0]) / STEP).astype(int)
    count = np.bincount(index)
    with np.errstate(invalid="ignore", divide="ignore"):
        means = [np.bincount(index, v) / count for v in values]
    return t[0] + (np.arange(len(count)) + 0.5) * STEP, *means


def box(y, hours):
    """Loss of light in a window against two windows of the same size beside it."""
    n = round(hours / 24 / STEP)
    gap = max(1, n // 4)
    good = np.isfinite(y)
    total = np.r_[0, np.cumsum(np.where(good, y, 0))]
    count = np.r_[0, np.cumsum(good)]
    start = np.arange(len(y)) - n // 2

    def mean(shift):
        a = start + shift
        inside = (a >= 0) & (a + n < len(total))
        a = np.where(inside, a, 0)
        size = np.where(inside, count[a + n] - count[a], 0)
        value = (total[a + n] - total[a]) / np.maximum(size, 1)
        return np.where(size >= 0.7 * n, value, np.nan)

    before, during, after = mean(-n - gap), mean(0), mean(n + gap)
    return (before + after) / 2 - during, abs(before - after)


def filled(y, i, hours, depth):
    """Share of the window that is really darker. A flare or a few bad points can
    fake a deep average, but they leave most of the window at the normal level."""
    n = round(hours / 24 / STEP)
    a = i - n // 2
    inside = y[max(0, a) : a + n]
    beside = np.r_[y[max(0, a - n) : max(0, a)], y[a + n : a + 2 * n]]
    inside, beside = inside[np.isfinite(inside)], beside[np.isfinite(beside)]
    if not len(inside) or not len(beside):
        return 0.0
    return float(np.mean(inside < np.median(beside) - 0.4 * depth))


def lopsided(y, i, hours):
    """How much one half of the dip differs from the other, from 0 to 1.

    A jump of the camera falls at once and climbs slowly. A transit is even.
    """
    half = max(2, round(1.2 * hours / 24 / STEP))
    part = y[max(0, i - half) : i + half + 1]
    if len(part) < 2 * half + 1:
        return 1.0
    odd, even = (part - part[::-1]) / 2, (part + part[::-1]) / 2
    seen = np.isfinite(odd)
    if seen.sum() < half:
        return 1.0
    even = even[seen] - np.nanmax(even[seen])
    first, second = (odd[seen] ** 2).sum(), (even**2).sum()
    return float(first / (first + second)) if first + second else 1.0


def noise(values):
    seen = values[np.isfinite(values)]
    if len(seen) < 100:
        return np.nan
    return float(1.4826 * np.median(abs(seen - np.median(seen))))


def lonely(series, extra=()):
    """The most significant single dips of one sector, strongest first."""
    t, y, *others = grid(series[0], series[1], *extra)
    found = []
    for hours in HOURS:
        depth, slope = box(y, hours)
        spread = noise(depth)
        if not spread > 0:
            continue
        ratio = np.where(np.isfinite(depth), depth / spread, 0)
        for i in np.argsort(ratio)[::-1][:200]:
            if ratio[i] < 5:
                break
            if any(abs(t[i] - o["time"]) < 1 and o["hours"] == hours for o in found):
                continue
            moved = 0.0
            for other in others:
                change = box(other, hours)[0]
                scale = noise(change)
                if scale > 0 and np.isfinite(change[i]):
                    moved = max(moved, abs(change[i]) / scale)
            found.append(
                {
                    "time": round(float(t[i]), 5),
                    "hours": hours,
                    "depth": round(float(depth[i]) * 1e6, 1),
                    "snr": round(float(ratio[i]), 2),
                    "uneven": round(float(slope[i] / depth[i]), 3),
                    "moved": round(float(moved), 2),
                    "filled": round(filled(y, i, hours, depth[i]), 3),
                    "lopsided": round(lopsided(y, i, hours), 3),
                }
            )
    best = []
    for event in sorted(found, key=lambda e: -e["snr"]):
        if all(abs(event["time"] - b["time"]) >= 1 for b in best):
            best.append(event)
    return best[:5]


def isolated(events):
    """One clean dip, much stronger than anything else in the sector."""
    if not events:
        return None
    top = events[0]
    second = events[1]["snr"] if len(events) > 1 else 0
    clean = (
        top["snr"] >= LONE
        and top["depth"] <= DEEPEST * 1e6
        and top["uneven"] <= 0.3
        and top["moved"] < 5
        and top["filled"] >= FILLED
        and top["lopsided"] <= LOPSIDED
        and second < 0.6 * top["snr"]
    )
    return top if clean else None


def flat(t, y, width=1.5):
    """Raw light on the regular grid, without variations slower than a day."""
    t, y = grid(t, y / np.median(y))
    half = round(width / 2 / STEP)
    trend = np.array(
        [
            np.nanmedian(part)
            if np.isfinite(part := y[max(0, i - half) : i + half + 1]).any()
            else np.nan
            for i in range(len(y))
        ]
    )
    return t, y / trend


def echoes(t, y, depth, hours):
    """Dips in the raw light with the size and duration of one already found."""
    t, y = flat(t, y)
    values = box(y, hours)[0]
    ratio = values / noise(values)
    able = np.isfinite(values) & (ratio >= 8)
    able &= (values > 0.6 * depth / 1e6) & (values < 1.6 * depth / 1e6)
    times = []
    for i in sorted(np.flatnonzero(able), key=lambda i: -values[i]):
        if all(abs(t[i] - x) > hours / 12 for x in times) and (
            filled(y, i, hours, values[i]) >= FILLED
        ):
            times.append(float(t[i]))
    return sorted(times)


def rhythm(times, slack=0.04):
    """Longest period that explains every time. None when there is no rhythm."""
    if len(times) < 3:
        return None
    gaps = np.diff(times)
    for n in range(1, 60):
        period = gaps.min() / n
        if period < 1:
            return None
        turns = np.round((np.array(times) - times[0]) / period)
        fitted = np.polyfit(turns, times, 1)
        if abs(np.polyval(fitted, turns) - times).max() < slack:
            return round(float(fitted[0]), 3)
    return None


def groups(items, gap=20):
    """Neighbouring sectors, close enough to be searched as one curve."""
    rows = []
    for item in sorted(items, key=lambda i: i[0][0]):
        if rows and item[0][0] - rows[-1][-1][0][-1] < gap:
            rows[-1].append(item)
        else:
            rows.append([item])
    return [r for r in rows if len(r) > 1]


def quiet(ratio, places, hours):
    """The strongest dip that does not belong to the repetition. A second eclipse
    of a double star, or an active star, shows up here."""
    rest = np.where(np.isfinite(ratio), ratio, 0)
    width = round(1.5 * hours / 24 / STEP)
    for i in places:
        rest[max(0, i - width) : i + width + 1] = 0
    return rest.max()


def slow(parts, minimum=10):
    """Repeated dips with long periods, in two or more sectors joined together."""
    t, y = (np.concatenate(v) for v in zip(*(p[:2] for p in parts), strict=True))
    t, y = grid(t, y)
    good = np.isfinite(y)
    limit = min(LONGEST, np.ptp(t) / 2)
    if limit <= minimum or good.sum() < 500:
        return None
    bls = BoxLeastSquares(t[good], y[good])
    widths = np.array(HOURS) / 24
    frequency = np.arange(1 / limit, 1 / minimum, 0.05 / np.ptp(t) / 2)
    scan = bls.power(1 / frequency, widths, oversample=5)
    boxes = {h: box(y, h)[0] for h in HOURS}
    spreads = {h: noise(v) for h, v in boxes.items()}
    best, tried = None, []
    for i in np.argsort(scan.power)[::-1]:
        if any(abs(scan.period[i] / p - 1) < 0.01 for p in tried):
            continue
        tried.append(scan.period[i])
        period, epoch = float(scan.period[i]), float(scan.transit_time[i])
        hours = round(float(scan.duration[i]) * 24)
        cycles = np.arange(
            np.ceil((t[0] - epoch) / period), np.floor((t[-1] - epoch) / period) + 1
        )
        places = np.round((epoch + cycles * period - t[0]) / STEP - 0.5).astype(int)
        places = places[(places >= 0) & (places < len(t))]
        depths = boxes[hours][places]
        seen = np.isfinite(depths)
        times, depths = t[places][seen], depths[seen]
        full = [
            filled(y, i, hours, d) for i, d in zip(places[seen], depths, strict=True)
        ]
        ratios = depths / spreads[hours]
        if (
            len(depths) >= 3
            and min(ratios) >= EACH
            and np.sqrt((ratios**2).sum()) >= TOGETHER
            and max(depths) <= 2 * min(depths)
            and np.mean(full) >= FILLED
            and np.median(depths) <= DEEPEST
            and quiet(boxes[hours] / spreads[hours], places, hours)
            < 0.6 * np.median(ratios)
        ):
            row = {
                "period": round(period, 5),
                "epoch": round(epoch, 5),
                "hours": hours,
                "depth": round(float(np.median(depths)) * 1e6, 1),
                "snr": round(float(np.sqrt((ratios**2).sum())), 2),
                "times": [round(float(x), 4) for x in times],
            }
            if not best or row["snr"] > best["snr"]:
                best = row
        if len(tried) == 5:
            break
    return best
