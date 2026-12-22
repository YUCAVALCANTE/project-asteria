import json
from pathlib import Path

import pytest

ROOT = Path("web/public/research/watch")


def read(name):
    return json.loads((ROOT / (name + ".json")).read_bytes())


def test_complete_snapshot():
    index, follow, run, sky = map(read, ("index", "follow", "pipeline", "orbits"))
    expected = {i["row"]["id"]: i["row"] for i in index["records"]}
    for c in follow["cases"]:
        expected.update({r["id"]: r for r in c["products"]})
    assert run["monitor"] == index["reports"][-1]["finished"]
    assert (
        len(run["records"]) == len(expected) == len({r["id"] for r in run["records"]})
    )
    assert (
        run["thresholds"]
        == json.loads(Path("experiments/deep16/lock.json").read_bytes())["thresholds"]
    )
    timeline = run["timeline"]
    assert timeline[-1]["at"] == run["at"]
    assert timeline[-1]["processed"] == len(run["records"])
    assert timeline[-1]["scored"] == sum("scores" in r for r in run["records"])
    assert [t["at"] for t in timeline if t["trained"]] == [
        h["at"] for h in run["history"]
    ]
    assert [t["at"] for t in timeline] == sorted({t["at"] for t in timeline})
    months = [h["at"][:7] for h in run["history"]]
    assert months and months == sorted(set(months))
    for r in run["records"]:
        source = expected[r["id"]]
        assert r["sha256"] == source["sha256"]
        assert r["raw"] == source["info"]["raw_sha256"]
        if "skip" not in r:
            assert r["period"] > 0 and r["bins"] >= 6
            assert r["scores"].keys() == run["thresholds"].keys()
            assert all(0 <= x <= 1 for x in r["scores"].values())
        if r["id"] not in sky["pending"]:
            match = sky["targets"][r["id"]]
            assert match["raw"] == r["raw"]
            assert len(match["close"]) == 1 or not match["orbits"]
            assert r["id"] in sky["queries"][match["query"]]["keys"]


def test_monthly_once(monkeypatch):
    pytest.importorskip("torch")
    from asteria import pipeline as p

    calls = []
    monkeypatch.setattr(p.deep, "run", lambda: calls.append(1))
    monkeypatch.setattr(p.deep, "DEST", ROOT.parent)
    result = p.monthly([], "2026-12-01")
    assert p.monthly(result, "2026-12-28") == result
    assert len(p.monthly(result, "2027-01-01")) == 2
    assert len(calls) == 2


def test_gaia_offline_keeps_history(monkeypatch):
    from asteria import orbit_sync as o

    old = read("orbits")

    def offline(batch):
        raise OSError("offline")

    monkeypatch.setattr(o, "cross", offline)
    state = o.sync([], old, "2100-01-01")
    assert len(state["pending"]) == 5
    assert state["targets"] == old["targets"]
    assert state["queries"] == old["queries"]


def test_replay_without_labels(monkeypatch):
    pytest.importorskip("torch")
    from asteria import pipeline as p

    p.torch.set_num_threads(2)
    item = read("index")["records"][0]
    r = item["row"]
    item["row"]["label"] = {"ignore": "anything"}
    x = p.analyze(
        item,
        p.load_curve(r["id"], r["sha256"], ROOT),
        p.restore(p.read(p.WEIGHTS / "lock.json")),
        None,
    )
    saved = next(a for a in read("pipeline")["records"] if a["id"] == r["id"])
    assert x["standard"]["scores"] == item["score"]
    assert x["scores"] == pytest.approx(saved["scores"], abs=1e-5)


def test_gaia_reuses_only_exact_positions_of_same_tic(monkeypatch):
    from asteria import orbit_sync as o

    old = read("orbits")
    previous = next(
        key
        for key, value in old["targets"].items()
        if key.startswith("TIC") and not value.get("reusedFrom")
    )
    origin = old["targets"][previous]
    tag = previous.split("-")[0] + "-S999"
    position = origin["position"]
    monkeypatch.setattr(o, "coordinates", lambda row: row["info"]["position"])

    def item(key, point):
        return {"row": {"id": key, "info": {"position": point, "raw_sha256": "new"}}}

    def offline(batch):
        raise OSError("offline")

    monkeypatch.setattr(o, "cross", offline)
    result = o.sync(
        [
            item(tag, position),
            item("TIC999999999999-S1", position),
            item(tag + "-2", [position[0] + 0.000001, position[1]]),
        ],
        old,
        origin["at"],
    )
    new = result["targets"][tag]
    assert new["reusedFrom"] == previous and new["raw"] == "new"
    assert new["query"] == origin["query"]
    assert tag not in old["queries"][origin["query"]]["keys"]
    assert tag not in result["pending"]
    assert {tag + "-2", "TIC999999999999-S1"} <= set(result["pending"])
