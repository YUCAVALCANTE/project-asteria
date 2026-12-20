import json

import numpy as np
import pytest

from asteria.batch import ROOT
from asteria.research import detect, load_curve, matched, records


def read(name):
    return json.loads((ROOT / f"{name}.json").read_text())


def test_locked_split_and_labels():
    plan = read("split")
    assert len(plan) == len({r["id"] for r in plan}) == 280
    groups = {r["id"]: r for r in plan}
    scores = read("scores")
    observed = records()
    assert len(observed) == len({r["id"] for r in observed}) == 240
    assert {i["id"] for i in scores["items"]} == {r["id"] for r in observed}
    for row in read("kepler"):
        assert all(row[k] == v for k, v in groups[row["id"]].items())
    for split, ids in [
        ("train", scores["train_ids"]),
        ("validation", scores["validation"]["ids"]),
        ("test", scores["test"]["ids"]),
    ]:
        assert len(ids) == len(set(ids))
        for k in ids:
            assert groups[k]["split"] == split
            assert groups[k]["group"] in ("planet", "false")
    for name in ("BLS", "RF", "CNN"):
        assert (
            scores["validation"][name]["threshold"] == scores["test"][name]["threshold"]
        )


def test_real_curves_integrity_and_epochs():
    det = read("detections")
    for row in records():
        target = row["id"]
        meta = row["info"]
        t, _, _, _ = load_curve(target, row["sha256"])
        assert det[target]["sha256"] == row["sha256"]
        assert len(t) == meta["usable"]
        assert meta["TIMESYS"] == "TDB" and meta["BJDREFF"] == 0
        assert len(det[target]["peaks"]) == 5
        if row["group"] == "tess":
            assert row["split"] == "external" and target == "TIC" + str(meta["tic"])
            assert meta["BJDREFI"] == 2457000 and np.isclose(
                meta["TIMEDEL"] * 86400, 120
            )
        else:
            assert meta["BJDREFI"] == 2454833 and target == str(meta["kic"])


def test_event_attribution():
    row = {
        "info": {"span": 90},
        "label": {"koi_period": "4", "koi_time0bk": "127", "koi_duration": "3"},
    }
    peak = {"period": 4, "epoch": 171, "events": 20}
    assert matched(row, peak)
    for bad in [{"period": 2}, {"epoch": 171.1}, {"period": 4.02}, {"events": 2}]:
        assert not matched(row, {**peak, **bad})


@pytest.mark.parametrize("target", ["5705819", "TIC289793076"])
def test_blind_replay(target):
    saved = read("detections")[target]
    _, out = detect((target, saved["sha256"]))
    assert out["peaks"][0]["period"] == pytest.approx(
        saved["peaks"][0]["period"], rel=0.001
    )
