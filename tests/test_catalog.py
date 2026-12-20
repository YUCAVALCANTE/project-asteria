import json

import pytest

from asteria import catalog
from asteria.maintenance import audit


def test_snapshot():
    audit()
    snapshot = json.loads(catalog.PATH.read_text(encoding="utf-8"))
    rows = snapshot["rows"]
    assert len({r["pl_name"] for r in rows}) == snapshot["count"]
    assert all(set(r) == set(catalog.FIELDS) for r in rows)


def test_reject_truncation_and_duplicates():
    record = dict.fromkeys(catalog.FIELDS, "")
    record.update(
        pl_name="Exemplo b", hostname="Exemplo", pl_rade="2", pl_refname="<a>Fonte</a>"
    )
    with pytest.raises(ValueError):
        catalog.normalize([record], 2)
    with pytest.raises(ValueError):
        catalog.normalize([record, record], 2)
    row = catalog.normalize([record], 1)[0]
    assert row["pl_refname"] == "Fonte"
    assert row["pl_rade"] == 2
    assert row["sy_dist"] is None


def test_preserve_snapshot_on_failure(tmp_path):
    path = tmp_path / "catalog.json"
    data = json.loads(catalog.PATH.read_text(encoding="utf-8"))
    assert catalog.update(data, path)
    saved = path.read_bytes()
    data["collected"] = "ignored"
    assert not catalog.update(data, path)
    data["rows"].pop()
    with pytest.raises(ValueError):
        catalog.update(data, path)
    assert path.read_bytes() == saved
