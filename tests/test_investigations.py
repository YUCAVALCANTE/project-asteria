from copy import deepcopy

import pytest

from asteria.alerts import candidates
from asteria.investigations import investigate
from asteria.monitor import OUT, read


def curve(sector, tic=42, score=2, sign=1):
    event = {
        "peak": 1,
        "score": score,
        "flux": [0, 9 * sign, 7 * sign, 6 * sign, 0],
        "time": [0, 1, 2, 3, 4],
        "streak": 3,
    }
    return {
        "tic": tic,
        "id": f"{tic}-{sector}",
        "sector": sector,
        "archive": False,
        "sha256": "h",
        "url": "fits",
        "noise": 1,
        "events": [event],
    }


def run(items, previous=None, reviews=None):
    return investigate(
        {"at": "observed", "items": items, "limit": 12},
        {"records": []},
        {"targets": {}},
        previous or {},
        reviews or {},
        "today",
    )


def test_case_history_and_reopening():
    items = [curve(1)]
    first = run(items)
    assert run(items, first) == first
    key = "42-up"
    c = first["cases"][key]
    assert c["status"] == "Promissora"
    assert c["rows"][0]["shape"] == "flare"
    review = {
        key: {
            "status": "Explicada",
            "fingerprint": c["fingerprint"],
            "source": "https://example.org",
            "reason": "reviewed",
        }
    }
    closed = run(items, first, review)
    assert closed["cases"][key]["status"] == "Explicada"
    retrained = deepcopy(items)
    retrained[0]["events"][0]["score"] += 1e-6
    kept = run(retrained, closed, review)["cases"][key]
    assert kept["status"] == "Explicada"
    assert kept["fingerprint"] == c["fingerprint"]
    items.append(curve(2))
    reopened = run(items, closed, review)
    case = reopened["cases"][key]
    assert case["status"] == "Prioritária"
    assert len(case["history"]) == 3
    assert case["history"][1]["review"]["reason"] == "reviewed"
    assert "#casos/42-up" in next(
        iter(candidates(items, [], {}, {}, [], reopened["cases"]).values())
    )
    review[key].update(fingerprint=case["fingerprint"], status="Descartada")
    assert not candidates(items, [], {}, {}, [], run(items, reopened, review)["cases"])
    review[key]["source"] = ""
    with pytest.raises(ValueError):
        run(items, reopened, review)


def test_separate_direction_coincidence_missing_and_return():
    items = [curve(1), curve(1, 43), curve(2, sign=-1), curve(4, score=0.99)]
    result = run(items)
    assert len(result["cases"]) == 3
    case = result["cases"]["42-up"]
    assert case["strong"] == [1]
    assert case["rows"][0]["nearby"] == [43]
    missing = run([], result)
    assert not missing["cases"]["42-up"]["active"]
    assert run([], missing) == missing
    assert len(run(items, missing)["cases"]["42-up"]["history"]) == 3


def test_period_alignment_and_provenance():
    item = curve(1, sign=-1)
    row = {"id": item["id"], "sha256": "h"}
    record = {
        "row": row,
        "peaks": [{"period": 5, "epoch": 1, "duration": 0.1, "alerts": []}],
    }

    def result():
        return investigate(
            {"items": [item], "at": "now", "limit": 12},
            {"records": [record]},
            {"targets": {}},
            {},
            {},
            "now",
        )

    assert result()["cases"]["42-down"]["rows"][0]["transit"]["inside"]
    row["sha256"] = "bad"
    with pytest.raises(ValueError):
        result()


def test_public_investigations_match_observed_products():
    data = read(OUT / "investigations.json")
    before = deepcopy(data)
    import json
    from pathlib import Path

    assert (
        investigate(
            read(OUT / "anomaly.json"),
            read(OUT / "index.json"),
            read(OUT / "orbits.json"),
            data,
            json.loads(Path("docs/investigation-reviews.json").read_bytes()),
            data["at"],
        )
        == before
    )
