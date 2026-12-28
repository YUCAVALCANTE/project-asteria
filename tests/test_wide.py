import json

import numpy as np
import pytest

from asteria import alerts, dips, evidence, vet, wide
from asteria.physics import Orbit
from asteria.sky import faint

STEP = 200 / 86400


def light(start, *orbits, seed=0, noise=3e-4, days=25):
    t = start + np.arange(0, days, STEP)
    f = 1 + np.random.default_rng(seed).normal(size=len(t)) * noise
    for orbit in orbits:
        f = f * orbit.flux(t, STEP)
    return t, f, np.full(len(t), noise), np.ones(len(t), dtype=bool)


def rows(*curves, radius=1.0):
    flat = np.random.default_rng(9)
    result = []
    for n, curve in enumerate(curves, 1):
        info = {
            "TIMEDEL": STEP,
            "sector": n,
            "tic": 7,
            "url": f"https://example.org/{n}",
            "raw_sha256": f"h{n}",
            "radius": radius,
            "magnitude": 11.0,
            "position": [10.0, 20.0],
        }
        result.append((info, curve, [flat.normal(size=len(curve[0]))] * 3))
    return result


def model(value=0.9):
    return {
        "features": evidence.FEATURES,
        "cuts": {"review": 0.5, "strong": 0.8},
        "trees": [[[-1], [-1], [-2], [0.0], [value]]],
    }


def test_long_period_needs_joined_sectors():
    orbit = Orbit(8, 17.3, 90, 4)
    found = wide.inspect(rows(light(0, orbit), light(27, orbit, seed=1)), model())
    assert abs(found["slow"]["period"] / 17.3 - 1) < 0.01
    assert len(found["slow"]["times"]) == 3 and not found["verdict"]
    assert wide.grade(found, 1.0) == "slow"
    # The same dip on a giant star needs an object larger than a planet.
    assert wide.grade(found, 60.0) is None


def test_lonely_transit_and_noise():
    # The second passage falls after the end of the sector.
    curve = light(0, Orbit(9, 30, 90, 12))
    event = wide.inspect(rows(curve), model())["lone"][0]
    assert abs(event["time"] - 12) < 0.05
    quiet = wide.inspect(rows(light(0), light(27, seed=2)), model())
    assert not quiet["lone"] and not quiet["slow"]
    # Upside down, a planet becomes a bump and must disappear.
    mirror = wide.inspect(rows(wide.flip(curve)), model())
    assert wide.grade(mirror, 1.0) is None


def test_camera_defect_is_rejected():
    t, f, *_ = light(0, Orbit(9, 30, 90, 12))
    calm = np.random.default_rng(1).normal(size=len(t))
    assert dips.isolated(dips.lonely((t, f), [calm]))
    jump = np.where(abs(t - 12) < 0.1, 30, calm)
    assert not dips.isolated(dips.lonely((t, f), [jump]))


def test_flare_is_not_a_transit():
    """Three bad points beside a flare gave a deep average on a real star."""
    t, f, *_ = light(0)
    burst = np.where((t > 12) & (t < 12.02), 0.9, f)
    burst = np.where((t >= 12.02) & (t < 12.03), 1.2, burst)
    events = dips.lonely((t, burst))
    assert events and not dips.isolated(events)


def test_fast_star_keeps_its_gaia_source():
    """The proper motion of a near star exceeds the one arcsecond cone."""
    row = {"ra": "94.12971605941772", "dec": "-13.323966636128514"}
    row |= {"pmra": "33.04951826913185", "pmdec": "-85.89147857179073"}
    ra, dec = wide.original(row)
    assert np.hypot((ra - 94.129565) * np.cos(np.radians(dec)), dec + 13.323585) < 3e-5


