import pytest

from asteria import known, monitor

HEADER = "TIC ID,CTOI,Promoted to TOI,Period (days),Notes"


def listing(n=1000, last="ok"):
    rows = [f'{i},{i}.01,,{i / 7},"a, b"' for i in range(1, n)]
    return "\n".join([HEADER, *rows, f"42,42.01,,,{last}"])


def test_ctoi():
    rows = known.ctoi(listing())
    assert rows[6] == {
        "tic": 7,
        "name": "CTOI-7.01",
        "period": 1,
        "disposition": None,
    }
    assert rows[-1]["period"] is None
    for broken in [
        "",
        "<html>",
        listing(10),
        listing().replace("Period", "Orbit"),
        listing() + "\n9,9.0",
    ]:
        with pytest.raises(ValueError):
            known.ctoi(broken)


def test_toi_needs_every_row(monkeypatch):
    row = {"tid": "5", "toi": "9.01", "tfopwg_disp": "", "pl_orbper": "3.5"}
    count = [1]

    def tap(query):
        return [{"n": count[0]}] if "count" in query else [row]

    monkeypatch.setattr(known, "tap", tap)
    assert known.toi() == [
        {"tic": 5, "name": "TOI-9.01", "period": 3.5, "disposition": None}
    ]
    count[0] = 2
    with pytest.raises(ValueError):
        known.toi()


def test_match_records_checked_stars():
    toi = [{"tic": 5, "name": "TOI-9.01", "period": 3.5, "disposition": "PC"}]
    report = known.match({5, 6}, {"TOI": toi, "CTOI": []}, "now")
    assert report["targets"] == {
        "5": [{"name": "TOI-9.01", "period": 3.5, "disposition": "PC"}],
        "6": [],
    }


def test_daily_check_only_runs_for_new_sectors():
    state = {"done": [95, 101, 107, 108, 109]}
    assert monitor.fresh(state, [106, 107, 108, 109]) == []
    assert monitor.fresh(state, [107, 108, 109, 110]) == [110]
    assert monitor.fresh({**state, "pending": [108]}, [107, 108, 109]) == [108]
