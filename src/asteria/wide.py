"""Search 1,000 stars of one sector at a time and keep only what deserves review.

The public report has counts. The name of a star with an unlisted signal goes
only to the private message, never to the repository, the log or an artifact.
"""

import base64
import hashlib
import io
import os
import sys
import time
import warnings
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import numpy as np

from . import dips, dossier, sky, vet
from .alerts import CONTACTS, RARE, REVIEW, STRONG, letters, orbit, package
from .batch import ROOT, write
from .evidence import describe, restore, sustained, verdict
from .monitor import now, read
from .pixels import FAR
from .search import phase, prepare, search

PROTOCOL = "27.9"
PATH = ROOT / "watch" / "wide.json"
# Each day, this many machines search one sector each.
PARTS = 5
LIMIT = 4000
# Size of the batches before the search was divided.
FORMER = 1000
CONTROLS = 40
SECTORS = 3
# The 2-minute search starts in the newest sectors and follows the mission.
FIRST_SHORT = 107
# Largest known planets are close to twice the size of Jupiter.
GIANT = 22
SHOWN = 10
STELLAR = ("magnitude", "radius", "teff", "logg", "position")
CADENCE = {
    "short": "SPOC, 2-minute cadence",
    "faint": "TESS-SPOC, full-frame images, 200-second cadence",
}
PLACES = ("star", "other", "unsure")
COUNTS = ("stars", "curves", "review", "strong", "slow", "lone")


def order(sector, tic):
    return hashlib.sha256(f"23:{sector}:{tic}".encode()).digest()


def queue(available, done, spent=()):
    """Next sector: every source gets a first pass, newest first, then a second."""
    options = [
        (done.get(f"{source}-{n}", 0), source != "short", -n)
        for source, numbers in available.items()
        for n in numbers
        if (source == "faint" or n >= FIRST_SHORT) and f"{source}-{n}" not in spent
    ]
    drawn, faint, sector = min(options)
    return ("faint" if faint else "short"), -sector, drawn


def nearest(seen, sector):
    """The sector of the draw and the closest others where the star appears."""
    return sorted(sorted(seen, key=lambda n: (abs(n - sector), -n))[:SECTORS])


def pick(stars, sector, offset, excluded, limit=LIMIT, seen=()):
    """Fixed draw among stars with a second sector, the only ones we can confirm.
    Each star belongs to its newest sector only, or it would be searched again in
    every other one. Stars that never had a dedicated observation go first."""
    able = [
        t
        for t, sectors in stars.items()
        if len(sectors) > 1 and max(sectors) == sector and t not in excluded
    ]
    able.sort(key=lambda t: (t in seen, order(sector, t)))
    return able[offset : offset + limit], len(able)


def survey(source, sector, numbers):
    """Star -> sectors, only for the stars of the chosen sector."""
    if source == "short":
        with ThreadPoolExecutor(4) as pool:
            lists = dict(zip(numbers, pool.map(sky.curves, numbers), strict=True))
        return {
            t: {n: lists[n][t] for n in numbers if t in lists[n]} for t in lists[sector]
        }
    chosen = sky.targets(sector)
    stars = {int(t): {} for t in chosen}
    for n in numbers:
        for t in np.intersect1d(chosen, sky.targets(n), assume_unique=True):
            stars[int(t)][n] = sky.faint(int(t), n)
    return stars


def flip(curve):
    """The same curve upside down. Any dip found in it is a false alarm."""
    t, y, e = prepare(*curve)
    return t, 2 - y, e, np.ones(len(t), dtype=bool)


def inspect(rows, model):
    """Every search on one star. `rows` has info, curve and the camera series."""
    items, parts, lone = [], [], []
    for info, curve, extra in rows:
        try:
            t, y, _ = prepare(*curve)
            peaks = search(*curve)
        except ValueError as exc:
            if str(exc) != "Fluxo inválido":
                raise
            continue
        name = {"id": str(info["sector"]), "sha256": info["raw_sha256"], "info": info}
        items.append(describe(name, curve, peaks))
        parts.append((t, y))
        if len(t) == len(extra[0]):
            event = dips.isolated(dips.lonely((t, y), extra))
            if event:
                lone.append({"sector": info["sector"], **event})
    joined = [dips.slow(g) for g in dips.groups(parts)]
    joined = [j for j in joined if j]
    return {
        "items": items,
        "verdict": verdict(items, model),
        "slow": max(joined, key=lambda j: j["snr"], default=None),
        "lone": lone,
    }


