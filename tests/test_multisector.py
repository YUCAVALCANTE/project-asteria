import hashlib
import json

import pytest

from asteria import multisector as m


def test_roles_and_insufficient_coverage():
    assert set(m.TEST).isdisjoint(m.TRAIN)
    assert 1 not in m.TEST + m.TRAIN
    with pytest.raises(ValueError):
        m.refine({95: None, 28: None}, {})
    with pytest.raises(ValueError):
        m.verify({95: None}, {})
    s = m.verify({}, {"period": 3, "duration": 0.2, "epoch": 1})
    assert s["rank"] is None and s["verdict"] == "Cobertura insuficiente"


def test_multisector_snapshot():
    report = json.loads((m.OUT / "report.json").read_text())
    assert (
        report["manifest"]
        == hashlib.sha256((m.OUT / "products.json").read_bytes()).hexdigest()
    )
    assert {int(c["tic"]) for c in report["cases"]} == set(m.TICS)
    for c in report["cases"]:
        fit, test = c["fit"], c["test"]
        assert abs(fit["fixed"]["period"] / c["initial"] - 1) <= 0.01000001
        train = set(map(int, fit["stats"]["sectors"]))
        hold = set(map(int, test["sectors"]))
        assert train <= set(m.TRAIN) and hold <= set(m.TEST) and 95 in train
        assert len(test["controls"]) == 199
        assert train | hold == {p["info"]["sector"] for p in c["products"]}
        for p in c["products"]:
            info = p["info"]
            assert str(info["tic"]) == c["tic"]
            root = m.ROOT / "watch" if info["sector"] == 95 else m.OUT
            assert len(m.load_curve(p["id"], p["sha256"], root)[0]) == info["usable"]
        valid = [v for v in test["controls"] if v is not None]
        assert test["rank"] == pytest.approx(
            sum(x < test["score"] for x in valid) / len(valid)
        )
        assert test["positive"] == sum(s["positive"] for s in test["sectors"].values())
        assert test["usable"] == sum(s["usable"] for s in test["sectors"].values())
