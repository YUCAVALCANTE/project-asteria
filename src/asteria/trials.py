"""Measure the phase 4 checks on listed candidates whose nature is known.

Only stars already public in the TOI list enter here, so names can be shown.
"""

import os
import warnings
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from functools import partial

import numpy as np

from . import sky, vet
from .batch import ROOT, write
from .data import tap
from .monitor import now, read

PROTOCOL = "24.2"
PATH = ROOT / "watch" / "trials.json"
LIMIT = 100
WEIGHED = 20
SECTORS = 3


def cases(stars, curves):
    """Known stars found again by the blind search, with at most three sectors."""
    result = {"planet": [], "false": []}
    for tic, star in stars.items():
        signal = star["signal"]
        found = [
            s
            for s in star["sectors"]
            if s["rank"] and int(tic) in curves.get(s["sector"], {})
        ][:SECTORS]
        if signal["group"] not in result or not found:
            continue
        items = [
            {"id": str(s["sector"]), "sector": s["sector"]}
            | {"peaks": [s["evidence"]["peaks"][s["rank"] - 1]]}
            for s in found
        ]
        best = max(items, key=lambda i: i["peaks"][0]["snr"])
        depth = float(best["peaks"][0]["depth"]) * 1e6
        result[signal["group"]].append(
            {
                "tic": int(tic),
                "name": signal["name"],
                "group": signal["group"],
                "level": "review",
                "found": {
                    "items": items,
                    "verdict": {"id": best["id"], "depth": depth},
                },
                "files": [(s["sector"], curves[s["sector"]][int(tic)]) for s in found],
            }
        )
    return [r for rows in result.values() for r in rows[:LIMIT]]


def load(tic, files):
    from .wide import load as read_curves

    return read_curves("short", tic, files)


def clarity(image):
    """Strong light lost in one round spot, which anybody can recognise."""
    return image["snr"] / max(1, image["chi"])


def example(case, result):
    """Small public picture: the star and the light lost during the dip."""
    one = max(result["images"], key=clarity)
    outside, lost, star, dip = one["images"]

    def scale(image):
        top = np.nanmax(image)
        return np.clip(np.nan_to_num(image / top), 0, 1).round(2).tolist()

    return {
        "name": case["name"],
        "sector": one["sector"],
        "offset": result["pixels"]["offset"],
        "outside": scale(outside),
        "lost": scale(lost),
        "star": [round(v, 2) for v in star],
        "dip": [round(v, 2) for v in dip],
    }


def summary(tested, sizes, chances):
    """Counts per group, the error of the size and the odds that were obtained."""
    groups, odds = {}, {}
    for name in ("planet", "false"):
        rows = [(c, r) for c, r in tested if c["group"] == name]
        seen = Counter(r["pixels"]["verdict"] for _, r in rows)
        groups[name] = {
            "stars": len(rows),
            **{k: seen[k] for k in ("star", "other", "unsure")},
        }
        values = [chances[c["name"]]["fpp"] for c, _ in rows if c["name"] in chances]
        odds[name] = {
            "stars": len(values),
            "valid": sum(v < vet.VALID for v in values),
            "likely": sum(v < vet.WEAK for v in values),
        }
    ratios = [
        r["fit"]["radius"] / sizes[c["name"]]
        for c, r in tested
        if c["group"] == "planet" and r["fit"] and sizes.get(c["name"])
    ]
    size = None
    if ratios:
        low, middle, high = np.percentile(ratios, (5, 50, 95))
        size = {
            "stars": len(ratios),
            "low": round(float(low), 2),
            "middle": round(float(middle), 2),
            "high": round(float(high), 2),
        }
    return {"groups": groups, "size": size, "odds": odds}


def chosen(tested):
    """The clearest planet and the clearest neighbour, for the site."""
    result = []
    for group, verdict in (("planet", "star"), ("false", "other")):
        rows = [
            (c, r)
            for c, r in tested
            if c["group"] == group and r["pixels"]["verdict"] == verdict
        ]
        if rows:
            best = max(rows, key=lambda x: max(map(clarity, x[1]["images"])))
            result.append({"group": group, **example(*best)})
    return result


def published():
    rows = tap("select toi,pl_rade from toi")
    return {"TOI-" + r["toi"]: sky.number(r["pl_rade"]) for r in rows}


def run(path=PATH):
    stars = read(ROOT / "watch" / "benchmark.json")["stars"]
    numbers = {s["sector"] for v in stars.values() for s in v["sectors"] if s["rank"]}
    todo = cases(stars, {n: sky.curves(n) for n in sorted(numbers)})
    jobs = [(c, (load, c["tic"], c["files"])) for c in todo]
    quiet = partial(warnings.simplefilter, "ignore")
    with ProcessPoolExecutor(os.cpu_count(), initializer=quiet) as pool:
        results = list(pool.map(vet.attempt, jobs))
    tested = [(c, r) for c, r in zip(todo, results, strict=True) if r]
    if len(tested) < 0.8 * len(todo) or not todo:
        raise ValueError("Muitas imagens indisponíveis")
    # The odds take about a minute per star, so a fixed part is weighed.
    ask = {}
    for group in ("planet", "false"):
        rows = [
            (c["name"], r["case"])
            for c, r in tested
            if c["group"] == group and r["case"] and r["pixels"]["verdict"] == "star"
        ]
        step = max(1, len(rows) // WEIGHED)
        ask |= dict(rows[::step][:WEIGHED])
    report = {
        "protocol": PROTOCOL,
        "at": now(),
        **summary(tested, published(), vet.odds(ask)),
        "examples": chosen(tested),
    }
    write(path, report)
    return report


if __name__ == "__main__":
    report = run()
    print(report["groups"], report["size"], report["odds"])