def size(depth, radius):
    """Radius in Earths of an opaque disk that hides this share of the star."""
    return None if radius is None else float(np.sqrt(depth / 1e6) * radius * 109.1)


def planetary(depth, radius):
    value = size(depth, radius)
    return value is None or value <= GIANT


def grade(found, radius):
    """Keep one reading of the star, from the most to the least demanding."""
    proof = found["verdict"]
    if proof and planetary(proof["depth"], radius):
        return "strong" if proof["strong"] and radius is not None else "review"
    if found["slow"] and planetary(found["slow"]["depth"], radius):
        return "slow"
    if found["lone"] and planetary(found["lone"][0]["depth"], radius):
        return "lone"
    return None


def load(source, tic, files):
    rows = []
    for sector, key in files:
        try:
            info, (t, f, e, m), extra = sky.fetch(source, tic, sector, key)
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            continue
        level = np.median(f)
        if level > 0:
            rows.append((info, (t, f / level, e / level, m), extra))
    # Old files repeat an old catalogue, which misses the size of some stars.
    newest = max((r[0] for r in rows), key=lambda i: i["sector"], default={})
    for info, *_ in rows:
        info |= {k: newest.get(k) for k in STELLAR}
    return rows


_state = {}


def start():
    warnings.simplefilter("ignore")
    _state["model"] = restore()


def examine(job):
    source, tic, files, period = job
    rows = load(source, tic, files)
    if not rows:
        return {"tic": tic, "curves": 0}
    radius = rows[0][0]["radius"]
    found = inspect(rows, _state["model"])
    if period:
        peaks = [p for i in found["items"] for p in i["peaks"]]
        hit = any(sustained(p) and abs(p["period"] / period - 1) < 0.01 for p in peaks)
        return {"tic": tic, "curves": len(rows), "hit": hit}
    mirror = inspect(
        [(i, flip(c), extra) for i, c, extra in rows if usable(c)], _state["model"]
    )
    level = grade(found, radius)
    return {
        "tic": tic,
        "curves": len(rows),
        "magnitude": rows[0][0]["magnitude"],
        "level": level,
        "mirror": grade(mirror, radius),
        "found": found if level else None,
        "infos": [r[0] for r in rows] if level else None,
    }


def usable(curve):
    try:
        prepare(*curve)
    except ValueError:
        return False
    return True


def attempt(job):
    try:
        return examine(job)
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        # The reason could name the star, so only the count is public.
        return {"tic": job[1], "curves": 0, "failed": True}


def tally(results, key="level"):
    levels = Counter(r.get(key) for r in results)
    return {k: levels[k] for k in ("review", "strong", "slow", "lone")}


def original(row):
    """Gaia position moved back from 2016 to 2000, the epoch of the TESS catalogue."""
    ra, dec = float(row["ra"]), float(row["dec"])
    across, along = (float(row[k] or 0) * 16 / 3.6e6 for k in ("pmra", "pmdec"))
    return ra - across / np.cos(np.radians(dec)), dec - along


def unsteady(row):
    """Velocity that changes more than its errors allow, as in a double star.

    The cuts are the ones that Gaia recommends for DR3 (Katz et al. 2023).
    """
    try:
        return (
            int(row["rv_nb_transits"]) >= 10
            and float(row["rv_chisq_pvalue"]) < 0.01
            and float(row["rv_renormalised_gof"]) > 4
        )
    except (KeyError, TypeError, ValueError):
        return False  # Most faint stars have no such measure.


