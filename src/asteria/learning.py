"""Monthly training with labels confirmed by astronomers, never by this project.

A star belongs to the training or to the test set forever. A new model replaces
the current one only when it ranks the test stars clearly better.
"""

import argparse

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import average_precision_score
from sklearn.model_selection import GroupKFold

from .batch import write
from .benchmark import PATH as SOURCE
from .evidence import FEATURES, MODEL, features, pack, restore, score, verdict
from .monitor import OUT, now, read

PROTOCOL = "22.3"
PATH = OUT / "learning.json"
REPEATS = 2000


def examples(stars, part):
    rows = []
    for tic, star in sorted(stars.items(), key=lambda i: int(i[0])):
        group = star["signal"]["group"]
        if star["split"] != part or group == "open":
            continue
        for sector in star["sectors"]:
            if sector["rank"]:
                peak = sector["evidence"]["peaks"][sector["rank"] - 1]
                rows.append((int(tic), peak, group == "planet", sector["legacy"]))
    return rows


def forest():
    return RandomForestClassifier(
        n_estimators=200,
        min_samples_leaf=3,
        max_depth=8,
        class_weight="balanced",
        random_state=22,
        n_jobs=1,
    )


def thresholds(y, values):
    """Cuts from out-of-fold scores: 90% of the planets pass the first one,
    and at most one false alarm in ten passes the second."""
    return {
        "review": round(float(np.quantile(values[y], 0.1)), 4),
        "strong": round(float(np.quantile(values[~y], 0.9)), 4),
    }


def fit(rows):
    x = np.array([features(r[1]) for r in rows])
    y = np.array([r[2] for r in rows])
    stars = np.array([r[0] for r in rows])
    if min(len(set(stars[y])), len(set(stars[~y]))) < 30:
        raise ValueError("Poucas estrelas para o treino")
    outside = np.zeros(len(y))
    for a, b in GroupKFold(8).split(x, y, stars):
        outside[b] = forest().fit(x[a], y[a]).predict_proba(x[b])[:, 1]
    return pack(forest().fit(x, y)), thresholds(y, outside), outside


def assess(y, values, accepted):
    return {
        "ap": round(float(average_precision_score(y, values)), 4),
        "tp": int((accepted & y).sum()),
        "fp": int((accepted & ~y).sum()),
        "tn": int((~accepted & ~y).sum()),
        "fn": int((~accepted & y).sum()),
    }


def gain(stars, y, new, old):
    """Resample whole stars. The lower limit must be above zero to promote."""
    rng = np.random.default_rng(22)
    groups = [np.flatnonzero(stars == s) for s in np.unique(stars)]
    values = []
    for _ in range(REPEATS):
        idx = np.concatenate(
            [groups[i] for i in rng.integers(len(groups), size=len(groups))]
        )
        if len(set(y[idx])) == 2:
            values.append(
                average_precision_score(y[idx], new[idx])
                - average_precision_score(y[idx], old[idx])
            )
    return [round(float(v), 4) for v in np.quantile(values, [0.025, 0.975])]


def legacy(rows, cuts):
    """The models trained with Kepler, which were used until this stage."""
    accepted = np.array([all(r[3][k] >= cuts[k] for k in cuts) for r in rows])
    return np.array([(r[3]["RF"] + r[3]["CNN"]) / 2 for r in rows]), accepted


def summarize(stars, model):
    """Public counts. The alert is measured only on stars never used to train."""
    result = {}
    for group in ("planet", "open", "false"):
        rows = [s for s in stars.values() if s["signal"]["group"] == group]
        unseen = [
            s["sectors"]
            for s in rows
            if len(s["sectors"]) == 2 and (group == "open" or s["split"] == "test")
        ]
        levels = [verdict([r["evidence"] for r in v], model) for v in unseen]
        result[group] = {
            "n": len(rows),
            "found": sum(any(r["rank"] for r in s["sectors"]) for s in rows),
            "two": len(unseen),
            "review": sum(v is not None for v in levels),
            "strong": sum(bool(v and v["strong"]) for v in levels),
        }
    return {"protocol": PROTOCOL, "at": now(), "summary": result}


def run(force=False):
    stamp = now()
    past = read(PATH) if PATH.exists() else {"history": []}
    if not force and any(h["at"][:7] == stamp[:7] for h in past["history"]):
        print("Treino deste mês já registrado")
        return past
    stars = read(SOURCE)["stars"]
    train, test = examples(stars, "train"), examples(stars, "test")
    trees, cuts, _ = fit(train)
    model = {
        "version": "tess-" + stamp[:10],
        "features": FEATURES,
        "cuts": cuts,
        "trees": trees,
    }
    y = np.array([r[2] for r in test])
    tics = np.array([r[0] for r in test])
    new = np.array([score(model, r[1]) for r in test])
    if MODEL.exists():
        current = restore()
        old = np.array([score(current, r[1]) for r in test])
        used, name = old >= current["cuts"]["review"], current["version"]
    else:
        old, used = legacy(test, read(OUT / "index.json")["thresholds"])
        name = "kepler-v1"
    interval = gain(tics, y, new, old)
    promoted = interval[0] > 0
    if promoted:
        write(MODEL, model, None)
    if MODEL.exists():
        write(OUT / "benchmark-summary.json", summarize(stars, restore()))
    entry = {
        "at": stamp,
        "version": model["version"],
        "previous": name,
        "cuts": cuts,
        "counts": {"train": len(train), "test": len(test)},
        "stars": {"train": len({r[0] for r in train}), "test": len(set(tics.tolist()))},
        "test": {
            "candidate": assess(y, new, new >= cuts["review"]),
            "strong": assess(y, new, new >= cuts["strong"]),
            "current": assess(y, old, used),
        },
        "gain": interval,
        "promoted": promoted,
    }
    report = {
        "protocol": PROTOCOL,
        "current": model["version"] if promoted else name,
        "history": [*past["history"], entry],
    }
    write(PATH, report)
    print(entry, flush=True)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true")
    run(parser.parse_args().force)
