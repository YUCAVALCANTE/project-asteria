from asteria.benchmark import catalogue, choose, matched, split


def row(tic, disposition="CP", orbit="3.5", toi="1.01"):
    return {
        "tid": str(tic),
        "toi": toi,
        "tfopwg_disp": disposition,
        "pl_orbper": orbit,
        "pl_orbpererr1": "0.00001",
        "pl_tranmid": "2458500.5",
        "pl_tranmiderr1": "0.001",
        "pl_trandurh": "2.4",
        "pl_trandep": "900",
    }


def test_catalogue_keeps_single_reachable_signals():
    rows = [
        row(1),
        row(2, "FP"),
        row(3, orbit="40"),
        row(4),
        row(4, toi="1.02"),
        row(5, ""),
        row(6, orbit=""),
        row(7, "PC"),
    ]
    found = catalogue(rows)
    assert {k: v["group"] for k, v in found.items()} == {
        1: "planet",
        2: "false",
        7: "open",
    }
    assert found[1]["epoch"] == 1500.5


def test_match_needs_period_and_epoch():
    signal = catalogue([row(1)])[1]
    peak = {"period": 3.5, "epoch": 1500.5 + 3.5 * 10, "events": 5}
    assert matched(signal, peak, 1535, 24)
    assert not matched(signal, peak | {"period": 3.6}, 1535, 24)
    assert not matched(signal, peak | {"epoch": peak["epoch"] + 1}, 1535, 24)
    assert not matched(signal, peak | {"events": 2}, 1535, 24)
    # A vague catalogue epoch cannot refute a transit years later.
    vague = signal | {"periodError": 0.01}
    assert matched(vague, peak | {"epoch": peak["epoch"] + 1}, 3500, 24)


def test_split_is_stable_and_balanced():
    groups = [split(t) for t in range(5000)]
    assert groups == [split(t) for t in range(5000)]
    assert 0.55 < groups.count("train") / 5000 < 0.65
    assert 0.2 < groups.count("test") / 5000 < 0.3


def test_choice_skips_known_and_prefers_two_sectors():
    signals = catalogue([row(1), row(2), row(3, "FP"), row(4, "PC")])
    available = {1: [(1, "a")], 2: [(1, "a"), (2, "b")], 3: [(1, "a")]}
    assert choose(signals, available, {}, 1) == [2, 3]
    assert choose(signals, available, {"2": {}, "3": {}}, 5) == [1]
