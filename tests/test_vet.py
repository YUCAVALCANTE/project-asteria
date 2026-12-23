import json
import sys

import numpy as np
import pytest
from astropy.wcs import WCS

from asteria import odds, pixels, transit, vet

STEP = 200 / 86400
PIXEL = pixels.ARCSEC / 3600


def camera(dimmed, noise=0.4):
    """Two stars two pixels apart. Only one of them loses light."""
    t = np.arange(0, 25, STEP)
    plane = WCS(naxis=2)
    plane.wcs.crpix, plane.wcs.crval = [6, 6], [10.0, 20.0]
    plane.wcs.cdelt = [-PIXEL, PIXEL]
    plane.wcs.ctype = ["RA---TAN", "DEC--TAN"]
    phase = (t - 2 + 2.1) % 4.2 - 2.1
    dip = np.where(abs(phase) < 0.06, 0.03, 0)
    stars = [pixels.spot((11, 11), 5, 5, 0.9) * 900]
    stars += [pixels.spot((11, 11), 7, 5, 0.9) * 600]
    light = [np.ones(len(t)), np.ones(len(t))]
    light[dimmed] = 1 - dip
    flux = sum(a[:, None, None] * s for a, s in zip(light, stars, strict=True))
    flux = flux + np.random.default_rng(2).normal(size=flux.shape) * noise
    return {
        "time": t,
        "flux": flux.astype("f4"),
        "shape": (11, 11),
        "map": plane,
        "aperture": pixels.spot((11, 11), 5, 5, 0.9) > 0.3,
        "corner": [100.0, 200.0],
        "position": [10.0, 20.0],
        "motion": [0, 0],
        "step": STEP,
    }


SIGNAL = {"period": 4.2, "epoch": 2.0, "duration": 0.12, "depth": 0.03}


@pytest.mark.parametrize("dimmed,verdict", [(0, "star"), (1, "other")])
def test_pixels_find_the_star_that_lost_light(monkeypatch, dimmed, verdict):
    monkeypatch.setattr(pixels, "cube", lambda _: camera(dimmed))
    seen = vet.look({"url": "x", "sector": 1}, SIGNAL)
    result = pixels.judge([seen], 11)
    assert result["verdict"] == verdict
    assert abs(result["offset"] - 2 * pixels.ARCSEC * dimmed) < 3
    # A saturated star has no reliable center.
    assert pixels.judge([seen], 5)["verdict"] == "unsure"
    # The map sent to the odds tool points to the same pixel.
    chart = json.loads(json.dumps(seen["chart"]))
    assert np.allclose(chart["corner"], [100, 200])
    assert len(seen["used"]) == camera(0)["aperture"].sum()


def test_noise_has_no_place(monkeypatch):
    data = camera(0)
    data["flux"] = np.random.default_rng(3).normal(100, 1, data["flux"].shape)
    monkeypatch.setattr(pixels, "cube", lambda _: data)
    seen = vet.look({"url": "x", "sector": 1}, SIGNAL)
    assert pixels.judge([seen], 11)["verdict"] == "unsure"


def test_hidden_light():
    assert np.allclose(transit.hidden([0, 0.5], 0.1, (0, 0)), 0.01, rtol=0.01)
    assert transit.hidden([1.2], 0.1, (0.3, 0.2))[0] == 0
    # A star is brighter in the middle, so a central planet hides more light.
    middle, edge = transit.hidden([0, 0.85], 0.1, (0.3, 0.25))
    assert middle > 0.01 > edge


def test_fit_recovers_the_size():
    t = np.arange(0, 27, 120 / 86400)
    truth = (4.2, 0.08, 0.4, transit.scale(4.2, 1, 1), 0)
    phase = (t - 2 + 2.1) % 4.2 - 2.1
    y = transit.curve(phase, *truth, transit.darkening(5700), 120 / 86400)
    y += np.random.default_rng(1).normal(size=len(t)) * 1e-3
    folded = transit.fold(t, y, 4.2, 2, 0.13)
    result = transit.fit(folded, 4.2, 0.0068, 1, 1, 5700)
    size = 0.08 * transit.EARTH
    assert abs(result["radius"] - size) < 2 * result["plus"] < 0.4 * size
    assert result["grazing"] < 0.1


def test_odds_never_stop_the_search(monkeypatch, tmp_path):
    case = {"tic": 7}
    monkeypatch.delenv("ASTERIA_ODDS", raising=False)
    assert vet.odds({7: case}) == {}
    # This environment does not have the tool, so the answer is a failure.
    monkeypatch.setenv("ASTERIA_ODDS", sys.executable)
    assert vet.odds({7: case, 8: None}) == {}
    monkeypatch.setenv("ASTERIA_ODDS", str(tmp_path / "missing"))
    assert vet.odds({7: case}) == {}


def test_target_is_never_removed():
    assert odds.nearby([1, 2, 3], {3}) == [2]


def test_messages_state_what_was_measured():
    place = {"verdict": "star", "offset": 3.2, "error": 2.0, "sectors": 2}
    fit = {"radius": 9.1, "plus": 0.6, "minus": 0.5, "impact": 0.3, "grazing": 0.8}
    chance = {"fpp": 0.02, "nfpp": 0.0001}
    result = {"pixels": place, "fit": fit, "images": []}
    text = "\n".join(vet.facts(result, chance))
    assert "2,0% no total e menos de 0,1%" in text and "raspa" in text
    assert "FPP = 0.02" in "\n".join(vet.english(result, chance))
    assert all(ok for _, ok in vet.checks(result, chance))
    assert "não foi possível" in "\n".join(vet.facts(result, None))


def test_missing_curves_do_not_stop_the_run():
    assert vet.attempt(({"level": "review"}, (list,))) is None
