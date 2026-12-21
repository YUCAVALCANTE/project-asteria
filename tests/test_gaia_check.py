import json
from pathlib import Path

import pytest


def test_gaia_evidence():
    data = json.loads(Path("web/public/research/gaia-check.json").read_bytes())
    assert len(data["targets"]) == 5
    assert all(len(s["sha256"]) == 64 for s in data["sources"])
    rows = data["sources"][-1]["rows"]
    for t in data["targets"]:
        assert [n for n in t["neighbors"] if n["arcsec"] <= 1] == [t["match"]]
        assert len(t["orbits"]) == sum(r["source_id"] == t["match"]["id"] for r in rows)
        for o in t["orbits"]:
            assert o["difference"] == pytest.approx(abs(o["days"] / t["period"] - 1))
    assert [(t["kic"], o["type"]) for t in data["targets"] for o in t["orbits"]] == [
        ("7869590", "SB1")
    ]
