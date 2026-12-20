"""Fixed follow-up of the five unexplained S95 periods. No model training."""

import argparse
import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from .batch import ROOT, save, write
from .data import get
from .dossiers import measure
from .monitor import products
from .research import load_curve
from .search import prepare
from .tess import BASE, LIST, read_tess

TICS = (150428135, 260708537, 279741379, 299799658, 317060587)
TRAIN = (67, 68, 94, 95)
EXTRA = (101, 102, 103)
TEST = (2, 13, 27, 28, *EXTRA)
OUT = ROOT / "multisector"
PROTOCOL = "8.1"


def collect():
    (OUT / "curves").mkdir(exist_ok=True, parents=True)
    rows = []
    for n in (*TRAIN[:-1], *TEST):
        listing = Path(f"cache/sector{n}.txt")
        if not listing.exists():
            listing.parent.mkdir(exist_ok=True)
            listing.write_bytes(get(LIST.replace("_1_", f"_{n}_")).content)
        selected = products(listing.read_text(encoding="utf8"), n, set(TICS))
        for tic in TICS:
            if tic not in selected or (n in EXTRA and tic != 317060587):
                continue
            name = selected[tic]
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
            rows.append(save({"id": f"TIC{tic}-S{n}"}, info, t, f, e, OUT))
    write(OUT / "products.json", rows)


def read_series(row, root):
    info = row["info"]
    if not (
        info["TIMESYS"] == "TDB"
        and info["BJDREFI"] == 2457000
        and info["BJDREFF"] == 0
        and np.isclose(info["TIMEDEL"] * 86400, 120)
    ):
        raise ValueError("Referência temporal inválida")
    t, y, _ = prepare(*load_curve(row["id"], row["sha256"], root))
    if len(t) != info["usable"] or not np.isfinite(y).all():
        raise ValueError("Dados inválidos")
    return t, y, info["TIMEDEL"]


def evaluate(sectors, peak, offset=0):
    windows = {n: measure(curve, peak, offset) for n, curve in sectors.items()}
    usable = sum(m["usable"] for m in windows.values())
    positive = sum(m["positive"] for m in windows.values())
    medians = [m["median"] for m in windows.values() if m["usable"]]
    score = float(np.median(medians)) if len(medians) >= 2 and usable >= 3 else None
    return {"usable": usable, "positive": positive, "score": score, "sectors": windows}


def refine(sectors, seed):
    if not set(sectors) <= set(TRAIN) or 95 not in sectors:
        raise ValueError("Setores de ajuste inválidos")
    p = seed["period"]
    baseline = max(
        abs(edge - seed["epoch"])
        for curve in sectors.values()
        for edge in (curve[0][0], curve[0][-1])
    )
    half = max(1, int(np.ceil(0.11 * baseline / seed["duration"])))
    candidates = []
    for period in np.linspace(0.99 * p, 1.01 * p, 2 * half + 1):
        stats = evaluate(sectors, {**seed, "period": float(period)})
        if stats["score"] is not None and stats["sectors"][95]["usable"]:
            candidates.append((stats["score"], float(period)))
    if not candidates:
        raise ValueError("Sem cobertura para o ajuste")
    candidates.sort(key=lambda v: (-v[0], abs(v[1] - p)))
    best = candidates[0][1]
    alt = next(
        (
            {"period": q, "score": s}
            for s, q in candidates
            if baseline * abs(1 / q - 1 / best) >= 0.5
        ),
        None,
    )
    fixed = {"epoch": seed["epoch"], "duration": seed["duration"], "period": best}
    return {
        "fixed": fixed,
        "grid": half * 2 + 1,
        "valid": len(candidates),
        "alternative": alt,
        "stats": evaluate(sectors, fixed),
    }


def verify(sectors, fixed):
    if not set(sectors) <= set(TEST):
        raise ValueError("Contaminação do teste")
    return compare_offsets(sectors, fixed)


def compare_offsets(sectors, fixed):
    result = evaluate(sectors, fixed)
    edge = 2 * fixed["duration"] / fixed["period"]
    control = [
        evaluate(sectors, fixed, float(x))["score"]
        for x in np.linspace(edge, 1 - edge, 199)
    ]
    values = [v for v in control if v is not None]
    rank = None
    verdict = "Cobertura insuficiente"
    if result["score"] is not None and len(values) >= 100:
        rank = sum(v < result["score"] for v in values) / len(values)
        passed = (
            rank >= 0.99
            and result["score"] > 0
            and result["positive"] * 3 >= 2 * result["usable"]
        )
        verdict = "Repetição em destaque" if passed else "Sem repetição clara"
    return {**result, "controls": control, "rank": rank, "verdict": verdict}


def run():
    raw = (OUT / "products.json").read_bytes()
    rows = json.loads(raw)
    prior = json.loads((ROOT / "watch/index.json").read_text())["records"]
    cases = []
    for tic in TICS:
        origin = next(
            r
            for r in prior
            if r["row"]["info"]["tic"] == tic and r["row"]["info"]["sector"] == 95
        )
        row = origin["row"]
        targets = [r for r in rows if r["info"]["tic"] == tic]
        by_sector = {r["info"]["sector"]: r for r in targets}
        if len(by_sector) != len(targets) or not set(by_sector) <= set(
            TRAIN[:-1] + TEST
        ):
            raise ValueError("Setor duplicado ou fora do protocolo")
        if tic != 317060587 and set(by_sector).intersection(EXTRA):
            raise ValueError("Setor adicional fora do protocolo")
        fit = {n: read_series(r, OUT) for n, r in by_sector.items() if n in TRAIN}
        fit[95] = read_series(row, ROOT / "watch")
        seed = origin["peaks"][0]
        result = refine(fit, seed)
        test = {n: read_series(r, OUT) for n, r in by_sector.items() if n in TEST}
        if any(
            a[0][0] <= b[0][-1] and a[0][-1] >= b[0][0]
            for a in fit.values()
            for b in test.values()
        ):
            raise ValueError("Setores sobrepostos")
        check = verify(test, result["fixed"])
        print(
            tic, result["fixed"]["period"], check["verdict"], check["rank"], flush=True
        )
        cases.append(
            {
                "id": row["id"],
                "tic": str(tic),
                "reference": row["label"].get("name"),
                "initial": seed["period"],
                "fit": result,
                "test": check,
                "products": [
                    *targets,
                    {"id": row["id"], "info": row["info"], "sha256": row["sha256"]},
                ],
            }
        )
    return {
        "protocol": PROTOCOL,
        "manifest": hashlib.sha256(raw).hexdigest(),
        "fitSectors": TRAIN,
        "testSectors": TEST,
        "cases": cases,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--collect", action="store_true")
    if parser.parse_args().collect:
        collect()
    write(OUT / "report.json", run())
