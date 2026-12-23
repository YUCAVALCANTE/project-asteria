import json
from copy import deepcopy

import numpy as np

from asteria.evidence import (
    FEATURES,
    alternating,
    describe,
    eclipsing,
    features,
    score,
    verdict,
)
from asteria.physics import Orbit
from asteria.search import search


def model(value=0.9):
    return {
        "features": FEATURES,
        "cuts": {"review": 0.5, "strong": 0.8},
        "trees": [[[-1], [-1], [-2], [0.0], [value]]],
    }


def sector(n, start, *orbits, seed=0):
    t = start + np.arange(0, 24, 120 / 86400)
    rng = np.random.default_rng(seed + n)
    f = 1 + rng.normal(size=len(t)) * 3e-4
    for orbit in orbits:
        f = f * orbit.flux(t, 120 / 86400)
    curve = (t, f, np.full(len(t), 3e-4), np.ones(len(t), dtype=bool))
    info = {"TIMEDEL": 120 / 86400, "sector": n, "tic": 1}
    row = {"id": f"TIC1-S{n}", "sha256": f"h{n}", "info": info}
    return describe(row, curve, search(*curve))


def test_planet_repeats_after_years():
    """A gap of years must not discard a planet because of the period error."""
    orbit = Orbit(4, 3.21, 90, 1.0)
    items = [sector(1, 0, orbit), sector(60, 1700, orbit)]
    result = verdict(items, model())
    assert result["strong"] and {result["id"], result["other"]} == {
        "TIC1-S1",
        "TIC1-S60",
    }
    assert json.loads(json.dumps(result)) == result
    assert not verdict(items[:1], model())
    assert not verdict(items, model(0.4))
    assert not verdict(items, model(0.6))["strong"]
    # Another period in the second sector is not a repetition.
    assert not verdict([items[0], sector(2, 40, Orbit(4, 4.4, 90, 41))], model())


def test_noise_is_not_a_planet():
    assert verdict([sector(1, 0), sector(2, 30)], model()) is None


def test_eclipsing_binary_is_rejected():
    main, second = Orbit(9, 3.2, 90, 1.0), Orbit(5, 3.2, 90, 2.6)
    items = [sector(1, 0, main, second), sector(2, 32, main, second)]
    assert eclipsing([i["peaks"][0] for i in items])
    assert verdict(items, model()) is None


def test_alternating_depths_use_their_own_scatter():
    noisy = {"passages": [900, 1500, 700, 1300, 1100, 600, 1250]}
    assert not alternating(noisy)
    assert alternating({"passages": [900, 500, 910, 490, 890, None, 905]})
    assert not alternating({"passages": [900, 500, 910]})


def test_features_are_finite_and_scores_are_plain():
    p = deepcopy(sector(1, 0, Orbit(4, 3.21, 90, 1.0))["peaks"][0])
    assert len(features(p)) == len(FEATURES)
    p.update(odd_even=None, secondary=None, passages=[None], half=[])
    assert np.isfinite(features(p)).all()
    split = model()
    split["trees"] = [[[1, -1, -1], [2, -1, -1], [0, -2, -2], [9, 0, 0], [0, 0.2, 1]]]
    assert score(split, p) == 0.2