def girth(row):
    """Radius of a star, in Suns, from its light, color and distance in Gaia.

    Color gives the temperature (Mucciarelli et al. 2021) and the light outside
    the Gaia band (Andrae et al. 2018). Dust is ignored: it dims and reddens the
    star, and the two errors nearly cancel.
    """
    try:
        light, color, near, error = (
            float(row[k])
            for k in ("phot_g_mean_mag", "bp_rp", "parallax", "parallax_error")
        )
    except (KeyError, TypeError, ValueError):
        return None
    if near < 5 * error or near <= 0:
        return None
    heat = 5040 / (0.4929 + 0.5092 * color - 0.0353 * color**2)
    curve = (
        (6e-2, 6.731e-5, -6.647e-8, 2.859e-11, -7.197e-15)
        if heat >= 4000
        else (1.749, 1.977e-3, 3.737e-7, -8.966e-11, -4.183e-14)
    )
    x = float(np.clip(heat, 3300, 8000)) - 5772
    total = (
        light + 5 * np.log10(near / 100) + sum(a * x**n for n, a in enumerate(curve))
    )
    return float(10 ** ((4.74 - total) / 5) * (5772 / heat) ** 2)


def gaia(position):
    """Ask again when the archive is down, which can last some minutes."""
    for wait in (30, 120, 0):
        found = lookup(position)
        if found is not None or not wait:
            return found
        time.sleep(wait)


def lookup(position):
    """Sources within one arcsecond, known binary orbits, changes of velocity and
    size of the star. None if offline."""
    from .gaia_check import query

    ra, dec = position
    try:
        rows = query(
            "SELECT source_id,ra,dec,pmra,pmdec,rv_nb_transits,rv_chisq_pvalue,"
            "rv_renormalised_gof,phot_g_mean_mag,bp_rp,parallax,parallax_error FROM gaiadr3.gaia_source WHERE "
            f"1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',{ra},{dec},0.01))",
            [],
        )
        close, moving, sizes = [], False, []
        for row in rows:
            x, y = original(row)
            away = np.hypot((x - ra) * np.cos(np.radians(dec)), y - dec) * 3600
            if away <= 1:
                close.append(row["source_id"])
                sizes.append(girth(row))
            # The pixels cannot tell a star from another one this close to it.
            moving = moving or bool(away <= FAR and unsteady(row))
        if not all(i.isdecimal() for i in close):
            return None
        orbits = close and query(
            "SELECT source_id FROM gaiadr3.nss_two_body_orbit WHERE source_id IN ("
            + ",".join(close)
            + ")",
            [],
        )
    except (OSError, ValueError, KeyError):
        return None
    radius = sizes[0] if len(sizes) == 1 else None
    return {"close": close, "orbits": orbits, "moving": moving, "radius": radius}


def flagged(source, tic, files):
    """Has the NASA pipeline already marked a possible transit on this star?"""
    for _, key in files:
        try:
            names = sky.keys(key.rsplit("/", 1)[0] + "/")
        except OSError:
            return None
        if any("dvr" in n or "dvs" in n for n in names):
            return True
    return False


def refined(row, tested):
    """Period with its error when the passages allowed a second measurement."""
    found = tested and tested.get("ephemeris")
    return orbit(found)[0] if found else row["period"]


def gates(item, nearby, result, listed=False, curves=()):
    """Checks before the pixels, in the order of the message."""
    found, radius = item["found"], item["infos"][0]["radius"]
    wave = vet.wave(curves, vet.passages(item))
    alone = nearby is not None and len(nearby["close"]) == 1 and not nearby["orbits"]
    rows = [
        ("Estrela fora das listas de candidatos TOI e CTOI", not listed),
        ("Uma única fonte Gaia no lugar, sem órbita dupla registrada", alone),
    ]
    if nearby:
        rows.append(
            (
                "Velocidade estável no Gaia, sem sinal de estrela dupla",
                not nearby.get("moving"),
            )
        )
    if wave is not None:
        rows.append(("Queda maior que a onda de manchas da estrela", wave < 1))
    if item["level"] in ("strong", "review"):
        proof, fitted = found["verdict"], result and result["fit"]
        rows += [
            (
                "Tamanho compatível com um planeta",
                radius is not None
                and planetary(proof["depth"], radius)
                and (not fitted or fitted["radius"] <= GIANT),
            ),
            *proof["checks"],
        ]
    if item["level"] in ("slow", "lone"):
        row = found["slow"] or found["lone"][0]
        known = radius or (nearby or {}).get("radius")
        if known:
            fits = planetary(row["depth"], known)
            rows.append(("Tamanho compatível com um planeta", fits))
    if item["level"] == "stack":
        from .stack import POWER, level, steady

        fitted = result and result["fit"]
        light = level(curves, found["slow"])
        if light is not None:
            rows += [
                ("Queda abaixo do brilho normal da estrela", light[0] >= 0.5),
                ("Mesmo brilho antes e depois da passagem", light[1] < 0.5),
            ]
        rest = steady(curves, found["slow"])
        if rest is not None:
            rows.append(("Sinal forte mesmo sem rampas de luz", rest >= POWER))
        rows += [
            (
                "Tamanho compatível com um planeta",
                radius is not None
                and planetary(found["slow"]["depth"], radius)
                and (not fitted or fitted["radius"] <= GIANT),
            ),
            (
                "Queda presente nas duas metades dos dados",
                min(found["slow"]["halves"]) >= 5,
            ),
        ]
    return rows


