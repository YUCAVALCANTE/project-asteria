import json

import numpy as np
import pytest
from test_wide import light

from asteria import gain, stack, vet, wide
from asteria.physics import Orbit

PLANET = Orbit(2.6, 9.37, 90, 4)
YEARS = (0, 27, 365, 392, 740, 767)


def sectors(*orbits, noise=1.2e-3, starts=YEARS):
    found = []
    for n, start in enumerate(starts, 1):
        info = {
            "tic": 7,
            "sector": n,
            "TIMEDEL": 200 / 86400,
            "url": f"https://example.org/{n}",
            "raw_sha256": f"h{n}",
            "radius": 1.0,
            "teff": 5700.0,
            "logg": 4.44,
            "magnitude": 11.0,
            "position": [10.0, 20.0],
        }
        curve = light(start, *orbits, seed=n, noise=noise)
        found.append((info, curve, [np.zeros(len(curve[0]))] * 3))
    return found


def near(period, spread=0.002):
    """Plain Python folds slowly, so the tests search close to the answer."""
    return period * (1 - spread), period * (1 + spread)


@pytest.fixture
def narrow(monkeypatch):
    low, high = near(PLANET.period, 0.03)
    monkeypatch.setattr(stack, "SHORTEST", low)
    monkeypatch.setattr(stack, "LONGEST", high)
    monkeypatch.setattr(stack, "HOURS", (4,))


def test_small_planet_appears_only_in_the_sum(narrow):
    rows = sectors(PLANET)
    parts = stack.clean(stack.binned(rows))
    row = stack.seek(parts)
    assert abs(row["period"] - PLANET.period) < 0.002
    # No passage is significant alone, and the two halves of the data agree.
    assert max(row["ratios"]) < 7 and min(row["halves"]) >= 5
    found = stack.signal(parts, row)
    assert abs(found["period"] - PLANET.period) < 5 * found["periodError"] < 0.01
    turns = (found["epoch"] - PLANET.epoch) / PLANET.period
    assert abs(turns - round(turns)) * PLANET.period < 5 * found["epochError"]
    json.dumps(found, allow_nan=False)


def test_noise_and_inverted_planet_are_refused(narrow):
    assert stack.seek(stack.clean(stack.binned(sectors()))) is None
    parts = stack.clean(stack.binned(sectors(PLANET)), flip=True)
    assert stack.seek(parts) is None


def test_double_star_and_wave_are_refused():
    base = {
        "power": 20.0,
        "excess": 20.0,
        "without": 19.0,
        "share": 1.0,
        "depth": 0.001,
        "middle": 0.001,
        "rival": 3.0,
        "bump": 3.0,
        "second": 0.0,
        "pair": 1.0,
        "gap": 0.0,
        "halves": [14.0, 14.0],
    }
    assert stack.accept(base)
    for change in (
        {"power": 7.0},
        {"without": 10.0},
        {"bump": 12.0},
        {"second": 6.0},
        {"pair": 6.0, "gap": 0.0005},
        {"depth": 0.03, "middle": 0.03},
        {"halves": [20.0, 1.0]},
    ):
        assert not stack.accept(base | change)


def test_dip_must_fall_below_the_normal_light():
    found = {"period": PLANET.period, "epoch": 4, "hours": 4, "depth": 560}
    fall, step = stack.level(sectors(PLANET), found)
    assert fall > 0.7 and step < 0.3
    rows = sectors()
    for _, (t, flux, *_), _ in rows:
        x = abs((t - 4 + PLANET.period / 2) % PLANET.period - PLANET.period / 2) * 24
        flux[(x > 2) & (x < 6)] += 560e-6
    assert stack.level(rows, found)[0] < 0.3
    rows = sectors(PLANET)
    for _, (t, flux, *_), _ in rows:
        x = ((t - 4 + PLANET.period / 2) % PLANET.period - PLANET.period / 2) * 24
        flux[(x > 2) & (x < 12)] += 560e-6
    assert stack.level(rows, found)[1] > 0.5
    assert stack.level([], found) is None


