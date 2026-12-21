"""Reproduce the stage 3 estimator, check its frozen predictions and score DR25."""

import hashlib
import json
from datetime import UTC, datetime

import numpy as np

from .batch import ROOT
from .stage3_data import OUT, TCE, query, read
from .vetting import CLASSES, FEATURES, estimator

REPORT = ROOT / "screen.json"


def measurements(row):
    return [float(row[k]) if row[k] else np.nan for k in FEATURES]


def restore(events):
    train = [x for x in events if x["split"] == "train"]
    model = estimator()
    model.fit(
        np.asarray([x["features"] for x in train], float),
        [CLASSES.index(x["label"]) for x in train],
    )
    test = [x for x in events if x["split"] == "test"]
    expected = read(OUT / "vetting-test.json")
    if [(x["star"], x["koi"]) for x in test] != [
        (x["star"], x["koi"]) for x in expected
    ]:
        raise ValueError("Teste mudou")
    scores = model.predict_proba(np.asarray([x["features"] for x in test], float))
    np.testing.assert_allclose(
        scores, [x["scores"] for x in expected], atol=1e-9, rtol=0
    )
    return model


def run():
    ranking = read(ROOT / "expansion.json")
    items = ranking["items"]
    cohort = read(OUT / "events.json")
    if {x["star"] for x in cohort} & {i["kic"] for i in items}:
        raise ValueError("Estrela presente no experimento anterior")
    model = restore(cohort)
    rows = {
        (r["kepid"], int(r["tce_plnt_num"])): r for r in query("Q1_Q17_DR25_TCE", TCE)
    }
    selected = [rows[i["kic"], i["event"]] for i in items]
    if any(
        float(r["tce_period"]) != i["period"]
        for r, i in zip(selected, items, strict=True)
    ):
        raise ValueError("Período divergente")
    matrix = np.array([measurements(x) for x in selected])
    if np.isinf(matrix).any():
        raise ValueError("Medição inválida")
    scores = model.predict_proba(matrix)
    result = []
    for item, values, score in zip(items, matrix, scores, strict=True):
        result.append(
            {
                "kic": item["kic"],
                "event": item["event"],
                "missing": int(np.isnan(values).sum()),
                "scores": score.round(8).tolist(),
            }
        )
    report = {
        "protocol": "11.1",
        "ranking": ranking["at"],
        "at": datetime.now(UTC).isoformat(),
        "source": ranking["sources"]["Q1_Q17_DR25_TCE"],
        "eventsHash": hashlib.sha256((OUT / "events.json").read_bytes()).hexdigest(),
        "classes": CLASSES,
        "features": FEATURES,
        "matrix": read(OUT / "vetting.json")["matrix"],
        "items": result,
    }
    temp = REPORT.with_suffix(".tmp")
    temp.write_text(json.dumps(report, separators=(",", ":"), allow_nan=False))
    temp.replace(REPORT)
    print(len(items), result[:2])


if __name__ == "__main__":
    run()