def note(item, source, checks, marked, tested=None, nearby=None):
    """Text of the private message for one star."""
    found, infos = item["found"], {i["sector"]: i for i in item["infos"]}
    first = item["infos"][0]
    guess = None if first["radius"] else (nearby or {}).get("radius")
    radius = first["radius"] or guess
    depth = (
        found["verdict"]["depth"]
        if item["level"] in ("strong", "review")
        else (found["slow"] or found["lone"][0])["depth"]
    )
    planet = size(depth, radius)
    seen = {
        True: "O sistema da NASA já marcou algum sinal nesta estrela. Compare o período antes de enviar.",
        False: "O sistema da NASA não marcou nenhum sinal nesta estrela nos setores usados.",
        None: "Não foi possível consultar as marcações do sistema da NASA.",
    }[marked]
    facts = [
        f"Magnitude no TESS: {item['magnitude'] or 0:.1f}",
        f"Tamanho estimado do objeto: {planet:.1f} vezes a Terra"
        + (", com o raio da estrela estimado pelo Gaia" if guess else "")
        if planet
        else "Tamanho do objeto desconhecido, porque falta o raio da estrela",
        seen,
        "",
    ]
    if item["level"] in ("strong", "review"):
        proof = found["verdict"]
        peak = next(i for i in found["items"] if i["id"] == proof["id"])["peaks"][0]
        info, other = infos[int(proof["id"])], infos[int(proof["other"])]
        level = STRONG if all(ok for _, ok in checks) else REVIEW
        text = package(
            info | {"cadence": CADENCE[source]},
            peak,
            depth,
            other,
            {"position": first["position"]},
            checks,
            vet=tested,
        )
        return level, "\n".join(facts) + text
    if item["level"] == "stack":
        row = found["slow"]
        years = (row["times"][-1] - row["times"][0]) / 365.25
        lines = [
            f"Período {refined(row, tested)} dias, somando {len(row['times'])} passagens de {len(infos)} setores em {years:.1f} anos".replace(
                ".", ","
            ),
            f"Uma passagem prevista perto do meio dos dados (BJD, TDB): {2457000 + row['epoch']:.4f}",
            "Cada queda sozinha é fraca. O sinal só aparece na soma.",
        ]
        english = f"a shallow dip that repeats every {refined(row, tested)} days, seen by adding {len(row['times'])} passages from {len(infos)} sectors"
    elif item["level"] == "slow":
        row = found["slow"]
        lines = [
            f"Período {refined(row, tested)} dias, com {len(row['times'])} quedas em setores vizinhos",
            "Horários (BJD, TDB): "
            + ", ".join(f"{2457000 + t:.4f}" for t in row["times"]),
        ]
        english = f"a dip that repeats every {refined(row, tested)} days ({len(row['times'])} events)"
    else:
        rows = found["lone"]
        lines = [
            "Uma única queda por setor, então o período ainda é desconhecido",
            "Horários (BJD, TDB): "
            + ", ".join(f"{2457000 + r['time']:.4f}" for r in rows),
        ]
        if len(rows) == 2 and 2 / 3 <= rows[0]["depth"] / rows[1]["depth"] <= 1.5:
            gap = abs(rows[1]["time"] - rows[0]["time"])
            lines.append(
                f"As duas quedas são parecidas. Se for o mesmo objeto, o período é {gap:.3f} dias dividido por um número inteiro."
            )
        row, english = rows[0], f"{len(rows)} isolated dip(s) of unknown period"
    ra, dec = first["position"]
    text = facts + [
        *lines,
        f"Duração {row['hours']} h · profundidade {depth:.0f} ppm · sinal/ruído {row['snr']:.1f}",
        f"Posição (graus): RA {ra:.6f} · Dec {dec:.6f}",
        *(f"[{'ok' if ok else 'falta'}] {name}" for name, ok in checks),
        "",
        *([*tested["facts"], ""] if tested else ["Pixels não examinados.", ""]),
        "Links",
        f"Ficha da estrela: https://exofop.ipac.caltech.edu/tess/target.php?id={item['tic']}",
        *(
            i["url"]
            for i in item["infos"]
            if not item.get("closest") or i["sector"] in item["closest"]
        ),
        "",
    ]
    if not all(ok for _, ok in checks):
        # The texts would invite sending a signal that already failed.
        text.append("Falhou em pelo menos uma checagem. Não envie ainda.")
        return REVIEW, "\n".join(text)
    stacked = item["level"] == "stack"
    text += [
        "Olhe as imagens anexas. Uma queda com fundo plano, lados parecidos e o X sobre o círculo da estrela merece ser enviada.",
        "",
        *CONTACTS,
        "",
        *letters(
            item["tic"],
            f"Possible {'shallow' if stacked else 'long-period'} transit on TIC {item['tic']}",
            english,
            [
                f"Depth: {depth:.0f} ppm",
                f"Duration: {row['hours']} hours",
                f"Transit epoch (BJD, TDB): {2457000 + row['epoch']:.4f}"
                if stacked
                else "Times (BJD, TDB): "
                + ", ".join(
                    f"{2457000 + t:.4f}"
                    for t in row.get("times") or [r["time"] for r in found["lone"]]
                ),
                f"Coordinates: RA {ra:.6f}, Dec {dec:.6f} (deg)",
                f"Data: {CADENCE[source]}",
            ],
            tested["english"] if tested else ["Pixel-level checks are not done yet."],
            bool(tested and tested.get("dossier")),
        ),
    ]
    # Many passages in independent years are as good as the pair of sectors.
    return STRONG if stacked else RARE, "\n".join(text)


