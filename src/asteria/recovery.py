"""Hide simulated planets in observed TESS curves and count how many survive.

The search never sees the hidden parameters. They are only used afterwards, to
score the answer. The same gates of the monitor and of the private alert apply.
"""

import os
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from itertools import pairwise

import numpy as np

from .batch import ROOT, write
from .evidence import describe, restore, verdict
from .lab import evaluate
from .monitor import OUT, now, read
from .physics import Orbit
from .research import load_curve
from .search import prepare, search

PROTOCOL = "22.1"
PATH = ROOT / "watch" / "recovery.json"
SEED = 22
TRIALS = 80
# Sizes in Earth radii for a star with the size of the Sun, periods in days.
SIZES = (1, 1.5, 2, 3, 4, 6, 8, 12)
PERIODS = (1, 3, 6, 9, 13)
STAGES = ("covered", "found", "first", "review", "strong")


def hosts(index, follow, lists, catalog):
    """Unlabelled stars, absent from every planet or candidate list."""
    known = {str(r["tic_id"]).removeprefix("TIC ").strip() for r in catalog}
    stars = defaultdict(dict)
    for item in index["records"]:
        row = item["row"]
        if row["label"] or lists.get(str(row["info"]["tic"])) != []:
            continue
        stars[row["info"]["tic"]][row["info"]["sector"]] = row
    for case in follow["cases"]:
        if int(case["tic"]) in stars:
            for row in case["products"]:
                stars[int(case["tic"])].setdefault(
                    row["info"]["sector"], {"label": {}, **row}
                )
    return {
        tic: [rows[n] for n in sorted(rows)]
        for tic, rows in sorted(stars.items())
        if str(tic) not in known
    }


def scatter(curve):
    """Robust hourly scatter of the detrended curve, in ppm."""
    t, y, _ = prepare(*curve)
    _, idx = np.unique(np.floor(t * 24), return_inverse=True)
    count = np.bincount(idx)
    means = (np.bincount(idx, y) / count)[count >= 15]
    return float(1.4826e6 * np.median(abs(means - np.median(means))))


def observe(curve):
    try:
        peaks = search(*curve)
    except ValueError as exc:
        if str(exc) != "Fluxo inválido":
            raise
        return []
    return peaks


def draw(rng, sizes, periods, start):
    """One hidden planet, with a random chord across the star."""
    radius, period = rng.uniform(*sizes), rng.uniform(*periods)
    flat = Orbit(radius, period, 90)
    b = rng.uniform(0, 1)
    return Orbit(
        radius,
        period,
        float(np.degrees(np.arccos(b / flat.axis))),
        start + rng.uniform(0, period),
    )


def inject(curve, orbit):
    t, f, e, m = curve
    return t, f * orbit.flux(t, 120 / 86400), e, m


_state = {}


def load(kepler=False):
    if kepler:
        from .monitor import frozen

        _state["models"] = frozen()
        import torch

        torch.set_num_threads(1)
    else:
        _state["model"] = restore()


def trial(job):
    """Hide the same planet in two sectors and follow it through every gate."""
    seed, sizes, periods, rows = job
    rng = np.random.default_rng(seed)
    rows = [rows[i] for i in rng.permutation(len(rows))[:2]]
    clean = [load_curve(r["id"], r["sha256"], OUT) for r in rows]
    orbit = draw(rng, sizes, periods, clean[0][0][0])
    curves = [inject(c, orbit) for c in clean]
    peaks = observe(curves[0])
    truth = evaluate(orbit, curves[0], peaks)
    found = truth["status"] == "Recuperado"
    out = {
        "tic": rows[0]["info"]["tic"],
        "sectors": [r["info"]["sector"] for r in rows],
        "radius": round(orbit.radius, 3),
        "period": round(orbit.period, 4),
        "b": round(float(orbit.b), 3),
        "noise": round(scatter(clean[0]), 1),
        "covered": truth["status"] != "Cobertura insuficiente",
        "found": found,
        "first": found and truth["rank"] == 1,
        "review": False,
        "strong": False,
    }
    if peaks:
        others = observe(curves[1])
        items = [
            describe(r, c, p)
            for r, c, p in zip(rows, curves, (peaks, others), strict=True)
        ]
        result = verdict(items, _state["model"])
        # Only the hidden planet counts. Another signal of the star does not.
        if result:
            period = next(i for i in items if i["id"] == result["id"])["peaks"][0]
            hit = abs(period["period"] / orbit.period - 1) < 0.01
            out["review"] = hit
            out["strong"] = hit and result["strong"]
    return out


