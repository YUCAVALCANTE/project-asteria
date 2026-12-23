"""Turn a blind search into evidence, then into the level of the private alert.

`describe` measures the five peaks of one curve. `verdict` compares the sectors
of a star using only those measurements, so tests, monitor and alert agree.
"""

import json
import os
from collections import defaultdict
from pathlib import Path

import numpy as np

from .dossiers import measure
from .search import phase, prepare

PROTOCOL = "22.3"
MODEL = Path("experiments/tess-model.json")
FEATURES = (
    "snr",
    "depth",
    "hours",
    "period",
    "duty",
    "parity",
    "secondary",
    "half",
    "spread",
    "center",
    "shoulder",
    "edge",
    "outside",
    "alarms",
)


def valid(values):
    return [v for v in values if v is not None]


def shape(series, peak):
    """Mean loss of light in four zones, from the center to beyond the edges."""
    t, y, _ = series
    x = abs(phase(t, peak["period"], peak["epoch"])) / peak["duration"]
    zones = []
    for a, b in ((0, 0.15), (0.15, 0.35), (0.35, 0.5), (0.5, 0.8)):
        part = y[(x >= a) & (x < b)]
        loss = (1 - part.mean()) / max(peak["depth"], 1e-6) if len(part) else 0
        zones.append(round(float(loss), 4))
    return zones


def depths(series, peak, offset=0.0):
    """Depth of every passage, in order. Missing passages stay as None."""
    values = [w["depth"] for w in measure(series, peak, offset)["events"]]
    return [None if v is None else round(v, 1) for v in values]


def describe(row, curve, peaks):
    series = (*prepare(*curve)[:2], row["info"]["TIMEDEL"])
    return {
        "id": row["id"],
        "sha256": row["sha256"],
        "sector": row["info"]["sector"],
        "peaks": [
            {
                **{k: p[k] for k in ("period", "epoch", "duration", "depth", "snr")},
                **{k: p[k] for k in ("events", "odd_even", "secondary")},
                "alarms": len(p["alerts"]),
                "passages": depths(series, p),
                "half": depths(series, p, 0.5),
                "shape": shape(series, p),
            }
            for p in peaks
        ],
    }


def features(p):
    depth = max(p["depth"], 1e-6)
    seen, half = valid(p["passages"]), valid(p["half"])
    mean = np.mean(seen) if seen else 0
    middle = np.median(seen) if seen else 0
    row = [
        np.log10(max(p["snr"], 1e-3)),
        np.log10(depth),
        p["duration"] * 24,
        np.log10(p["period"]),
        p["duration"] / p["period"],
        (p["odd_even"] or 0) / depth,
        (p["secondary"] or 0) / depth,
        np.mean(half) / middle if len(half) >= 3 and middle > 0 else 0,
        np.std(seen, ddof=1) / mean if len(seen) >= 3 and mean > 0 else 3,
        *p["shape"],
        p["alarms"],
    ]
    return np.clip(np.asarray(row, dtype=float), -50, 50)


def pack(forest):
    """Plain numbers instead of a pickle, so old weights stay safe to open."""
    trees = []
    for tree in (e.tree_ for e in forest.estimators_):
        share = tree.value[:, 0, 1] / tree.value[:, 0].sum(axis=1)
        trees.append(
            [
                tree.children_left.tolist(),
                tree.children_right.tolist(),
                tree.feature.tolist(),
                tree.threshold.round(6).tolist(),
                share.round(4).tolist(),
            ]
        )
    return trees


def score(model, peak):
    x = features(peak)
    votes = []
    for left, right, feature, cut, share in model["trees"]:
        i = 0
        while left[i] != -1:
            i = left[i] if x[feature[i]] <= cut[i] else right[i]
        votes.append(share[i])
    return float(np.mean(votes))


def restore(path=MODEL):
    model = json.loads(path.read_text(encoding="utf8"))
    if tuple(model["features"]) != FEATURES:
        raise ValueError("Modelo com outras medidas")
    return model


def sustained(p):
    seen = valid(p["passages"])
    return (
        p["events"] >= 3
        and p["snr"] >= 7
        and sum(v > 0 for v in seen) >= 3
        and np.median(sorted(seen)[:-1]) > 0
    )


def alternating(p):
    """Odd and even dips differ beyond the scatter of the dips themselves.

    The formal photometric error ignores the variability of the star. It raised
    this alarm for half of the simulated planets.
    """
    odd, even = valid(p["passages"][::2]), valid(p["passages"][1::2])
    n = len(odd) + len(even)
    if min(len(odd), len(even)) < 2 or n < 5:
        return False
    residual = np.r_[odd - np.mean(odd), even - np.mean(even)]
    error = np.sqrt((residual**2).sum() / (n - 2) * (1 / len(odd) + 1 / len(even)))
    gap = abs(np.mean(odd) - np.mean(even))
    return bool(gap > 0.3 * np.median(odd + even) and gap > 4 * error)


