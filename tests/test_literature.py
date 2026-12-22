import pytest
import requests

from asteria.literature import link_cases, mentions, paper, sync, targets
from asteria.monitor import OUT, read


@pytest.mark.parametrize(
    ("title", "name", "ok"),
    [
        ("Flares on AU Mic", "AU Mic", True),
        ("TIC1234567", "TIC 123456", False),
        ("TIC 123456", "TIC 123456", True),
        ("TOI–125b", "TOI-125", True),
        ("TOI-1250", "TOI-125", False),
        ("TOI-125.02", "TOI-125", False),
        ("GJ 1430", "GJ 143", False),
        ("AU Microbiology", "AU Mic", False),
    ],
)
def test_exact_name(title, name, ok):
    assert mentions(title, name) == ok


def test_aliases_exclude_ambiguous_targets():
    cases = {"x": {"active": True, "tic": 42}, "y": {"active": False, "tic": 55}}
    catalog = [
        {"tic_id": "TIC 42", "hostname": "HD 1"},
        {"tic_id": "TIC 55", "hostname": "HD 1"},
    ]
    assert targets(cases, catalog) == {"42": ["TIC 42"]}


def test_context_and_deduplication():
    doi = "10.1093/mnras/stag1463"
    item = {"title": ["<i>Flares</i> on AU Mic"], "DOI": doi}
    assert paper({**item, "DOI": "javascript:alert(1)"}, "AU Mic") is None
    assert (
        paper({**item, "title": ["Correction to Flares on AU Mic"]}, "AU Mic") is None
    )
    data = sync({"441420236": ["AU Mic", "TIC 441420236"]}, {}, lambda q: [item], "now")
    case = {
        "tic": 441420236,
        "active": True,
        "fingerprint": "x",
        "direction": "up",
        "rows": [{"sector": 95}],
    }
    links = link_cases(
        data, {"a": case, "b": {**case, "direction": "down", "rows": [{"sector": 2}]}}
    )
    assert len(links["a"]["papers"]) == 1
    assert links["a"]["papers"][0]["sectors"] == [95]
    assert links["a"]["papers"][0]["related"] == ["flare"]
    assert links["b"]["papers"][0]["sectors"] == []
    assert links["b"]["papers"][0]["related"] == []


def test_offline_cache_and_rate_limit():
    names = {"123": ["TIC 123"], "124": ["TIC 124"]}
    old = sync(names, {}, lambda q: [{"title": [q], "DOI": "10.1234/test"}], "then")
    calls = []

    def limited(query):
        calls.append(query)
        response = requests.Response()
        response.status_code = 429
        raise requests.HTTPError(response=response)

    result = sync(names, old, limited, "now")
    assert len(calls) == 1
    assert all(
        q["pending"] and q["at"] == "then" and q["papers"]
        for q in result["queries"].values()
    )


def test_published_literature():
    data = read(OUT / "literature.json")
    cases = read(OUT / "investigations.json")["cases"]
    assert data["links"] == link_cases(data, cases)
    assert data["names"].keys() == {
        str(c["tic"]) for c in cases.values() if c["active"]
    }
    for link in data["links"].values():
        assert len(link["papers"]) == len({p["doi"] for p in link["papers"]})


def test_pending_only_and_budget(monkeypatch):
    names = {"123": ["TIC 123"], "124": ["TIC 124"]}
    prior = sync(names, {}, lambda q: [], "then")
    prior["queries"]["124:TIC 124"]["pending"] = True
    calls = []

    def query(q):
        calls.append(q)
        return []

    retry = sync(names, prior, query, "now", True)
    assert calls == ["TIC 124"]
    assert retry["queries"]["123:TIC 123"]["at"] == "then"
    ticks = iter([0, 481, 482])
    monkeypatch.setattr("asteria.literature.time.monotonic", lambda: next(ticks))
    paused = sync(names, prior, query, "later")
    assert all(q["pending"] for q in paused["queries"].values())
    assert len(calls) == 1
