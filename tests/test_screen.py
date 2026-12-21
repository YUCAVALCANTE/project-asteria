import hashlib
import json
from pathlib import Path

import numpy as np
import pytest


def test_screen_snapshot():
    base = Path("web/public/research")
    report = json.loads((base / "screen.json").read_bytes())
    ranking = json.loads((base / "expansion.json").read_bytes())
    events = Path("experiments/v2/events.json").read_bytes()
    assert report["eventsHash"] == hashlib.sha256(events).hexdigest()
    assert report["ranking"] == ranking["at"]
    assert report["source"] == ranking["sources"]["Q1_Q17_DR25_TCE"]
    assert report["classes"] == ["planet", "eclipse", "nontransit", "other"]
    assert len(report["features"]) == 18
    assert not (
        {x["star"] for x in json.loads(events)} & {i["kic"] for i in report["items"]}
    )
    for i, j in zip(report["items"], ranking["items"], strict=True):
        assert (i["kic"], i["event"]) == (j["kic"], j["event"])
        assert 0 <= i["missing"] < 18
        assert len(i["scores"]) == 4 and min(i["scores"]) >= 0
        assert abs(sum(i["scores"]) - 1) < 1e-6


def test_inputs_and_replay():
    pytest.importorskip("sklearn")
    from asteria.screen import FEATURES, measurements, restore

    values = dict.fromkeys(FEATURES, "1")
    assert measurements(values) == measurements(
        {**values, "koi_disposition": "FALSE POSITIVE", "label": "planet", "kepid": "1"}
    )
    events = json.loads(Path("experiments/v2/events.json").read_bytes())
    model = restore(events)
    assert np.array_equal(model.classes_, np.arange(4))