def eclipsing(peaks):
    """A second dip half an orbit later, beyond its own scatter, in any sector."""
    main = np.median([v for p in peaks for v in valid(p["passages"])])
    half = [v for p in peaks for v in valid(p["half"])]
    if len(half) < 3:
        return False
    error = np.std(half, ddof=1) / np.sqrt(len(half))
    return bool(np.mean(half) > 0.1 * main and np.mean(half) > 3 * error)


def compare(first, second, model):
    """Two independent detections of one star. Dates are not chained across years:
    the period error grows with every orbit and would discard real planets."""
    pair = (first, second)
    if not all(map(sustained, pair)):
        return None
    if abs(second["period"] / first["period"] - 1) >= 0.01:
        return None
    a, b = (float(np.median(valid(p["passages"]))) for p in pair)
    if min(a, b) <= 0 or not 0.5 <= b / a <= 2:
        return None
    if any(map(alternating, pair)) or eclipsing(pair):
        return None
    value = float(np.mean([score(model, p) for p in pair]))
    if value < model["cuts"]["review"]:
        return None
    seen = [v for p in pair for v in valid(p["passages"])]
    half = [v for p in pair for v in valid(p["half"])]
    good = sum(v > 0 for v in seen)
    checks = [
        [
            f"Queda em pelo menos 80% das passagens medidas ({good} de {len(seen)})",
            len(seen) >= 6 and good >= 0.8 * len(seen),
        ],
        [
            "Sem queda relevante a meia órbita, que sugeriria estrela dupla",
            bool(half) and float(np.median(half)) <= np.median(seen) / 3,
        ],
        ["Profundidade de até 2,5%", first["depth"] <= 0.025],
        ["Duração menor que o limite de 6 horas da busca", first["duration"] < 0.249],
        [
            "Nota da IA na faixa dos planetas confirmados",
            value >= model["cuts"]["strong"],
        ],
    ]
    # Plain booleans, because numpy ones cannot be written as JSON.
    checks = [[name, bool(ok)] for name, ok in checks]
    return {"score": round(value, 4), "depth": round(a, 1), "checks": checks}


def verdict(items, model):
    """Best pair of sectors for one star, or None when nothing deserves review."""
    best = None
    for one in items:
        for other in items:
            if one["sector"] == other["sector"] or not one["peaks"]:
                continue
            for p in other["peaks"]:
                result = compare(one["peaks"][0], p, model)
                if not result:
                    continue
                result |= {
                    "id": one["id"],
                    "other": other["id"],
                    "sha256": [one["sha256"], other["sha256"]],
                    "strong": all(ok for _, ok in result["checks"]),
                }
                if not best or (result["strong"], result["score"]) > (
                    best["strong"],
                    best["score"],
                ):
                    best = result
    return best


def reserve(found, state, lists, previous, version):
    """Split what everybody already knows from what only the owner should read.

    A signal is delivered once: when one of its curves is new or when another
    model starts to judge it. The names never enter the public report or the log.
    """
    from .alerts import related

    periods = {i["row"]["id"]: i["peaks"][0]["period"] for i in state["records"]}
    added = set(state["reports"][-1]["added"]) if state.get("reports") else set()
    known, private, fresh = {}, {}, {}
    for tic, proof in found.items():
        if related(periods[proof["id"]], lists.get(tic) or []):
            known[tic] = proof
            continue
        private[tic] = proof
        if previous.get("model") != version or added & {proof["id"], proof["other"]}:
            fresh[tic] = proof
    return known, private, fresh


def run(out, state):
    """Evidence for every monitored star, written next to the monitor index."""
    from .batch import write
    from .monitor import read
    from .research import load_curve

    model = restore()
    stars = defaultdict(list)
    for item in state["records"]:
        row = item["row"]
        curve = load_curve(row["id"], row["sha256"], out)
        stars[row["info"]["tic"]].append(describe(row, curve, item["peaks"]))
    found = {str(t): verdict(v, model) for t, v in sorted(stars.items())}
    path, listed = out / "evidence.json", out / "candidates.json"
    known, private, fresh = reserve(
        {t: v for t, v in found.items() if v},
        state,
        read(listed)["targets"] if listed.exists() else {},
        read(path) if path.exists() else {},
        model["version"],
    )
    if fresh and (folder := os.getenv("ASTERIA_PRIVATE")):
        from .vet import recheck

        names = read(listed)["targets"] if listed.exists() else {}
        rows = {i["row"]["id"]: i["row"]["info"] for i in state["records"]}
        fresh = {
            t: p
            | {
                "vet": recheck(
                    t, stars[int(t)], p, [rows[p["id"]], rows[p["other"]]], names.get(t)
                )
            }
            for t, p in fresh.items()
        }
        write(Path(folder) / "evidence.json", fresh)
    report = {
        "protocol": PROTOCOL,
        "model": model["version"],
        "stars": len(found),
        "pairs": sum(len(v) > 1 for v in stars.values()),
        "found": known,
        "reserved": len(private),
    }
    write(path, report)
    return report


if __name__ == "__main__":
    from .monitor import OUT, read

    report = run(OUT, read(OUT / "index.json"))
    print(report["model"], report["pairs"], report["reserved"])