def test_sum_cannot_rest_on_a_ramp_of_light():
    found = {"period": PLANET.period, "epoch": 4, "hours": 4, "depth": 560}
    rows = sectors(PLANET)
    clear = stack.steady(rows, found)
    assert clear > stack.POWER
    # A ramp after a single passage takes only that passage out of the sum.
    t, flux, *_ = rows[0][1]
    flux[(t > 4 + 2 / 24) & (t < 4 + 12 / 24)] += 1500e-6
    assert 0 < stack.steady(rows, found) < clear
    for _, (t, flux, *_), _ in rows:
        x = ((t - 4 + PLANET.period / 2) % PLANET.period - PLANET.period / 2) * 24
        flux[(x > 2) & (x < 12)] += 1500e-6
    assert stack.steady(rows, found) < stack.POWER
    assert stack.steady([], found) is None


def test_spread_covers_the_whole_mission():
    chosen = stack.spread({n: str(n) for n in range(60)})
    assert len(chosen) == stack.MOST and chosen[0][0] == 0 and chosen[-1][0] == 59


@pytest.fixture
def item(narrow, monkeypatch):
    rows = sectors(PLANET)
    monkeypatch.setattr(wide, "load", lambda *_: rows)
    result = stack.examine((7, [], None, True))
    assert result["level"] == "stack" and not result["mirror"]
    assert set(result["closest"]) <= set(range(1, 7))
    return result, rows


def test_message_is_strong_only_when_all_checks_pass(item, monkeypatch):
    pytest.importorskip("matplotlib")
    found, rows = item
    looked = []
    monkeypatch.setattr(vet, "look", lambda info, _: looked.append(info["sector"]))
    found["closest"] = [2, 5]
    result = vet.examine(found, rows)
    assert looked == [2, 5]
    result["pixels"]["verdict"] = "star"
    chance = {"fpp": 0.01, "nfpp": 0.0}
    tested = vet.summary(result, chance, 7)
    checks = wide.gates(found, {"close": ["1"], "orbits": []}, result, curves=rows)
    checks += tested["checks"]
    tested["dossier"], tested["ephemeris"] = wide.dossier.attach(
        found, rows, result, chance, checks
    )
    assert tested["dossier"] and tested["ephemeris"]["sectors"] == [1, 2, 3, 4, 5, 6]
    level, text = wide.note(found, "short", checks, False, tested)
    assert level == wide.STRONG and "Asteria is an independent" in text
    assert "6 setores" in text and "https://example.org/2" in text
    assert "https://example.org/1" not in text
    level, text = wide.note(
        found, "short", [*checks, ("Nos pixels", False)], False, tested
    )
    assert level == wide.REVIEW and "Dear" not in text
    assert wide.picture(found, rows)


def test_run_publishes_only_counts(item, monkeypatch, tmp_path):
    found, _ = item
    stars = {t: {n: str(n) for n in range(8)} for t in (7, 8, 9, 10)}
    monkeypatch.setattr(stack, "survey", lambda: stars)

    class Pool:
        def __init__(self, *_, **__): ...
        def __enter__(self):
            return self

        def __exit__(self, *_): ...
        def map(self, _, jobs, **__):
            for tic, _, period, mirrored in jobs:
                if period:
                    yield {"tic": tic, "curves": 8, "hit": True}
                else:
                    yield found | {"tic": tic, "mirrored": mirrored}

    monkeypatch.setattr(stack, "ProcessPoolExecutor", Pool)
    places = {"star": 1, "other": 0, "unsure": 1}
    monkeypatch.setattr(wide, "deliver", lambda *_: (1, 1, places))
    official = [{"tic": 10, "period": 9.4, "disposition": "CP"}]
    path = tmp_path / "stack.json"
    names = (official, {10})
    for _ in range(3):
        state = stack.current(path)
        parts = [stack.work(state, p, tmp_path, names, 1) for p in (1, 0)]
        batch, sent = parts[1]
        stack.record([b for b, _ in parts if b], path)
    text = path.read_text()
    state = json.loads(text)
    # Two machines share three stars, then the draw starts again.
    assert [b["pass"] for b in state["batches"]] == [1, 1, 1, 2, 2] and sent == 1
    assert batch["controls"] == [1, 1] and batch["strong"] == 1
    assert "example.org" not in text and "9.37" not in text


def test_simulated_planets_stay_in_the_table():
    rng = np.random.default_rng(1)
    for _ in range(50):
        orbit = gain.draw(rng, 100)
        assert gain.SIZES[0] <= orbit.radius <= gain.SIZES[-1]
        assert gain.PERIODS[0] <= orbit.period <= gain.PERIODS[-1]
        assert orbit.b < 1
