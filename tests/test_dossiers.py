import numpy as np
import pytest

from asteria.dossiers import OUT, generate, links, measure, profile
from asteria.monitor import read
from asteria.research import records


def test_coverage_keeps_gaps_and_sign():
    t = np.arange(1000) / 100
    p = {"period": 2, "epoch": 1, "duration": 0.2}
    y = np.ones_like(t)
    for center, drop in [(1, 0.001), (3, 0.004), (5, 0.001), (7, -0.001), (9, 0.002)]:
        y[np.abs(t - center) < 0.1] -= drop
    keep = np.abs(t - 5) > 0.5
    series = t[keep], y[keep], 0.01
    m = measure(series, p)
    assert m["total"] == 5 and m["usable"] == 4 and m["positive"] == 3
    assert m["events"][2]["depth"] is None
    assert m["events"][3]["depth"] == -1000
    assert m["median"] == 1500 and m["withoutLargest"] == 1000
    assert len(profile(series, p)) == 32
    gap = measure((t[keep], y[keep], 0.01), {**p, "period": 20, "epoch": 5})
    assert gap["median"] is None and gap["usable"] == 0


def test_harmonics_exclude_remote_and_sixth():
    assert [
        m["factor"]
        for m in links(3, [{"period": p} for p in (9, 6, 1.5, 3.01, 3.1, 3)])
    ] == [3, 2, 0.5, 1]


def test_local_dossiers():
    state = read(OUT / "index.json")
    rows = {r["id"]: r for r in records() + [i["row"] for i in state["records"]]}
    reports = read(OUT / "dossiers.json")["items"]
    assert rows.keys() == reports.keys()
    for key, d in reports.items():
        assert d["sha256"] == rows[key]["sha256"]
        assert len(d["profile"]) == 32
        assert (
            d["primary"]["total"] >= d["primary"]["usable"] >= d["primary"]["positive"]
        )
        for other in d["others"]:
            assert rows[other["id"]]["info"]["tic"] == rows[key]["info"]["tic"]
            assert other["id"] != key and other["sector"] != rows[key]["info"]["sector"]
            assert other["sha256"] == rows[other["id"]]["sha256"]
    hd = reports["TIC290131778-S95-0292"]
    assert hd["primary"]["median"] == pytest.approx(3652.18, abs=0.1)
    assert [m["factor"] for m in hd["others"][0]["matches"]] == [3, 2, 1]
    assert generate(state) == len(reports)
