"""Freeze the NASA PS default solution for each planet, independently of FITS."""

import hashlib
import html
import json
import math
import re
from datetime import UTC, datetime
from pathlib import Path

from .data import TARGETS, tap

FIELDS = [
    "pl_name",
    "hostname",
    "pl_orbper",
    "pl_rade",
    "sy_dist",
    "discoverymethod",
    "disc_year",
    "disc_facility",
    "tic_id",
    "pl_refname",
    "pl_orbpererr1",
    "pl_orbpererr2",
    "pl_radeerr1",
    "pl_radeerr2",
    "pl_orbperlim",
    "pl_radelim",
]
QUERY = "select " + ",".join(FIELDS) + " from ps where default_flag=1 order by pl_name"
PATH = Path("web/public/catalog.json")


def digest(rows):
    return hashlib.sha256(
        json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def normalize(data, expected):
    if len(data) != expected or not data:
        raise ValueError(f"Contagem TAP incompatível: {len(data)} de {expected}")
    rows = []
    seen = set()
    for record in data:
        if (
            set(record) != set(FIELDS)
            or not record["hostname"]
            or not record["pl_name"]
            or record["pl_name"] in seen
        ):
            raise ValueError("Registro inválido ou repetido")
        seen.add(record["pl_name"])
        row = {}
        for name, value in record.items():
            if name == "pl_refname":
                value = html.unescape(re.sub("<[^>]+>", "", value)).strip()
            if value and (
                name.startswith(("pl_orbper", "pl_rade"))
                or name in ("sy_dist", "disc_year")
            ):
                value = float(value)
                if not math.isfinite(value):
                    raise ValueError("Valor não finito")
            row[name] = None if value == "" else value
        rows.append(row)
    return sorted(rows, key=lambda r: r["pl_name"])


def fetch():
    fields = {
        r["column_name"].lower()
        for r in tap("select column_name from TAP_SCHEMA.columns where table_name='ps'")
    }
    if not set(FIELDS) <= fields:
        raise ValueError("Esquema PS mudou")
    count = int(tap("select count(*) as n from ps where default_flag=1")[0]["n"])
    rows = normalize(tap(QUERY), count)
    return {
        "query": QUERY,
        "count": count,
        "collected": datetime.now(UTC).isoformat(),
        "sha256": digest(rows),
        "rows": rows,
    }


def validate(snapshot):
    rows = snapshot["rows"]
    if (
        len(rows) != snapshot["count"]
        or digest(rows) != snapshot["sha256"]
        or not set(TARGETS.values()) <= {x["hostname"] for x in rows}
    ):
        raise ValueError("Catálogo incompleto ou alterado")


def update(snapshot, path=PATH):
    validate(snapshot)
    if path.exists():
        old = json.loads(path.read_text(encoding="utf-8"))
        validate(old)
        if old["sha256"] == snapshot["sha256"]:
            return False
    path.parent.mkdir(exist_ok=True, parents=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(snapshot, separators=(",", ":")), encoding="utf-8")
    temp.replace(path)
    return True


if __name__ == "__main__":
    snapshot = fetch()
    print(snapshot["count"], update(snapshot), snapshot["sha256"])