def blank(rows):
    """The same star without any hidden planet: whatever passes is a false alarm."""
    items = []
    for row in rows:
        curve = load_curve(row["id"], row["sha256"], OUT)
        peaks = observe(curve)
        if peaks:
            items.append(describe(row, curve, peaks))
    result = verdict(items, _state["model"])
    return {
        "tic": rows[0]["info"]["tic"],
        "curves": len(items),
        "review": result is not None,
        "strong": bool(result and result["strong"]),
        "verdict": result,
    }


def wilson(k, n):
    if not n:
        return None
    z = 1.96
    p, d = k / n, 1 + z * z / n
    mid = (p + z * z / (2 * n)) / d
    half = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(float(mid - half), 4), round(float(mid + half), 4)]


def tally(rows):
    return {"n": len(rows), **{k: sum(r[k] for r in rows) for k in STAGES}}


def summarize(trials, median):
    cells = []
    for i, size in enumerate(pairwise(SIZES)):
        for j, span in enumerate(pairwise(PERIODS)):
            rows = [r for r in trials if r["cell"] == [i, j]]
            quiet = [r for r in rows if r["noise"] <= median]
            cells.append(
                {
                    "size": size,
                    "period": span,
                    "all": tally(rows)
                    | {"interval": wilson(tally(rows)["found"], len(rows))},
                    "quiet": tally(quiet),
                }
            )
    return cells


def run(trials=TRIALS, workers=None):
    index = read(OUT / "index.json")
    stars = hosts(
        index,
        read(OUT / "follow.json"),
        read(OUT / "candidates.json")["targets"],
        read(ROOT.parent / "catalog.json")["rows"],
    )
    several = [rows for rows in stars.values() if len(rows) >= 2]
    if len(several) < 10:
        raise ValueError("Poucas estrelas com dois setores")
    jobs, cells = [], []
    for i, size in enumerate(pairwise(SIZES)):
        for j, span in enumerate(pairwise(PERIODS)):
            order = np.random.default_rng([SEED, i, j]).permutation(len(several))
            for n in range(trials):
                # Every star is used before any star repeats in the same cell.
                rows = several[order[n % len(several)]]
                jobs.append(([SEED, i, j, n], size, span, rows))
                cells.append([i, j])
    with ProcessPoolExecutor(workers or os.cpu_count(), initializer=load) as pool:
        results = list(pool.map(trial, jobs, chunksize=8))
        empty = list(pool.map(blank, several, chunksize=2))
    results = [r | {"cell": c} for r, c in zip(results, cells, strict=True)]
    median = float(np.median([r["noise"] for r in results]))
    report = {
        "protocol": PROTOCOL,
        "at": now(),
        "data": index["reports"][-1]["finished"],
        "model": restore()["version"],
        "seed": SEED,
        "stars": len(several),
        "noise": round(median, 1),
        "total": tally(results),
        "cells": summarize(results, median),
        "blank": {
            "stars": len(empty),
            **{
                k: sum(int(e[k]) for e in empty) for k in ("curves", "review", "strong")
            },
            "found": {str(e["tic"]): e["verdict"] for e in empty if e["verdict"]},
        },
        "trials": results,
    }
    write(PATH, report, None)
    print(report["total"], report["blank"], flush=True)
    return report


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--trials", type=int, default=TRIALS)
    run(parser.parse_args().trials)
