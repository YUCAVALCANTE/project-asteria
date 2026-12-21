"""Separate catalog-level experiment, using Kepler pipeline measurements only."""

import joblib
import numpy as np
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import average_precision_score, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline

from .batch import write
from .stage3_data import KOI, OUT, TCE, WORK, old_ids, query, read

REPORT = OUT / "vetting.json"
CLASSES = ["planet", "eclipse", "nontransit", "other"]
FEATURES = [
    "tce_duration",
    "tce_depth",
    "tce_impact",
    "tce_model_snr",
    "tce_max_sngle_ev",
    "tce_max_mult_ev",
    "tce_bin_oedp_stat",
    "tce_robstat",
    "tce_mesmad",
    "tce_chisqgof",
    "tce_chisqgofdof",
    "wst_depth",
    "wst_depth_err",
    "tce_dikco_msky",
    "tce_dikco_msky_err",
    "tce_ror",
    "tce_sradius",
    "tce_num_transits",
]


def cohort():
    blocked = old_ids() | {r["id"] for r in read(OUT / "split.json")}
    data = query("Q1_Q17_DR25_TCE", TCE)
    tces = {(r["kepid"], r["tce_plnt_num"]): r for r in data}
    if len(tces) != len(data):
        raise ValueError("TCE repetido")
    events = []
    for r in query("Q1_Q17_DR25_KOI", KOI):
        k = r["kepid"]
        if (
            k in blocked
            or r["koi_tce_delivname"] != "q1_q17_dr25_tce"
            or r["koi_disposition"] not in ("CONFIRMED", "FALSE POSITIVE")
        ):
            continue
        t = tces.get((k, r["koi_tce_plnt_num"]))
        if not t or not all(
            [
                t["tce_period"],
                t["tce_time0bk"],
                r["koi_period"],
                r["koi_time0bk"],
                r["koi_duration"],
            ]
        ):
            continue
        p = float(r["koi_period"])
        delta = abs(
            (float(t["tce_time0bk"]) - float(r["koi_time0bk"]) + p / 2) % p - p / 2
        )
        if (
            abs(float(t["tce_period"]) / p - 1) >= 0.01
            or delta > float(r["koi_duration"]) / 48
            or float(t["dec"]) <= 0
        ):
            continue
        category = (
            "planet"
            if r["koi_disposition"] == "CONFIRMED"
            else "eclipse"
            if r["koi_fpflag_ss"] == "1"
            else "nontransit"
            if r["koi_fpflag_nt"] == "1"
            else "other"
        )
        values = [float(t[f]) if t[f] else None for f in FEATURES]
        events.append(
            {
                "star": k,
                "koi": r["kepoi_name"],
                "tce": r["koi_tce_plnt_num"],
                "label": category,
                "features": values,
            }
        )
    events.sort(key=lambda x: x["koi"])
    if len({(e["star"], e["tce"]) for e in events}) != len(events):
        raise ValueError("Associação ambígua")
    groups = np.array([e["star"] for e in events])
    train, rest = next(
        GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=731).split(
            groups, groups=groups
        )
    )
    a, b = next(
        GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=42).split(
            groups[rest], groups=groups[rest]
        )
    )
    for split, ids in (("train", train), ("validation", rest[a]), ("test", rest[b])):
        for i in ids:
            events[i]["split"] = split
    return events


def cutoff(y, score):
    # The largest possible recall with at most 10% validation false positives.
    neg = np.sort(score[~y])[::-1]
    return float(np.nextafter(neg[len(neg) // 10], np.inf))


def metrics(y, s, cut):
    pred = s >= cut
    tn, fp, fn, tp = map(int, confusion_matrix(y, pred, labels=[False, True]).ravel())
    return {
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "precision": tp / max(1, tp + fp),
        "recall": tp / max(1, tp + fn),
        "ap": float(average_precision_score(y, s)) if y.any() else None,
    }


def estimator():
    return make_pipeline(
        SimpleImputer(strategy="median"),
        ExtraTreesClassifier(
            n_estimators=300,
            min_samples_leaf=3,
            random_state=731,
            n_jobs=2,
            class_weight="balanced",
        ),
    )


def run():
    WORK.mkdir(parents=True, exist_ok=True)
    path = OUT / "events.json"
    if not path.exists():
        write(path, cohort())
    rows = read(path)
    x = np.array([r["features"] for r in rows], float)
    y = np.array([CLASSES.index(r["label"]) for r in rows])
    parts = np.array([r["split"] for r in rows])
    tr, va, te = [parts == p for p in ("train", "validation", "test")]
    clf = estimator()
    clf.fit(x[tr], y[tr])
    cut = cutoff(y[va] == 0, clf.predict_proba(x[va])[:, 0])
    joblib.dump(clf, WORK / "vetting.joblib")
    write(
        OUT / "vetting-lock.json",
        {"cut": cut, "features": FEATURES, "classes": CLASSES},
    )
    scores = clf.predict_proba(x[te])
    table = confusion_matrix(y[te], scores.argmax(1), labels=range(4))
    result = {
        "classes": CLASSES,
        "threshold": cut,
        "matrix": table.tolist(),
        "test": metrics(y[te] == 0, scores[:, 0], cut),
        "stars": len({r["star"] for r in rows}),
        "events": len(rows),
        "counts": {
            k: len({r["star"] for r in rows if r["split"] == k})
            for k in ("train", "validation", "test")
        },
    }
    write(REPORT, result)
    write(
        OUT / "vetting-test.json",
        [
            {
                "koi": r["koi"],
                "star": r["star"],
                "label": r["label"],
                "scores": s.tolist(),
            }
            for r, s in zip(
                [r for r in rows if r["split"] == "test"], scores, strict=True
            )
        ],
    )
    print(result)


if __name__ == "__main__":
    run()
