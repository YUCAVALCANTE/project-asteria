import base64
import json
import sys

import numpy as np
import pytest
from astropy.wcs import WCS

from asteria import dossier, odds, pixels, transit, vet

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
    assert "FPP = 0.020" in "\n".join(vet.english(result, chance))
    assert all(ok for _, ok in vet.checks(result, chance))
    assert "não foi possível" in "\n".join(vet.facts(result, None))


def test_missing_curves_do_not_stop_the_run():
    assert vet.attempt(({"level": "review"}, (list,))) is None


def noisy(period, start, epoch, seed):
    t = np.arange(start, start + 26, 120 / 86400)
    truth = (period, 0.08, 0.3, transit.scale(period, 1, 1), 0)
    x = (t - epoch + period / 2) % period - period / 2
    y = transit.curve(x, *truth, transit.darkening(5700), 120 / 86400)
    return t, y + np.random.default_rng(seed).normal(size=len(t)) * 1.5e-3


def test_distant_sectors_refine_the_period():
    period, epoch, parts = 4.2071, 2.3, {}
    for sector, start in ((1, 0), (3, 54), (40, 1070)):
        t, y = noisy(period, start, epoch, sector)
        first = epoch + np.ceil((start - epoch) / period) * period
        # Each sector alone gives a period with a much larger error.
        guess = {"period": period * 1.0003, "epoch": first + 0.003, "duration": 0.13}
        parts[sector] = (t, y, guess, 120 / 86400)
    model = [0.08, 0.3, transit.scale(period, 1, 1), 0]
    found = transit.ephemeris(parts, model, 5700)
    assert found["sectors"] == [1, 3, 40]
    assert abs(found["period"] - period) < 4 * found["periodError"] < 1e-4
    turns = (found["epoch"] - epoch) / period
    assert abs(turns - round(turns)) * period < 5 * found["epochError"]


def test_wave_of_spots_is_told_apart_from_a_planet():
    t = np.arange(0, 26, STEP)
    turn = (t - 2 + 1.5) % 3 - 1.5
    dip = np.where(abs(turn) < 0.06, 0.001, 0)
    spots = 0.002 * np.cos(2 * np.pi * turn / 3)
    noise = np.random.default_rng(4).normal(size=len(t)) * 3e-4
    signal = {"period": 3, "epoch": 2, "duration": 0.12, "depth": 0.001}

    def ratio(light, **changes):
        rows = [({"sector": 5}, (t, light + noise), None)]
        return vet.wave(rows, {5: signal | changes})

    assert ratio(1 - dip) < 0.1
    # Spots with another period do not hide the planet.
    assert ratio(1 - dip + 0.002 * np.sin(2 * np.pi * t / 4.7)) < 0.6
    assert ratio(1 - spots) > 3
    twice = 0.001 * np.cos(4 * np.pi * turn / 3)
    assert ratio(1 - twice) > 1.5
    # Five turns of the star, or two waves that meet again, taken as one period.
    assert ratio(1 - 0.001 * np.cos(10 * np.pi * turn / 3)) > 1.5
    pair = np.cos(12 * np.pi * turn / 3) + np.cos(14 * np.pi * turn / 3)
    assert ratio(1 - 0.0005 * pair) > 1.2
    assert ratio(1 - spots, period=20) is None
    assert vet.wave([], {}) is None


def test_every_check_has_an_english_name():
    names = [
        n
        for n, _ in vet.checks({"pixels": {"verdict": "star"}}, {"fpp": 0.1, "nfpp": 0})
    ]
    names += ["Tamanho compatível com um planeta", "Pixels examinados"]
    names += ["Queda em pelo menos 80% das passagens medidas (17 de 17)"]
    names += ["Sem queda relevante a meia órbita, que sugeriria estrela dupla"]
    names += [
        "Profundidade de até 2,5%",
        "Nota da IA na faixa dos planetas confirmados",
    ]
    names += ["Duração menor que o limite de 6 horas da busca"]
    names += ["Estrela fora das listas de candidatos TOI e CTOI"]
    names += ["Uma única fonte Gaia no lugar, sem órbita dupla registrada"]
    names += ["Velocidade estável no Gaia, sem sinal de estrela dupla"]
    names += ["Queda abaixo do brilho normal da estrela"]
    names += ["Mesmo brilho antes e depois da passagem"]
    names += ["Sinal forte mesmo sem rampas de luz"]
    names += ["Queda maior que a onda de manchas da estrela"]
    names += ["Queda presente nas duas metades dos dados"]
    assert all(dossier.translate(n) != n for n in names)


@pytest.mark.parametrize("level", ["strong", "slow", "lone"])
def test_dossier_for_every_kind_of_signal(monkeypatch, level):
    pytest.importorskip("matplotlib")
    from test_wide import light, model, rows

    from asteria import wide
    from asteria.physics import Orbit

    orbit = Orbit(9, {"strong": 4.2, "slow": 17.3, "lone": 30}[level], 90, 4)
    curves = rows(light(0, orbit), light(27, orbit, seed=1))
    for info, *_ in curves:
        info |= {"teff": 5700.0, "logg": 4.44}
    item = {"tic": 7, "level": level, "found": wide.inspect(curves, model())}
    item["infos"] = [r[0] for r in curves]
    monkeypatch.setattr(pixels, "cube", lambda _: camera(0))
    result = vet.examine(item, curves)
    checks = wide.gates(item, {"close": ["1"], "orbits": []}, result)
    file, found = dossier.attach(item, curves, result, {"fpp": 0.1, "nfpp": 0}, checks)
    assert file["filename"] == "TIC-7-dossier.pdf"
    assert base64.b64decode(file["content"]).startswith(b"%PDF")
    if level == "lone":
        assert found is None
    else:
        assert abs(found["period"] - orbit.period) < 0.01
