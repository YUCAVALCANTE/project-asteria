"""Match monitored stars with the TESS candidate lists. Never feed a model."""

import csv
import hashlib
import io
import math

from .batch import ROOT, write
from .data import get, tap
from .monitor import now, read

PROTOCOL = "21.1"
PATH = ROOT / "watch" / "candidates.json"
FIELDS = "tid,toi,tfopwg_disp,pl_orbper"
CTOI = "https://exofop.ipac.caltech.edu/tess/download_ctoi.php?output=csv"


def period(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) and number > 0 else None


def toi():
    count = int(tap("select count(*) as n from toi")[0]["n"])
    rows = tap(f"select {FIELDS} from toi")
    if not count or len(rows) != count or set(rows[0]) != set(FIELDS.split(",")):
        raise ValueError("Tabela TOI incompleta")
    return [
        {
            "tic": int(r["tid"]),
            "name": "TOI-" + r["toi"],
            "period": period(r["pl_orbper"]),
            "disposition": r["tfopwg_disp"] or None,
        }
        for r in rows
    ]


def ctoi(text):
    rows = list(csv.reader(io.StringIO(text.lstrip("\ufeff"))))
    header = [name.strip().lower() for name in rows[0]] if rows else []
    try:
        tic, name = header.index("tic id"), header.index("ctoi")
        orbit = next(i for i, v in enumerate(header) if v.startswith("period"))
    except (StopIteration, ValueError):
        raise ValueError("Esquema CTOI mudou") from None
    result = [
        {
            "tic": int(r[tic]),
            "name": "CTOI-" + r[name].strip(),
            "period": period(r[orbit]),
            "disposition": None,
        }
        for r in rows[1:]
        if len(r) == len(header)
    ]
    # A truncated download must not make a listed star look new.
    if len(result) < 1000 or len(result) != len([r for r in rows[1:] if r]):
        raise ValueError("Lista CTOI incompleta")
    return result


def digest(rows):
    text = "\n".join(sorted(f"{r['name']} {r['tic']} {r['period']}" for r in rows))
    return hashlib.sha256(text.encode()).hexdigest()


def monitored(index):
    return {i["row"]["info"]["tic"] for i in index["records"]}


def match(tics, lists, stamp):
    targets = {str(t): [] for t in sorted(tics)}
    for rows in lists.values():
        for r in rows:
            if r["tic"] in tics:
                targets[str(r["tic"])].append(
                    {k: v for k, v in r.items() if k != "tic"}
                )
    return {
        "protocol": PROTOCOL,
        "at": stamp,
        "lists": {
            name: {"count": len(rows), "sha256": digest(rows)}
            for name, rows in lists.items()
        },
        "targets": targets,
    }


def run(path=PATH):
    index = read(path.with_name("index.json"))
    lists = {"TOI": toi(), "CTOI": ctoi(get(CTOI).text)}
    report = match(monitored(index), lists, now())
    write(path, report)
    listed = sum(bool(v) for v in report["targets"].values())
    print({k: v["count"] for k, v in report["lists"].items()}, "conhecidas", listed)
    return report


if __name__ == "__main__":
    import requests

    try:
        run()
    except requests.RequestException as exc:
        # New stars stay unchecked, so no strong signal can be announced for them.
        print(f"::warning::Listas TOI e CTOI indisponíveis ({type(exc).__name__})")
