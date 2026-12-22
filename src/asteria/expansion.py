"""Exploratory archive ranking and fixed-epoch TESS follow-up."""

import hashlib
import json
import math
from datetime import UTC, datetime
from pathlib import Path

from .batch import ROOT, save, write
from .data import get, tap
from .monitor import now, products, read
from .multisector import compare_offsets, read_series
from .stage3_data import KOI, TCE, query
from .tess import BASE, LIST, read_tess

ARCHIVE = (13, 27, 28, 67, 68, 94, 102, 103)


def number(row, key):
    x = float(row.get("tce_" + key) or "nan")
    return x if math.isfinite(x) else None


def assess(row):
    period, depth, snr, count, odd, impact, duration = [
        number(row, k)
        for k in (
            "period",
            "depth",
            "model_snr",
            "num_transits",
            "bin_oedp_stat",
            "impact",
            "duration",
        )
    ]
    if (
        any(v is None or v <= 0 for v in (period, depth, snr, count, duration))
        or duration >= 24 * period
    ):
        return None
    checks = [
        count >= 5,
        snr >= 10,
        depth <= 2000,
        odd is not None and abs(odd) < 3,
        impact is not None and 0 <= impact < 0.9,
    ]
    return {
        "kic": row["kepid"],
        "event": int(row["tce_plnt_num"]),
        "points": sum(checks),
        "period": period,
        "depth": depth,
        "snr": snr,
        "count": int(count),
        "odd": odd,
        "impact": impact,
        "hours": duration,
    }


def rank(events, known):
    best = {}
    valid = 0
    for row in events:
        item = assess(row)
        if item:
            valid += 1
            key = (-item["points"], -item["snr"], int(item["kic"]), item["event"])
            if item["kic"] not in best or key < best[item["kic"]][0]:
                best[item["kic"]] = (key, item)
    stars = {r["kepid"] for r in events}
    return {
        "stars": len(stars),
        "events": len(events),
        "invalid": len(events) - valid,
        "matched": len(stars & known),
        "unusable": len(stars - known - best.keys()),
        "items": [v for _, v in sorted(best.values()) if v["kic"] not in known],
    }


def kepler():
    Path("cache/v2").mkdir(parents=True, exist_ok=True)
    events = query("Q1_Q17_DR25_TCE", TCE)
    known = {r["kepid"] for r in query("Q1_Q17_DR25_KOI", KOI)}
    sources = {}
    for table in ("keplernames", "cumulative", "Q1_Q17_DR25_TCE", "Q1_Q17_DR25_KOI"):
        if table.startswith("Q"):
            path = Path("cache/v2") / (table + ".json")
        else:
            path = Path("cache") / (table + "9.json")
            rows = tap("select kepid from " + table)
            if not rows or len(rows) != int(
                tap("select count(*) as n from " + table)[0]["n"]
            ):
                raise ValueError(table)
            write(path, rows)
            known.update(r["kepid"] for r in rows)
        sources[table] = {
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "cached": datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
        }
    report = rank(events, known)
    report.update(sources=sources, at=now(), protocol="9.1")
    path = ROOT / "expansion.json"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(report, separators=(",", ":"), allow_nan=False))
    tmp.replace(path)
    print({k: v for k, v in report.items() if k != "items"}, len(report["items"]))


def historical(tic, n, name, root):
    path = Path("cache/watch") / name
    raw = path.read_bytes() if path.exists() else get(BASE + name).content
    info, t, f, e = read_tess(raw, tic, n)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
    info.update(
        product=name,
        url=BASE + name,
        collected=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
    )
    return save({"id": f"TIC{tic}-S{n}-archive"}, info, t, f, e, root)


def follow(state, root, *, refresh=False):
    file = root / "follow.json"
    old = read(file) if file.exists() else {}
    ids = [i["row"]["sha256"] for i in state["records"]]
    if (
        not refresh
        and old.get("protocol") == "9.1"
        and old.get("ids") == ids
        and old.get("archive") == list(ARCHIVE)
        and not old.get("failures")
    ):
        return old
    # A previously validated follow-up curve can be read from the repository.
    # read_series checks its digest, reference epoch and usable count below.
    stored = {
        r["info"]["product"]: r
        for case in old.get("cases", [])
        for r in case["products"]
        if r["id"].endswith("-archive")
    }
    stored.update(
        {
            entry["row"]["info"]["product"]: entry["row"]
            for entry in old.get("excluded", [])
        }
    )
    data = {}
    references = {r["info"]["tic"] for r in read(ROOT / "tess.json") if "info" in r}
    for item in state["records"]:
        info = item["row"]["info"]
        if info["tic"] not in references:
            data.setdefault(info["tic"], {})[info["sector"]] = item
    excluded = []
    failures = []
    archive = {}
    for n in ARCHIVE:
        try:
            path = Path(f"cache/sector{n}.txt")
            raw = (
                path.read_bytes()
                if path.exists()
                else get(LIST.replace("_1_", f"_{n}_")).content
            )
            selected = products(raw.decode(), n, set(data), 0)
            if not path.exists():
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(raw)
            archive[n] = selected
        except (OSError, ValueError) as exc:
            failures.append(f"S{n} · {type(exc).__name__}")
    cases = []
    for tic, entries in sorted(data.items()):
        seed = next(iter(entries.values()))
        row = seed["row"]
        peak = seed["peaks"][0]
        curves = {}
        rows = []
        for n in sorted(set(entries) | set(archive)):
            if n == row["info"]["sector"] or (
                n not in entries and tic not in archive[n]
            ):
                continue
            try:
                other = (
                    entries[n]["row"]
                    if n in entries
                    else stored.get(archive[n][tic])
                    or historical(tic, n, archive[n][tic], root)
                )
                try:
                    curves[n] = read_series(other, root)
                except ValueError as exc:
                    if str(exc) != "Fluxo inválido" or n in entries:
                        raise
                    excluded.append(
                        {
                            "row": other,
                            "reason": "Mediana de brilho não positiva em trecho contínuo",
                        }
                    )
                    continue
                rows.append(other)
            except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
                failures.append(f"TIC {tic} S{n} · {type(exc).__name__}")
        cases.append(
            {
                "tic": str(tic),
                "id": row["id"],
                "sector": row["info"]["sector"],
                "peak": peak,
                "products": rows,
                "test": compare_offsets(curves, peak),
            }
        )
    report = {
        "protocol": "9.1",
        "at": now(),
        "archive": list(ARCHIVE),
        "excluded": excluded,
        "ids": ids,
        "failures": failures,
        "cases": cases,
    }
    write(file, report)
    return report


if __name__ == "__main__":
    root = ROOT / "watch"
    print(follow(read(root / "index.json"), root)["failures"])
    kepler()
