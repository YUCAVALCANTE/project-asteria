import json

import numpy as np

from asteria.investigation import OUT, summarize, windows


def test_missing_and_gap():
    t = np.arange(101, dtype=float) / 10
    y = np.ones_like(t)
    y[46:54] = 0.999
    peak = {"period": 12, "epoch": 5, "hours": 24}
    result = windows(t, y, y, 0.1, peak)
    assert result[0]["depth"] == 1000
    keep = t != 5
    assert windows(t[keep], y[keep], y[keep], 0.1, peak)[0]["depth"] is None
    assert summarize([])["depth"] is None


def test_reinspection():
    report = json.loads(OUT.read_bytes())
    assert report["protocol"] == "10.1"
    assert len(report["cases"]) == 5
    hashes = set()
    for case in report["cases"]:
        p = case["peak"]
        qs = case["quarters"]
        assert len(qs) == len({q["info"]["quarter"] for q in qs})
        for q in qs:
            info = q["info"]
            assert info["sha256"] not in hashes
            hashes.add(info["sha256"])
            assert str(info["kic"]) == p["kic"]
            assert info["BJDREFI"] == 2454833 and info["TIMESYS"] == "TDB"
            assert info["url"].startswith(
                "https://archive.stsci.edu/missions/kepler/lightcurves/"
            )
            assert summarize(q["events"]) == q["stats"]
            for e in q["events"]:
                assert abs(e["time"] - p["epoch"] - p["period"] * e["cycle"]) < 1e-6
            if q["match"]:
                match = q["blind"][q["match"] - 1]
                assert q["comparable"] and abs(match["period"] / p["period"] - 1) < 0.01
                assert match["events"] >= 3 and match["snr"] >= 7
        assert case["stats"]["matched"] == sum(q["match"] is not None for q in qs)
        if p["period"] > 30:
            assert not case["stats"]["comparable"]
    assert len(hashes) == 78
