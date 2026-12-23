import numpy as np
import pytest

from asteria.lab import evaluate
from asteria.recovery import draw, hosts, inject, tally, wilson
from asteria.search import search


def curve(noise=2e-4, span=24):
    t = np.arange(0, span, 120 / 86400)
    f = 1 + np.random.default_rng(1).normal(size=len(t)) * noise
    return t, f, np.full(len(t), noise), np.ones(len(t), dtype=bool)


def test_hidden_planet_is_found_without_hints():
    orbit = draw(np.random.default_rng(4), (4, 5), (2, 3), 0.0)
    clean = curve()
    dirty = inject(clean, orbit)
    assert dirty[1].min() < clean[1].min()
    assert np.array_equal(dirty[0], clean[0])
    assert evaluate(orbit, dirty, search(*dirty))["status"] == "Recuperado"
    assert evaluate(orbit, clean, search(*clean))["status"] != "Recuperado"


def test_draw_respects_the_cell():
    rng = np.random.default_rng(0)
    for _ in range(50):
        o = draw(rng, (8, 12), (1, 3), 100.0)
        assert 8 <= o.radius <= 12 and 1 <= o.period <= 3
        assert 0 <= o.b < 1 and 100 <= o.epoch <= 100 + o.period
        assert o.duration > 0


def test_hosts_exclude_every_listed_star():
    def item(tic, label=None, sector=1):
        return {"row": {"label": label or {}, "info": {"tic": tic, "sector": sector}}}

    index = {"records": [item(1), item(2), item(3, {"name": "b"}), item(4), item(5)]}
    index["records"].append(item(1, sector=2))
    follow = {
        "cases": [
            {"tic": "1", "products": [{"info": {"tic": 1, "sector": 9}}]},
            {"tic": "2", "products": [{"info": {"tic": 2, "sector": 9}}]},
        ]
    }
    lists = {"1": [], "2": [{"name": "TOI-1"}], "3": [], "4": []}
    found = hosts(index, follow, lists, [{"tic_id": "TIC 4"}])
    # Star 5 was never checked against the lists, so it cannot be a host either.
    assert list(found) == [1]
    assert [r["info"]["sector"] for r in found[1]] == [1, 2, 9]


def test_interval_and_counts():
    low, high = wilson(0, 80)
    assert low == pytest.approx(0, abs=1e-9) and 0.03 < high < 0.06
    assert wilson(0, 0) is None
    assert tally([])["n"] == 0