def overview(item, rows):
    """Every passage of a stacked signal: the average dip and its strength in time."""
    import matplotlib as mpl

    mpl.use("Agg")
    from matplotlib import pyplot as plt

    row = item["found"]["slow"]
    parts = [prepare(*c)[:2] for _, c, _ in rows if usable(c)]
    t, y = (np.concatenate(v) for v in zip(*parts, strict=True))
    x = phase(t, row["period"], row["epoch"]) * 24
    near = abs(x) < 3 * row["hours"]
    figure, axes = plt.subplots(3, 1, figsize=(9, 9), layout="constrained")
    centers, light = dossier.average(x[near], y[near], row["hours"] / 8)
    axes[0].plot(centers, light, "o", ms=4, color="#06365f")
    axes[0].set_title(
        f"TIC {item['tic']} · média de {len(row['times'])} passagens", loc="left"
    )
    axes[0].set_xlabel("Horas a partir do centro")
    turn = phase(t, row["period"], row["epoch"]) / row["period"]
    centers, light = dossier.average(turn, y, row["hours"] / 24 / row["period"] / 2)
    axes[1].plot(centers, light, ".", ms=4, color="#06365f")
    axes[1].set_title("A volta inteira", loc="left")
    axes[1].set_xlabel("Fração da órbita")
    axes[2].axhline(0, color="#777", lw=1)
    axes[2].plot(row["times"], row["ratios"], "o", ms=4, color="#d1495b")
    axes[2].set_title("Força de cada passagem ao longo do tempo", loc="left")
    axes[2].set_xlabel("Tempo (BTJD, dias)")
    axes[2].set_ylabel("Sinal/ruído")
    for axis in axes[:2]:
        axis.set_ylabel("Brilho relativo")
        axis.ticklabel_format(useOffset=False)
    file = io.BytesIO()
    figure.savefig(file, format="png", dpi=110)
    plt.close(figure)
    return base64.b64encode(file.getvalue()).decode()


