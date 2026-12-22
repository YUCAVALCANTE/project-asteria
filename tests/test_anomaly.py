import hashlib
import json
from pathlib import Path

import numpy as np
import pytest

ROOT = Path("web/public/research/watch")


def snapshot():
    return json.loads((ROOT / "anomaly.json").read_bytes())


def test_windows_preserve_gaps():
    pytest.importorskip("torch")
    from asteria.anomaly import windows

    times = np.arange(62) * 2 / 1440
    times[31:] += 1
    f = np.ones(62)
    assert windows(times, f, f)["start"].tolist() == [0, 31]
    f[40] = 0
    assert windows(times, f, np.ones(62))["start"].tolist() == [0]
    assert windows(times[:30], f[:30], f[:30]) is None


def test_observations_and_star_groups():
    data = snapshot()
    current = json.loads((ROOT / "pipeline.json").read_bytes())
    indexed = {r["id"]: r for r in current["records"]}
    assert data["at"] == current["at"]
    all_rows = data["items"] + data["skipped"]
    assert len(all_rows) == len(indexed) == len({r["id"] for r in all_rows})
    assert set(indexed) == {r["id"] for r in all_rows}
    stars = {}
    scores = []
    for r in data["items"]:
        assert r["sha256"] == indexed[r["id"]]["sha256"]
        assert stars.setdefault(r["tic"], r["fold"]) == r["fold"]
        fold = data["folds"][r["fold"]]
        assert len({*fold["train"], fold["calibration"], fold["test"]}) == 5
        assert fold["test"] == r["fold"]
        assert 1 <= len(r["events"]) <= 3
        scores.append(r["events"][0]["score"])
        path = ROOT / "curves" / (r["id"] + ".npz")
        assert hashlib.sha256(path.read_bytes()).hexdigest() == r["sha256"]
        seen = set()
        with np.load(path) as curve:
            t, f = curve["time"], curve["flux"].astype(float)
            f /= np.median(f)
            for event in r["events"]:
                i = event["index"]
                assert not seen.intersection(range(i, i + 31))
                seen.update(range(i, i + 31))
                np.testing.assert_equal(event["time"], t[i : i + 31])
                assert np.max(np.diff(event["time"]) * 1440) <= 3
                window = f[i : i + 31]
                np.testing.assert_allclose(
                    event["flux"], (window - np.median(window)) * 1e6, atol=0.000051
                )
                y = np.clip(np.array(event["flux"]) / r["noise"], -12, 12)
                yhat = np.array(event["prediction"]) / r["noise"]
                assert event["score"] == pytest.approx(
                    float(np.sqrt(np.mean((y - yhat) ** 2))) / fold["p99"], abs=1e-5
                )
    assert scores == sorted(scores, reverse=True)


def test_stable_training_and_no_label_inputs():
    torch = pytest.importorskip("torch")
    from asteria import anomaly as a

    torch.set_num_threads(2)
    rows = snapshot()["items"]
    fold = snapshot()["folds"][0]
    groups = {k: [] for k in range(5)}
    for r in rows:
        t, f, e, _ = a.load_curve(r["id"], r["sha256"], ROOT)
        groups[a.group(r["tic"])].append(({"tic": r["tic"]}, a.windows(t, f, e)))
    net = a.fit(a.sample(groups, fold["train"]), 0)
    residuals, _ = a.errors(net, a.sample(groups, [fold["calibration"]]))
    assert np.quantile(residuals, 0.99) == pytest.approx(fold["p99"], rel=0.02)
    test = groups[0][0][1]["x"]
    errors, estimate = a.errors(net, torch.from_numpy(test))
    assert np.isfinite(estimate).all() and np.isfinite(errors).all()
