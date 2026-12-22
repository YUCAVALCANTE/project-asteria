import pytest

from asteria import monitor as m


def test_plan_and_parser():
    assert m.plan([95, 107, 108, 109], []) == [95, 107, 108, 109]
    assert m.plan([95, 107, 108, 109], [95, 107, 108, 109]) == []
    assert m.plan(list(range(90, 115)), [95, 107, 108, 109]) == [
        110,
        111,
        112,
        113,
        114,
    ]
    listing = [f"tess123-s0109-{i:016}-0311-s_lc.fits" for i in range(1, 10)]
    p = m.products(" ".join(listing), 109, {1})
    assert len(p) == 4 and 1 in p
    assert p == m.products(" ".join(reversed(listing)), 109, {1})
    with pytest.raises(ValueError):
        m.products(" ".join(listing), 108, {1})


def test_history_and_model():
    index = m.read(m.OUT / "index.json")
    base = m.read(m.ROOT / "scores.json")
    entries = index["records"]
    assert len(entries) == len({e["row"]["id"] for e in entries}) > 0
    assert {e["row"]["id"] for e in entries} == {
        i for r in index["reports"] for i in r["added"]
    }
    for item in entries:
        row = item["row"]
        info = row["info"]
        assert (
            info["sector"] > 1
            and info["BJDREFI"] == 2457000
            and info["TIMESYS"] == "TDB"
        )
        assert len(m.load_curve(row["id"], row["sha256"], m.OUT)[0]) == info["usable"]
        assert item["comparison"]["category"] == m.classify(
            item["peaks"][0], item["score"], base["thresholds"]
        )
    pytest.importorskip("torch")
    models = m.frozen()
    for row in [m.read(m.ROOT / "tess.json")[0], m.read(m.ROOT / "kepler.json")[0]]:
        target = row["id"]
        curve = m.load_curve(target, row["sha256"])
        peak = m.read(m.ROOT / "detections.json")[target]["peaks"][0]
        old = next(i for i in base["items"] if i["id"] == target)
        assert m.predict(models, curve, peak) == pytest.approx(old["score"], abs=1e-6)


def test_replay_and_offline(monkeypatch, tmp_path):
    import shutil

    out = tmp_path / "watch"
    shutil.copytree(m.OUT, out)
    monkeypatch.setattr(m, "OUT", out)
    monkeypatch.setattr(m, "publish", lambda _s: None)
    snapshot = m.read(out / "index.json")
    monkeypatch.setattr(m, "available", lambda: sorted(snapshot["done"]))
    monkeypatch.setattr(m, "get", lambda *_: pytest.fail("repeated download"))
    assert m.run()["added"] == []

    def offline():
        raise OSError("offline")

    monkeypatch.setattr(m, "available", offline)
    assert m.run()["failures"]
    result = m.read(out / "index.json")
    assert len(result["reports"]) == len(snapshot["reports"]) + 2
    assert result["records"] == snapshot["records"]


def test_bulk_fallback(monkeypatch):
    from types import SimpleNamespace

    def request(url):
        if url == m.INDEX:
            raise OSError("offline")
        assert url == m.BULK
        return SimpleNamespace(
            text="".join(
                f'<a href="/missions/tess/download_scripts/sector/tesscurl_sector_{i}_lc.sh">'
                for i in (107, 108, 109, 1751)
            )
        )

    monkeypatch.setattr(m, "get", request)
    assert m.available() == [107, 108, 109]


def test_extended_cohort_is_nested():
    listing = [f"tess123-s0109-{i:016}-0311-s_lc.fits" for i in range(1, 30)]
    old = m.products(" ".join(listing), 109, {1})
    new = m.products(" ".join(reversed(listing)), 109, {1}, m.SAMPLE_LIMIT)
    assert old.items() <= new.items()
    assert len(new) == 25 and 1 in new
    assert set(m.products(" ".join(listing), 109, {1}, 0)) == {1}


def test_coverage_accounting():
    index = m.read(m.OUT / "index.json")
    rows = [i["row"] for i in index["records"]]
    pairs = {(r["info"]["sector"], r["info"]["tic"]) for r in rows}
    rejected = {(r["sector"], r["tic"]) for r in index["excluded"]}
    assert len(pairs) == len(rows) and not pairs & rejected
    assert all(r["split"] == "external" for r in rows)
    assert set(index["coverage"]) == set(map(str, index["done"]))
    refs = {r["info"]["tic"] for r in m.read(m.ROOT / "tess.json") if "info" in r}
    for n, entry in index["coverage"].items():
        assert len(entry["sha256"]) == 64
        assert len(set(entry["sample"])) == m.SAMPLE_LIMIT
        assert not set(entry["sample"]) & refs
        assert set(entry["sample"]) <= set(entry["selected"])
        assert set(entry["selected"]) == {
            tic for sector, tic in pairs | rejected if sector == int(n)
        }


def test_growth_backfill_is_incremental():
    state = {
        "done": [95, 107, 108, 109],
        "coverage": {"95": {"limit": 12}, "107": {"limit": 24}},
    }
    assert m.growth_plan(state) == [95, 101, 108, 109]
    state["done"].append(101)
    state["coverage"] = {str(n): {"limit": 24} for n in state["done"]}
    assert not m.growth_plan(state)


def test_growth_baseline_and_nested_sample():
    index = m.read(m.OUT / "index.json")
    growth = index["growth"]
    assert growth["current"] == m.totals(index["records"])
    previous = {
        uid
        for report in index["reports"]
        if report["at"] < growth["started"]
        for uid in report["added"]
    }
    original = [i for i in index["records"] if i["row"]["id"] in previous]
    assert len(previous) == len(original)
    assert m.totals(original) == growth["baseline"]
    assert growth["current"]["stars"] > growth["baseline"]["stars"]
    assert 101 in growth["current"]["sectors"]
    for n, old in growth["before"].items():
        new = index["coverage"][n]
        for key in ("sample", "selected"):
            assert set(old[key]) <= set(new[key])
    for entry in index["coverage"].values():
        assert entry["limit"] == m.SAMPLE_LIMIT


def test_short_segment_correction_preserves_samples_and_gaps():
    import numpy as np

    from asteria.search import prepare

    times = np.array([0.0, 0.001, 1.0, 1.001, 1.002])
    flux = np.array([-1.0, 3.0, 5.0, 5.0, 5.0])
    t, y, e = prepare(times, flux, np.ones(5), np.ones(5, dtype=bool))
    np.testing.assert_array_equal(t, times)
    np.testing.assert_allclose(y, [-1.0, 3.0, 1.0, 1.0, 1.0])
    np.testing.assert_allclose(e, [1.0, 1.0, 0.2, 0.2, 0.2])
    with pytest.raises(ValueError, match="Fluxo inválido"):
        prepare(times, flux - 1, np.ones(5), np.ones(5, dtype=bool))