def picture(item, rows):
    """Whole curves on top and the dip below, for a person to judge."""
    import matplotlib as mpl

    mpl.use("Agg")
    from matplotlib import pyplot as plt

    if item["level"] == "stack":
        return overview(item, rows)
    found = item["found"]
    series = [
        (i["sector"], *dips.grid(*prepare(*c)[:2])) for i, c, _ in rows if usable(c)
    ]
    if item["level"] in ("strong", "review"):
        proof = found["verdict"]
        folds = {}
        for name in (proof["id"], proof["other"]):
            part = next(i for i in found["items"] if i["id"] == name)
            main = next(i for i in found["items"] if i["id"] == proof["id"])["peaks"][0]
            folds[int(name)] = min(
                part["peaks"], key=lambda p: abs(p["period"] - main["period"])
            )
        hours = 24 * max(p["duration"] for p in folds.values())
        zoom = [
            (f"S{n}", phase(t, folds[n]["period"], folds[n]["epoch"]), y)
            for n, t, y in series
            if n in folds
        ]
    else:
        times = (
            found["slow"]["times"]
            if item["level"] == "slow"
            else [e["time"] for e in found["lone"]]
        )
        hours = (found["slow"] or found["lone"][0])["hours"]
        zoom = [
            (f"BTJD {x:.2f}", t - x, y)
            for x in times
            for _, t, y in series
            if t[0] < x < t[-1]
        ]
    figure, axes = plt.subplots(
        len(series) + 1, 1, figsize=(9, 2.2 * len(series) + 3.6), layout="constrained"
    )
    for axis, (n, t, y) in zip(axes, series, strict=False):
        axis.plot(t, y, ".", ms=2, color="#06365f")
        axis.set_title(f"TIC {item['tic']} · setor {n}", loc="left", fontsize=9)
        axis.set_xlabel("Tempo (BTJD, dias)", fontsize=8)
    for name, x, y in zoom[:6]:
        near = abs(x * 24) < 3 * hours
        axes[-1].plot(x[near] * 24, y[near], ".", ms=4, label=name)
    axes[-1].set_title("Quedas sobrepostas", loc="left", fontsize=9)
    axes[-1].set_xlabel("Horas a partir do centro", fontsize=8)
    axes[-1].legend(fontsize=8)
    for axis in axes:
        axis.set_ylabel("Brilho relativo", fontsize=8)
        axis.tick_params(labelsize=8)
    file = io.BytesIO()
    figure.savefig(file, format="png", dpi=110)
    plt.close(figure)
    return base64.b64encode(file.getvalue()).decode()


def trial(items, source, files):
    """Pixels and transit fit for every signal found, a few stars at a time."""
    jobs = [(i, (load, source, i["tic"], files[i["tic"]])) for i in items]
    if not jobs:
        return {}
    with ProcessPoolExecutor(min(os.cpu_count(), len(jobs))) as pool:
        results = pool.map(vet.attempt, jobs)
        return {i["tic"]: r for i, r in zip(items, results, strict=True)}