def test_queue_and_fixed_draw(monkeypatch):
    available = {"short": [90, 107, 109], "faint": [78, 79]}
    done = {}
    seen = []
    for _ in range(5):
        source, sector, _ = wide.queue(available, done)
        seen.append((source, sector))
        done[f"{source}-{sector}"] = done.get(f"{source}-{sector}", 0) + 1
    assert seen == [
        ("short", 109),
        ("short", 107),
        ("faint", 79),
        ("faint", 78),
        ("short", 109),
    ]
    stars = {t: {1: "", 2: ""} for t in range(10)} | {99: {1: ""}}
    first, able = wide.pick(stars, 2, 0, {4}, 3)
    second, _ = wide.pick(stars, 2, 3, {4}, 3)
    assert wide.pick(stars, 1, 0, {4}, 3) == ([], 0)
    assert able == 9 and len(first) == len(second) == 3
    assert not {4, 99} & {*first, *second} and not set(first) & set(second)
    assert 52 in wide.nearest({1: "", 50: "", 52: "", 90: ""}, 52)
    assert faint(21028102, 79).endswith(
        "s0079/target/0000/0000/2102/8102/"
        "hlsp_tess-spoc_tess_phot_0000000021028102-s0079_tess_v1_lc.fits"
    )


def run(folder, path):
    job = {"source": "faint", "sector": 2, "offset": 0}
    batch, sent = wide.work(job, folder, ([], set()), seen=[8])
    wide.record([batch], path)
    return batch, sent


CHANCE = {"fpp": 0.004, "nfpp": 0.0002}


@pytest.fixture
def offline(monkeypatch):
    planet = Orbit(9, 4.2, 90, 2)
    stars = {
        7: rows(light(0, planet), light(27, planet, seed=1)),
        8: rows(light(0, seed=3), light(27, seed=4)),
    }

    class Pool:
        def __init__(self, *_, initializer=None):
            if initializer:
                initializer()

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return None

        def map(self, call, jobs, chunksize=1):
            return map(call, jobs)

    monkeypatch.setattr(wide, "ProcessPoolExecutor", Pool)
    monkeypatch.setattr(wide, "restore", lambda: {**model(), "version": "test"})
    monkeypatch.setattr(wide.sky, "sectors", lambda _: [1, 2, 107])
    monkeypatch.setattr(wide, "survey", lambda *_: {t: {1: "a", 2: "b"} for t in stars})
    monkeypatch.setattr(wide, "load", lambda _, tic, __: stars[tic])
    monkeypatch.setattr(wide, "picture", lambda *_: "UE5H")
    monkeypatch.setattr(wide, "flagged", lambda *_: False)
    # A real clock can show the digits that the privacy test looks for.
    monkeypatch.setattr(wide, "now", lambda: "2026-01-01T00:00:00+00:00")
    alone = {"close": [{"id": "1"}], "orbits": []}
    monkeypatch.setattr(wide, "gaia", lambda *_: alone)
    seen = {"verdict": "star", "offset": 2.0, "error": 1.9, "sectors": 2}
    monkeypatch.setattr(
        vet,
        "attempt",
        lambda _: {"pixels": seen, "images": [], "fit": None, "case": {"tic": 7}},
    )
    monkeypatch.setattr(vet, "odds", lambda c: {t: {**CHANCE} for t in c})
    return monkeypatch


def test_strong_signal_stays_private(offline, tmp_path, capsys):
    path = tmp_path / "public" / "wide.json"
    batch, sent = run(tmp_path, path)
    assert batch["fresh"] == 1 and batch["drawn"] == 2
    assert sent == 1 and batch["counts"]["strong"] == 1
    assert batch["counts"]["stars"] == 2 and not any(batch["mirror"].values())
    message = json.loads((tmp_path / "wide.json").read_text())
    ((key, text),) = message["found"].items()
    assert key == "SINAL FORTE · TIC 7" and "dlatham" in text and "200-second" in text
    assert "Difference-image centroid: 2.0" in text and "FPP = 0.004" in text
    assert batch["pixels"] == {"star": 1, "other": 0, "unsure": 0}
    # Neither the report nor the log may name the star, its place or its period.
    public = path.read_text() + capsys.readouterr().out
    for secret in ("TIC", "4.2", "example.org", "position", '"tic"'):
        assert secret not in public
    mail = []
    offline.setattr(alerts, "send", lambda *a: mail.append(a))
    alerts.main("private", tmp_path)
    assert "SINAL FORTE" in mail[0][1] and mail[0][2][0]["filename"] == "TIC-7.png"
    assert "TIC" not in capsys.readouterr().out


