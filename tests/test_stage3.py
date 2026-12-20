import numpy as np
import pytest

from asteria.batch import ROOT
from asteria.stage3_data import OUT, old_ids, read
from asteria.stage3_features import bin_tess, injection


def test_splits_and_holdout():
    plan = read(OUT / "split.json")
    previous = old_ids() | {r["id"] for r in read(ROOT / "tess.json")}
    assert not previous.intersection(r["id"] for r in plan)
    assert len({r["id"] for r in plan}) == len(plan)
    splits = {}
    for r in read(OUT / "search.json"):
        assert splits.setdefault(r["id"], r["split"]) == r["split"]
        if r["split"] in ("test", "external") and r["group"] in ("planet", "false"):
            assert r["id"] not in previous
    for w in read(OUT / "windows.json"):
        assert splits[w["id"]] == w["split"] and len(w["shape"]) == 21
    for r in plan:
        if r["split"] == "external":
            assert float(r["label"]["dec"]) < 0
            assert r["label"]["koi_time0bk"] == pytest.approx(
                float(r["label"]["pl_tranmid"]) - 2457000
            )


def test_catalog_measurements_only():
    names = read(OUT / "vetting-lock.json")["features"]
    assert len(names) == 18
    assert not any(
        k.startswith(("koi", "av_"))
        or k in ("kepid", "tce_plnt_num", "tce_period", "tce_time0bk")
        for k in names
    )
    used = old_ids() | {r["id"] for r in read(OUT / "split.json")}
    splits = {}
    for r in read(OUT / "events.json"):
        assert r["star"] not in used
        assert splits.setdefault(r["star"], r["split"]) == r["split"]
        assert len(r["features"]) == len(names)
    assert len(splits) == 5053
    table = read(OUT / "vetting.json")
    counts = np.zeros((4, 4), int)
    for r in read(OUT / "vetting-test.json"):
        assert splits[r["star"]] == "test"
        counts[table["classes"].index(r["label"]), np.argmax(r["scores"])] += 1
    np.testing.assert_array_equal(counts, table["matrix"])


def test_no_gap_bridging_and_error_propagation():
    t = np.r_[np.arange(15), np.arange(100, 115)] / 720
    _, f, e, _ = bin_tess(
        (t, np.repeat([1.0, 2.0], 15), np.ones(30), np.ones(30, bool))
    )
    np.testing.assert_array_equal(f, [1.0, 2.0])
    np.testing.assert_allclose(e, 1 / np.sqrt(15))


def test_artificial_variants_preserve_time_and_mask():
    curve = (
        np.arange(4000) / 48,
        np.ones(4000),
        np.ones(4000) * 1e-4,
        np.ones(4000, dtype=bool),
    )
    for i, expected in enumerate(["injected", "artifact"]):
        result, kind, _ = injection(curve, 123, i)
        assert kind == expected and result[1].min() < 1
        for j in (0, 2, 3):
            np.testing.assert_array_equal(curve[j], result[j])
        np.testing.assert_array_equal(result[1], injection(curve, 123, i)[0][1])


def test_public_report():
    report = read(ROOT.parent / "stage3.json")
    assert report["catalog"] == read(OUT / "vetting.json")
    assert report["impulse"] == read(OUT / "impulses.json")
    assert report["fit"] == read(OUT / "hybrid-lock.json")
    for key in ("kepler", "tess", "stress"):
        data = report[key]
        assert len(data["cases"]) == data["n"]
        for model, summary in data["models"].items():
            cut = report["fit"]["thresholds"][model]
            assert sum(summary[k] for k in ("tp", "tn", "fp", "fn")) == data["matched"]
            accepted = [r for r in data["cases"] if r["scores"][model] >= cut]
            assert summary["topAccepted"] == sum(
                r["group"] in ("planet", "injected") and r["rank"] == 1
                for r in accepted
            )
            assert summary["topFalse"] == sum(
                r["group"] in ("false", "artifact") for r in accepted
            )


def test_threshold_never_exceeds_budget():
    pytest.importorskip("sklearn")
    from asteria.vetting import cutoff

    y = np.array([False] * 15 + [True] * 10)
    for score in (np.arange(25) / 25, np.ones(25) * 0.5):
        assert np.mean(score[~y] >= cutoff(y, score)) <= 0.10