def deliver(items, source, files, folder):
    """Private text and images. The caller removes the folder with the machine."""
    rank = {"strong": 0, "stack": 0, "slow": 1, "lone": 2, "review": 3}
    items = sorted(
        items,
        key=lambda i: (
            rank[i["level"]],
            -(i["found"]["verdict"] or {"score": 0})["score"],
        ),
    )
    tests = trial(items, source, files)
    places = Counter(r["pixels"]["verdict"] if r else "unsure" for r in tests.values())
    # Ordinary reviews are mostly false alarms, so only their count is kept.
    # A dip that belongs to another star leaves the message as well.
    chosen = [
        i
        for i in items
        if i["level"] != "review"
        and not (tests[i["tic"]] and tests[i["tic"]]["pixels"]["verdict"] == "other")
    ][:SHOWN]
    chances = vet.odds(
        {i["tic"]: tests[i["tic"]]["case"] for i in chosen if tests[i["tic"]]}
    )
    message = {"found": {}, "files": []}
    strong = 0
    for item in chosen:
        tic = item["tic"]
        result, chance = tests[tic], chances.get(tic)
        rows = load(source, tic, files[tic])
        tested = vet.summary(result, chance, tic)
        nearby = gaia(item["infos"][0]["position"])
        checks = gates(item, nearby, result, curves=rows) + (
            tested["checks"] if tested else [("Pixels examinados", False)]
        )
        if tested and rows:
            tested["dossier"], tested["ephemeris"] = dossier.attach(
                item, rows, result, chance, checks
            )
        level, text = note(
            item, source, checks, flagged(source, tic, files[tic]), tested, nearby
        )
        strong += level == STRONG
        if level == REVIEW and tested and nearby is not None:
            # A signal that failed a complete check would only cost time.
            continue
        message["found"][f"{level}TIC {tic}"] = text
        message["files"].append(
            {
                "filename": f"TIC-{tic}.png",
                "content": picture(item, rows),
            }
        )
        if tested and tested.get("dossier"):
            message["files"].append(tested["dossier"])
        if tested and tested["image"]:
            message["files"].append(
                {"filename": f"TIC-{tic}-pixels.png", "content": tested["image"]}
            )
    if message["found"]:
        write(Path(folder) / "wide.json", message, None)
    return strong, len(message["found"]), {k: places[k] for k in PLACES}


def listed():
    from .data import get
    from .known import CTOI, ctoi, toi

    official = toi()
    return official, {r["tic"] for r in official + ctoi(get(CTOI).text)}


def totals(batches):
    result = {}
    for source in ("short", "faint"):
        rows = [b for b in batches if b["source"] == source]
        result[source] = {
            "sectors": len({b["sector"] for b in rows}),
            **{k: sum(b["counts"][k] for b in rows) for k in COUNTS},
            "fresh": sum(b.get("fresh", 0) for b in rows),
            "mirror": {
                k: sum(b["mirror"][k] for b in rows)
                for k in ("review", "strong", "slow", "lone")
            },
            "controls": [sum(b["controls"][i] for b in rows) for i in (0, 1)],
            "pixels": {
                k: sum(b.get("pixels", {}).get(k, 0) for b in rows) for k in PLACES
            },
        }
    return result


def excluded(lists=None):
    """Official list and every star that somebody already has in a list."""
    official, names = lists or listed()
    catalogue = read(ROOT.parent / "catalog.json")["rows"]
    return official, names | {
        int(t)
        for r in catalogue
        if (t := str(r["tic_id"] or "").removeprefix("TIC ").strip()).isdecimal()
    }


def progress(batches):
    """How many stars of each sector were already drawn, and which ones ended."""
    done, spent = Counter(), set()
    for b in batches:
        key = f"{b['source']}-{b['sector']}"
        done[key] += b.get("drawn", FORMER)
        if done[key] >= b["able"]:
            spent.add(key)
        else:
            spent.discard(key)
    return done, spent


def plan(batches, available, parts=PARTS, limit=LIMIT):
    """One sector for each machine, as if they ran one after the other."""
    done, spent = progress(batches)
    jobs = []
    for _ in range(parts):
        source, sector, offset = queue(available, done, spent)
        jobs.append({"source": source, "sector": sector, "offset": offset})
        done[f"{source}-{sector}"] += limit
    return jobs


def studied(numbers):
    """Stars that had a dedicated 2-minute observation in any sector."""
    with ThreadPoolExecutor(4) as pool:
        lists = pool.map(sky.curves, numbers)
        return np.unique(np.concatenate([list(found) for found in lists]))


