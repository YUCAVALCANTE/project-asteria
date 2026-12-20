import functools
import json
import operator

import numpy as np
import pytest

from asteria.lab import evaluate, execute, preview, simulate
from asteria.physics import Orbit
from asteria.search import prepare, search, views


def test_uniform():
    for r, expected in [(2, 337), (1, 84)]:
        assert (1 - Orbit(radius=r).flux([2])[0]) * 1e6 == pytest.approx(
            expected, abs=1
        )
    with pytest.raises(ValueError):
        Orbit(period=1, radius_star=8)


def test_repeat(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    r = simulate()
    first, answer = execute(r)
    assert answer["status"] == "Recuperado"
    assert first == execute(simulate())[0]
    assert len(first["peaks"]) == 5
    assert first["peaks"][0]["period"] == pytest.approx(10, abs=0.01)
    assert answer["observed"] == 8
    public = json.loads(next(tmp_path.rglob("search.json")).read_text())
    assert "orbit" not in public and "radius" not in public["source"]
    assert "orbit" not in preview(r)
    assert np.array_equal(r[1][1], simulate()[1][1])


@pytest.mark.parametrize(
    "params,status",
    [
        ({"radius": 0.5, "noise": 800}, "Sinal perdido"),
        ({"inclination": 75}, "Órbita sem trânsito"),
        ({"period": 30, "epoch": 12}, "Cobertura insuficiente"),
    ],
)
def test_outcomes(params, status):
    orbit, curve, *_ = simulate(**params)
    assert evaluate(orbit, curve, search(*curve))["status"] == status


def test_gaps():
    _, curve, *_ = simulate()
    t, y, _e = prepare(*curve)
    assert len(t) == 4032 and not np.any((t >= 41) & (t < 44))
    assert search(*curve[:3], np.zeros_like(curve[-1])) == []
    g, l = views(t, y, search(*curve)[0])
    assert g.shape == (2, 2001) and l.shape == (2, 201)
    assert np.all(g[0, g[1] == 0] == 0)
    assert set(np.unique(l[1])) == {0, 1}


def test_harmonic():
    o, c, *_ = simulate()
    peak = {"period": 5, "epoch": 2, "events": 8, "snr": 15}
    assert evaluate(o, c, [peak])["status"] == "Harmônico"
    assert (
        evaluate(o, c, [dict(peak, period=10, epoch=2.2)])["status"] == "Sinal perdido"
    )


def test_groups():
    pytest.importorskip("torch")
    from asteria.models import split

    groups = split(list(range(100)) * 3, 42)
    assert [len(i) for i in groups.values()] == [70, 15, 15]
    assert sorted(functools.reduce(operator.iadd, groups.values(), [])) == list(
        range(100)
    )


@pytest.mark.parametrize(
    "kic,n",
    [
        ("10874614", 3456),
        ("5780885", 3637),
        ("11904151", 3396),
        ("8191672", 3734),
        ("6922244", 3390),
        ("11804465", 3665),
    ],
)
def test_observed(kic, n, tmp_path, monkeypatch):
    from asteria.data import observations

    monkeypatch.chdir(tmp_path)
    run = simulate(target=kic, inject=False)
    source = run[2]
    info, t, f, e = observations(kic)
    assert info["kic"] == int(kic) and info["quarter"] == 2
    assert not source["injected"] and source["seed"] is None
    assert len(t) == n
    np.testing.assert_allclose(run[1][0] + source["origin_bkjd"], t)
    np.testing.assert_array_equal(run[1][1], f / np.median(f))
    np.testing.assert_array_equal(run[1][2], e / np.median(f))
    result, truth = execute(run)
    assert truth is None and not list(tmp_path.rglob("truth*"))
    period = float(
        next(
            k["koi_period"]
            for k in info["catalog"]["Q1_Q17_DR25_KOI"]
            if k["kepoi_name"].endswith(".01")
        )
    )
    ratio = 2 if kic == "11904151" else 1
    assert result["peaks"][0]["period"] == pytest.approx(ratio * period, rel=0.01)