def test_failed_gaia_check_is_not_strong(offline, tmp_path):
    offline.setattr(wide, "gaia", lambda *_: None)
    batch, sent = run(tmp_path, tmp_path / "p" / "w.json")
    # Without an answer from Gaia the signal still waits for a person.
    assert sent == 1
    assert batch["counts"]["strong"] == 0 and batch["counts"]["review"] == 1


def test_failed_pixel_checks_are_not_strong(offline, tmp_path):
    def attempt(name):
        folder = tmp_path / name
        folder.mkdir()
        return run(folder, folder / "p.json")

    offline.setitem(CHANCE, "fpp", 0.9)
    batch, sent = attempt("odds")
    assert batch["counts"]["strong"] == 0 and sent == 0
    # An unreadable image is not proof, so the signal waits for a person.
    offline.setattr(vet, "attempt", lambda _: None)
    batch, sent = attempt("unread")
    assert batch["counts"]["strong"] == 0 and sent == 1
    assert batch["pixels"]["unsure"] == 1
    # A dip on another star leaves the message.
    away = {"verdict": "other", "offset": 30.0, "error": 2.0, "sectors": 2}
    offline.setattr(
        vet,
        "attempt",
        lambda _: {"pixels": away, "images": [], "fit": None, "case": None},
    )
    batch, sent = attempt("away")
    assert batch["counts"]["strong"] == 0 and sent == 0
    assert batch["pixels"]["other"] == 1


def test_each_machine_gets_its_own_sector():
    batches = [
        {"source": "short", "sector": 108, "able": 5000},
        {"source": "faint", "sector": 80, "able": 1500, "drawn": 1500},
    ]
    jobs = wide.plan(
        batches, {"short": [108, 109], "faint": [79, 80]}, parts=4, limit=2000
    )
    places = [(j["source"], j["sector"], j["offset"]) for j in jobs]
    # The new sector goes first, the finished one never comes back.
    assert places == [
        ("short", 109, 0),
        ("faint", 79, 0),
        ("short", 108, 1000),
        ("short", 109, 2000),
    ]


def test_finished_sector_leaves_the_plan(offline, tmp_path):
    job = {"source": "faint", "sector": 2, "offset": 9}
    batch, sent = wide.work(job, tmp_path, ([], set()))
    path = tmp_path / "p" / "w.json"
    wide.record([batch], path)
    old = [{"source": "faint", "sector": 2, "able": 9000, "drawn": 9}]
    assert sent == 0 and json.loads(path.read_text())["totals"]["faint"]["stars"] == 0
    (job,) = wide.plan([*old, batch], {"short": [], "faint": [1, 2]}, parts=1)
    assert job["sector"] == 1


def test_less_studied_stars_go_first():
    stars = {t: {1: "", 2: ""} for t in range(10)}
    chosen, _ = wide.pick(stars, 2, 0, set(), 5, seen={0, 1, 2, 3, 4, 5})
    assert set(chosen[:4]) == {6, 7, 8, 9} and chosen[4] < 6


def test_double_star_shows_in_the_velocity(offline, tmp_path):
    row = {
        "rv_nb_transits": "27",
        "rv_chisq_pvalue": "0.0001",
        "rv_renormalised_gof": "9.1",
    }
    assert wide.unsteady(row) and not wide.unsteady(row | {"rv_nb_transits": "4"})
    assert not wide.unsteady(row | {"rv_chisq_pvalue": ""})
    moving = {"close": ["1"], "orbits": [], "moving": True}
    offline.setattr(wide, "gaia", lambda *_: moving)
    batch, sent = run(tmp_path, tmp_path / "p" / "w.json")
    assert batch["counts"]["strong"] == 0 and sent == 0