def work(job, folder=None, lists=None, limit=LIMIT, seen=()):
    """The search of one machine. Returns counts and the number of signals sent."""
    begun = time.monotonic()
    source, sector, offset = job["source"], job["sector"], job["offset"]
    official, names = excluded(lists)
    stars = survey(source, sector, sky.sectors(source))
    seen = {int(t) for t in seen} if source == "faint" else set()
    sample, able = pick(stars, sector, offset, names, limit, seen)
    if not sample:
        # The sector ended. This record keeps it out of the next plans.
        zero = dict.fromkeys(COUNTS, 0)
        batch = {"at": now(), "source": source, "sector": sector, "able": able}
        batch |= {"drawn": 0, "minutes": 0, "magnitude": 0, "counts": zero}
        return batch | {"mirror": tally([]), "controls": [0, 0]}, 0
    orbits = Counter(r["tic"] for r in official)
    controls = {
        r["tic"]: r["period"]
        for r in official
        if r["disposition"] in ("CP", "KP")
        and orbits[r["tic"]] == 1
        and r["period"]
        and 1 <= r["period"] <= 13
        and r["tic"] in stars
    }
    tests = sorted(controls, key=lambda t: order(sector, t))[:CONTROLS]
    files = {
        t: [(n, stars[t][n]) for n in nearest(stars[t], sector)] for t in sample + tests
    }
    print(source, sector, "estrelas", len(sample), "de", able, flush=True)
    jobs = [(source, t, files[t], None) for t in sample]
    jobs += [(source, t, files[t], controls[t]) for t in tests]
    with ProcessPoolExecutor(os.cpu_count(), initializer=start) as pool:
        results = list(pool.map(attempt, jobs, chunksize=4))
    searched, checked = results[: len(sample)], results[len(sample) :]
    valid = [r for r in searched if r["curves"]]
    if len(valid) < 0.8 * len(sample):
        raise ValueError("Muitas curvas indisponíveis")
    levels = tally(valid)
    hits = [r for r in valid if r["level"]]
    strong, sent, places = (
        deliver(hits, source, files, folder) if folder else (0, 0, None)
    )
    if folder:
        # A strong reading that fails a later check goes back to ordinary review.
        levels["review"] += levels["strong"] - strong
        levels["strong"] = strong
    batch = {
        "at": now(),
        "source": source,
        "sector": sector,
        "pass": offset // limit + 1,
        "able": able,
        "drawn": len(sample),
        "minutes": round((time.monotonic() - begun) / 60, 1),
        "magnitude": round(
            float(np.median([r["magnitude"] for r in valid if r["magnitude"]])), 1
        ),
        "counts": {
            "stars": len(valid),
            "curves": sum(r["curves"] for r in valid),
            **levels,
        },
        **({"fresh": sum(r["tic"] not in seen for r in valid)} if seen else {}),
        **({"pixels": places} if places else {}),
        "mirror": tally(valid, "mirror"),
        "controls": [sum(r.get("hit", False) for r in checked), len(checked)],
    }
    print(
        "Estrelas",
        len(valid),
        "minutos",
        batch["minutes"],
        "avisos falsos nas curvas invertidas",
        sum(batch["mirror"].values()),
        flush=True,
    )
    return batch, sent


def record(batches, path=PATH):
    state = read(path) if path.exists() else {"batches": []}
    state["batches"] += batches
    state.update(
        protocol=PROTOCOL,
        at=max(b["at"] for b in state["batches"]),
        model=restore()["version"],
        totals=totals(state["batches"]),
    )
    write(path, state)


def main(step, folder, part=0):
    """Steps of the daily run. Only `plan` and `merge` see the public report."""
    folder = Path(folder)
    if step == "plan":
        available = {s: sky.sectors(s) for s in ("short", "faint")}
        batches = read(PATH)["batches"] if PATH.exists() else []
        write(folder / "plan.json", plan(batches, available))
        np.save(folder / "studied.npy", studied(available["short"]))
    elif step == "part":
        job = read(folder / "plan.json")[int(part)]
        seen = np.load(folder / "studied.npy")
        batch, _ = work(job, os.getenv("ASTERIA_PRIVATE"), seen=seen)
        write(folder / f"batch-{part}.json", batch)
    elif step == "merge":
        record([read(f) for f in sorted(folder.glob("**/batch-*.json"))])
    else:
        raise SystemExit("Use plan, part ou merge")


if __name__ == "__main__":
    main(*sys.argv[1:])
