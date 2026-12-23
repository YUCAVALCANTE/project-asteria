import json
from io import BytesIO

import pytest

from asteria import alerts


def test_anomalies():
    def row(sector, flux=10, score=2, streak=3):
        event = {
            "score": score,
            "streak": streak,
            "peak": 0,
            "time": [1],
            "flux": [flux],
        }
        return {"tic": 123, "sector": sector, "url": "fits", "events": [event]}

    def run(other):
        return alerts.candidates([row(1), other], [], {}, {}, [])

    for veto in [
        row(1),
        row(2, -10),
        row(2, score=1.99),
        row(2, streak=2),
        dict(row(2), tic=456),
    ]:
        assert not run(veto)
    result = run(row(2))
    text = alerts.digest(result, {})
    assert "TIC 123" in text and "Não são candidatos a planeta" in text
    assert "não são planetas" in alerts.headline(result)
    assert not alerts.digest(run(row(3)), result)


def test_transit():
    info = {"tic": 42, "sector": 1, "url": "a", "raw_sha256": "raw"}
    row = {"id": "x", "sha256": "hash", "label": {}, "info": info}
    peak = {
        "period": 3,
        "alerts": [],
        "depth": 0.001,
        "duration": 0.1,
        "epoch": 1.5,
        "snr": 20,
    }
    record = {
        "row": row,
        "peaks": [peak],
        "comparison": {"category": "Sinal consistente"},
    }
    stats = {"positive": 3, "usable": 3, "withoutLargest": 2, "median": 1000}
    half = {"positive": 1, "usable": 3, "withoutLargest": 0, "median": 10}
    match = {"factor": 1, "delta": 0.005, "rank": 1, "period": 3.015}
    second_peak = {"period": 3.015, "alerts": []}
    support = {
        "row": {
            "id": "y",
            "sha256": "h2",
            "label": {},
            "info": {"tic": 42, "sector": 2},
        },
        "peaks": [second_peak],
        "comparison": {"category": "Resultado dividido"},
    }
    other = {
        "id": "y",
        "sha256": "h2",
        "projected": stats,
        "matches": [match],
        "sector": 2,
        "url": "b",
    }
    d = {
        "primary": stats,
        "secondary": half,
        "period": 3,
        "sha256": "hash",
        "others": [other],
    }
    g = {"raw": "raw", "close": [{}], "orbits": [], "position": [10.5, -20.25]}
    clear = {"42": []}

    def run(catalog=None, lists=clear, follow=None):
        return alerts.candidates(
            [],
            [record, support],
            {"x": d},
            {"x": g},
            catalog or [],
            None,
            lists,
            follow,
        )

    strong = run()
    assert list(strong) == ["SINAL FORTE · TIC 42"]
    body = alerts.digest(strong, {})
    assert body.startswith("SINAL FORTE") and "not a confirmed planet" in body
    assert "2457001.50000" in body and "PARA QUEM ENVIAR" in body
    assert "TIC 42" in alerts.headline(strong)

    # Unchecked lists, or any failed gate, never produce a strong signal.
    listing = {"name": "TOI-1", "period": 7.7, "disposition": "PC"}
    archive = {"tic": "42", "test": {"sectors": {"9": {"positive": 1, "usable": 9}}}}
    weak = [run(lists=None), run(lists={}), run(lists={"42": [listing]})]
    weak.append(run(follow=[archive]))
    for obj, key, value in [
        (half, "median", 400),
        (half, "median", None),
        (peak, "depth", 0.03),
        (peak, "duration", 0.25),
    ]:
        old = obj[key]
        obj[key] = value
        weak.append(run())
        obj[key] = old
    for result in weak:
        assert list(result) == ["Queda para revisar · TIC 42"]
        assert "PARA QUEM ENVIAR" not in alerts.digest(result, {})
        assert alerts.headline(result) == "Quedas para revisar"
    # A listed period or its harmonic is a known signal.
    assert not run(lists={"42": [dict(listing, period=3.01)]})
    assert not run(lists={"42": [dict(listing, period=6)]})
    # A dip promoted from review to strong is announced again.
    assert alerts.fresh(strong, weak[0])
    assert not run([{"tic_id": "TIC 42"}])
    for obj, key, value in [
        (match, "factor", 2),
        (second_peak, "alerts", ["eclipse"]),
        (match, "rank", 0),
        (other, "sha256", "stale"),
        (other, "sector", 1),
        (g, "orbits", [1]),
        (stats, "withoutLargest", 0),
        (peak, "alerts", ["eclipse"]),
        (row, "label", {"name": "known"}),
    ]:
        old = obj[key]
        obj[key] = value
        assert not run()
        obj[key] = old


def test_mail(monkeypatch, capsys):
    calls = []

    class Fake:
        def open(self, req, timeout):
            calls.append(req)
            return BytesIO(b'{"id":"ok"}')

    monkeypatch.setattr(alerts.urllib.request, "build_opener", lambda *args: Fake())
    monkeypatch.setenv("RESEND_API_KEY", "dummy")
    monkeypatch.setenv("ASTERIA_ALERT_TO", "owner@example.org")
    monkeypatch.setenv("GITHUB_RUN_ID", "42")
    monkeypatch.setattr(
        alerts,
        "snapshot",
        lambda previous=False: {} if previous else {"TIC 1 · aumento": "signal"},
    )
    alerts.main("simulate")
    assert not calls
    alerts.main("check")
    alerts.main("check")
    alerts.main("test")
    assert calls[0].headers == calls[1].headers != calls[2].headers
    assert json.loads(calls[0].data)["to"] == ["owner@example.org"]
    assert "signal" in json.loads(calls[0].data)["text"]
    assert "signal" not in json.loads(calls[2].data)["text"]
    monkeypatch.setenv("ASTERIA_ALERT_TO", "a@example.org,b@example.org")
    with pytest.raises(ValueError):
        alerts.main("check")
    monkeypatch.delenv("RESEND_API_KEY")
    alerts.main("check")
    assert len(calls) == 3
    assert "example.org" not in capsys.readouterr().out


def test_redaction(monkeypatch, capsys):
    def fail(mode):
        raise OSError("private@example.org")

    monkeypatch.setattr(alerts, "main", fail)
    with pytest.raises(SystemExit) as err:
        alerts.cli("test")
    assert "private" not in str(err.value)
    assert not capsys.readouterr().err


def test_publication_baseline_is_a_commit(monkeypatch):
    monkeypatch.setenv("ASTERIA_BASELINE", "not-a-commit")
    with pytest.raises(ValueError):
        alerts.snapshot(True)
