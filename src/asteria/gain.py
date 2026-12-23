"""How much the sum of sectors improves on the search of nearby sectors.

Known planets test the search on real signals. Simulated ones, hidden in the
light of unlisted stars, tell which sizes and periods it can reach.
"""

import os
import warnings
from concurrent.futures import ProcessPoolExecutor
from itertools import pairwise

import numpy as np

from . import dips, stack
from .batch import ROOT, write
from .evidence import describe, sustained
from .physics import Orbit
from .search import prepare, search

PATH = ROOT / "watch" / "gain.json"
SEED = 26
STARS = 100
EACH = 3
# Radii in Earths for a star like the Sun, periods in days.
SIZES = (1, 1.5, 2, 3, 4)
PERIODS = (3, 10, 30, 80)
# Confirmed planet whose dip takes only 0.01% of the light.
EXAMPLE = ("TOI-1462.01", 188768068)
REACH = 12
GROUPS = ((2, 5), (5, 13), (13, 100))


def before(rows):
    """Periods that the search of the three latest sectors can repeat."""
    periods, parts = [], []
    for info, curve, _ in rows[-3:]:
        try:
            name = {"id": "", "sha256": "", "info": info}
            found = describe(name, curve, search(*curve))["peaks"]
            parts.append(prepare(*curve)[:2])
        except ValueError:
            continue
        periods += [p["period"] for p in found if sustained(p)]
    joined = [dips.slow(g) for g in dips.groups(parts)]
    return periods + [j["period"] for j in joined if j]


def compare(rows, period, star):
    row = stack.seek(stack.clean(stack.binned(rows)), *star)
    return {
        "before": any(abs(p / period - 1) < 0.01 for p in before(rows)),
        "now": row is not None and stack.same(row["period"], period),
    }


def draw(rng, start):
    """One planet, even in the logarithm of size and period, on a random chord."""
    radius, period = (
        float(np.exp(rng.uniform(*np.log([v[0], v[-1]])))) for v in (SIZES, PERIODS)
    )
    axis = Orbit(radius, period, 90).axis
    angle = float(np.degrees(np.arccos(rng.uniform(0, 1) / axis)))
    return Orbit(radius, period, angle, start + rng.uniform(0, period))


def examine(job):
    from .wide import load

    tic, files, known = job
    rows = load("short", tic, files)
    if len(rows) < 3:
        return []
    size = {"sectors": len(rows)}
    if known:
        star = stack.weight(rows[0][0])
        return [size | {"period": known} | compare(rows, known, star)]
    found = []
    rng = np.random.default_rng([SEED, tic])
    for _ in range(EACH):
        orbit = draw(rng, rows[0][1][0][0])
        hidden = [
            (info, (t, f * orbit.flux(t, 120 / 86400), e, m), extra)
            for info, (t, f, e, m), extra in rows
        ]
        found.append(
            size
            | {"radius": orbit.radius, "period": orbit.period}
            | compare(hidden, orbit.period, (1.0, 1.0))
        )
    return found


def example(files):
    """Average light around the dips of a known planet, with more and more
    passages. A single one shows nothing."""
    from .wide import load

    rows = load("short", EXAMPLE[1], files)
    parts = stack.clean(stack.binned(rows))
    found = stack.seek(parts, *stack.weight(rows[0][0]))
    if not found:
        return None
    t, y = (np.concatenate(v) for v in zip(*parts, strict=True))
    good = np.isfinite(y)
    t, y = t[good], y[good]
    turns = np.round((t - found["epoch"]) / found["period"])
    x = (t - found["epoch"] - turns * found["period"]) * 24
    # Only passages seen from beginning to end.
    near = abs(x) < REACH
    names, counts = np.unique(turns[near], return_counts=True)
    names = names[counts >= 0.95 * 12 * REACH]
    panels = []
    for n in (1, 10, len(names)):
        keep = near & np.isin(turns, names[:n])
        index = np.floor(x[keep] * 2).astype(int)
        panels.append(
            {
                "passages": n,
                "points": [
                    [
                        float(i + 0.5) / 2,
                        round(float(y[keep][index == i].mean() - 1) * 1e6),
                    ]
                    for i in np.unique(index)
                ],
            }
        )
    return {
        "name": EXAMPLE[0],
        "period": round(found["period"], 3),
        "depth": round(found["depth"] * 1e6),
        "hours": found["hours"],
        "sectors": len(rows),
        "panels": panels,
    }


def attempt(job):
    warnings.simplefilter("ignore")
    try:
        return examine(job)
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return []


def tally(rows):
    return {"n": len(rows), **{k: sum(r[k] for r in rows) for k in ("before", "now")}}


def run(lists=None, stars=None, skip=(), path=PATH):
    from .monitor import now
    from .wide import listed

    official, names = lists or listed()
    stars = stars or stack.survey()
    known = {t: p for t, p in stack.planets(official, stars).items() if t not in skip}
    free = sorted(
        (t for t in stars if t not in names and t not in skip), key=stack.order
    )[:STARS]
    jobs = [(t, stack.spread(stars[t]), known.get(t)) for t in [*known, *free]]
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        results = list(pool.map(attempt, jobs))
    real = [r for rows in results[: len(known)] for r in rows]
    hidden = [r for rows in results[len(known) :] for r in rows]
    report = {
        "protocol": stack.PROTOCOL,
        "at": now(),
        "sectors": float(np.median([r["sectors"] for r in real + hidden])),
        "example": example(stack.spread(stars[EXAMPLE[1]])),
        "known": tally(real)
        | {
            "groups": [
                {"period": g} | tally([r for r in real if g[0] <= r["period"] < g[1]])
                for g in GROUPS
            ]
        },
        "simulated": tally(hidden)
        | {
            "cells": [
                {"size": s, "period": p}
                | tally(
                    [
                        r
                        for r in hidden
                        if s[0] <= r["radius"] < s[1] and p[0] <= r["period"] < p[1]
                    ]
                )
                for s in pairwise(SIZES)
                for p in pairwise(PERIODS)
            ]
        },
    }
    write(path, report)
    print(report["known"], tally(hidden), flush=True)
    return report


if __name__ == "__main__":
    run()
