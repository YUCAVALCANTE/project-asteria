import numpy as np
import pytest

pytest.importorskip("sklearn")

from asteria.benchmark import split
from asteria.evidence import FEATURES, MODEL, restore, score
from asteria.learning import examples, fit, gain
from asteria.monitor import OUT, read


def peak(rng, planet):
    depth = 0.001 if planet else 0.02
    return {
        "period": 3 + rng.uniform(),
        "epoch": 1.0,
        "duration": 0.1,
        "depth": depth * rng.uniform(0.8, 1.2),
        "snr": 20.0,
        "events": 7,
        "odd_even": 0.0,
        "secondary": 0.0,
        "alarms": 0,
        "passages": [1000.0] * 7,
        "half": [0.0] * 7,
        "shape": [1, 1, 0.8, 0.1],
    }


def star(rng, planet, part="train", group=None):
    legacy = {"BLS": 9, "RF": 0.5, "CNN": 0.5}
    sector = {
        "rank": 1,
        "legacy": legacy,
        "evidence": {"peaks": [peak(rng, planet)]},
    }
    group = group or ("planet" if planet else "false")
    return {"split": part, "signal": {"group": group}, "sectors": [sector]}


def test_training_reads_only_confirmed_training_stars():
    rng = np.random.default_rng(0)
    stars = {str(i): star(rng, i % 2 == 0) for i in range(90)}
    stars["900"] = star(rng, True, "test")
    stars["901"] = star(rng, True, group="open")
    rows = examples(stars, "train")
    assert {r[0] for r in rows} == set(range(90))
    trees, cuts, _ = fit(rows)
    model = {"features": FEATURES, "cuts": cuts, "trees": trees}
    high, low = (score(model, peak(rng, kind)) for kind in (True, False))
    assert high > 0.8
    assert low < 0.2
    with pytest.raises(ValueError):
        fit(rows[:40])


def test_promotion_needs_a_clear_gain():
    y = np.array([True, False] * 30)
    stars = np.repeat(np.arange(30), 2)
    rng = np.random.default_rng(3)
    noise = rng.uniform(size=60)
    assert gain(stars, y, y.astype(float), noise)[0] > 0
    assert gain(stars, y, noise, noise) == [0, 0]


def test_published_model_and_split():
    model = restore()
    assert 0 < model["cuts"]["review"] < model["cuts"]["strong"] < 1
    stars = read(OUT / "benchmark.json")["stars"]
    assert all(s["split"] == split(t) for t, s in stars.items())
    report = read(OUT / "learning.json")
    assert report["current"] == model["version"]
    assert MODEL.stat().st_size < 2_000_000