def test_gaia_is_asked_again(monkeypatch):
    answers, waits = [None, None, {"close": ["1"]}], []
    monkeypatch.setattr(wide, "lookup", lambda _: answers.pop(0))
    monkeypatch.setattr(wide.time, "sleep", waits.append)
    assert wide.gaia([1, 2]) == {"close": ["1"]} and waits == [30, 120]


def test_size_of_a_star_missing_from_the_catalogue():
    # The Sun as Gaia would see it at 100 parsecs, and a hot star far away.
    sun = {"phot_g_mean_mag": "9.67", "bp_rp": "0.82", "parallax": "10"}
    sun["parallax_error"] = "0.02"
    assert abs(wide.girth(sun) - 1) < 0.06
    hot = {"phot_g_mean_mag": "9", "bp_rp": "0.1", "parallax": "1.2"}
    hot["parallax_error"] = "0.02"
    assert wide.girth(hot) > 3.5
    assert wide.girth(hot | {"parallax_error": "0.3"}) is None
    assert wide.girth(hot | {"bp_rp": ""}) is None
    item = {"level": "lone", "infos": [{"radius": None, "sector": 1}]}
    item["found"] = {"slow": None, "lone": [{"depth": 4500, "sector": 1}]}
    item["found"]["lone"][0] |= {"time": 5, "hours": 2}
    for star, fits in ((sun, True), (hot, False)):
        nearby = {"close": ["1"], "orbits": [], "radius": wide.girth(star)}
        assert (
            dict(wide.gates(item, nearby, None))["Tamanho compatível com um planeta"]
            is fits
        )


def test_monitor_signals_are_reserved():
    proof = {"id": "a", "other": "b"}
    state = {
        "records": [{"row": {"id": "a"}, "peaks": [{"period": 4.0}]}],
        "reports": [{"added": ["b"]}],
    }
    listed = {"1": [{"period": 8.0}]}
    old = {"model": "m"}
    known, private, new = evidence.reserve(
        {"1": proof, "2": proof}, state, listed, old, "m"
    )
    assert set(known) == {"1"} and set(private) == set(new) == {"2"}
    state["reports"][0]["added"] = []
    assert not evidence.reserve({"2": proof}, state, listed, old, "m")[2]
    assert evidence.reserve({"2": proof}, state, listed, old, "n")[2]


def test_camera_jump_is_not_even():
    """A pointing jump that recovers slowly passed as a single dip once."""
    t, f, *_ = light(0)
    ramp = np.where(abs(t - 12) < 0.25, -0.008 + 0.012 * (t - 11.75) / 0.25, 0)
    y = dips.grid(t, f + ramp)[1]
    i = round(12 / dips.STEP)
    assert dips.lopsided(y, i, 6) > dips.LOPSIDED
    planet = dips.grid(*light(0, Orbit(9, 30, 90, 12))[:2])[1]
    assert dips.lopsided(planet, i, 3) < dips.LOPSIDED


def test_hidden_repetition_is_found():
    orbit = Orbit(9, 4.8, 90, 2)
    t, f, *_ = light(0, orbit)
    single = dips.lonely((t, f))[0]
    times = dips.echoes(t, f * 1e4, single["depth"], single["hours"])
    assert len(times) >= 4 and abs(dips.rhythm(times) - 4.8) < 0.02
    assert dips.rhythm([1.0, 9.0]) is None


@pytest.mark.parametrize("ok", [True, False])
def test_failed_single_dip_has_no_text_to_send(ok):
    found = wide.inspect(rows(light(0, Orbit(9, 30, 90, 12))), model())
    infos = [r[0] for r in rows(light(0))]
    item = {"tic": 7, "level": "lone", "magnitude": 11, "found": found, "infos": infos}
    level, text = wide.note(item, "short", [("Pixels examinados", ok)], False)
    assert (level == alerts.RARE) is ok and ("dlatham" in text) is ok
