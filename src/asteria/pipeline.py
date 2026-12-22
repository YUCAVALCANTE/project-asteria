"""Weekly shadow scores and monthly reproduction. No promotion of models."""

import argparse
import hashlib
import os
from pathlib import Path

import numpy as np
import torch

from . import anomaly, deep, investigations, literature, monitor, orbit_sync
from .batch import write
from .hybrid import features
from .monitor import OUT, now, read
from .research import load_curve
from .search import search
from .stage3_features import bin_tess, encode

WEIGHTS = Path("experiments/deep16")
PROTOCOL = "16.1a"


def restore(lock):
    result = {}
    for kind in deep.KINDS:
        models = []
        for entry in lock["runs"][kind]:
            path = WEIGHTS / entry["file"]
            if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
                raise ValueError("Pesos divergentes")
            net = deep.Detector(kind, torch.zeros((2, 7)))
            with np.load(path, allow_pickle=False) as f:
                net.load_state_dict({k: torch.tensor(f[k]) for k in f.files})
            models.append(net.eval())
        if len(models) != 3:
            raise ValueError("Conjunto incompleto")
        result[kind] = models
    return result


def products(index, follow):
    data = {i["row"]["id"]: i for i in index["records"]}
    for case in follow["cases"]:
        for r in case["products"]:
            if r["id"] in data and r["sha256"] != data[r["id"]]["row"]["sha256"]:
                raise ValueError("Dados de acompanhamento divergentes")
            data.setdefault(r["id"], {"row": r})
    return list(data.values())


def find(curve):
    if len(curve[0]) < 6:
        return None
    try:
        peaks = search(*curve)
    except ValueError as e:
        if str(e) != "Fluxo inválido":
            raise
        return None
    return peaks[0] if peaks else None


@torch.no_grad()
def analyze(item, curve, models, reference):
    r = item["row"]
    result = {
        "id": r["id"],
        "sha256": r["sha256"],
        "raw": r["info"]["raw_sha256"],
        "tic": r["info"]["tic"],
        "sector": r["info"]["sector"],
        "archive": "score" not in item,
        "url": r["info"]["url"],
    }
    if "score" in item:
        result["standard"] = {
            "period": item["peaks"][0]["period"],
            "scores": item["score"],
        }
    else:
        top = find(curve)
        if top:
            result["standard"] = {
                "period": top["period"],
                "scores": monitor.predict(reference, curve, top),
            }
    folded = bin_tess(curve)
    result["bins"] = len(folded[0])
    peak = find(folded)
    if peak is None:
        result["skip"] = "Sem pico válido após o agrupamento"
        return result
    batch = [
        torch.tensor(v[None], dtype=torch.float32)
        for v in features(*encode(folded, peak))
    ]
    if not all(torch.isfinite(v).all() for v in batch):
        raise ValueError("Entrada não finita")
    result["period"] = peak["period"]
    result["scores"] = {
        k: float(deep.score(nets, [*batch, None])[0]) for k, nets in models.items()
    }
    return result


def monthly(history, stamp):
    if any(h["at"][:7] == stamp[:7] for h in history):
        return history
    deep.run()
    d = read(deep.DEST / "deep.json")
    return [
        *history,
        {
            "at": stamp,
            "run": os.getenv("GITHUB_RUN_ID"),
            "folds": d["folds"],
            "torch": d["torch"],
            "thresholds": d["thresholds"],
            "validation": d["validationMetrics"],
            "tests": {
                m: {k: d[m]["models"][k] for k in deep.KINDS}
                for m in ("kepler", "tess")
            },
        },
    ]


def timeline_entry(stamp, records, history, pending):
    return {
        "at": stamp,
        "trigger": os.getenv("GITHUB_EVENT_NAME", "local"),
        "run": os.getenv("GITHUB_RUN_ID"),
        "processed": len(records),
        "scored": sum("scores" in r for r in records),
        "trained": any(h["at"] == stamp for h in history),
        "pending": len(pending),
    }


def run(retrain=False, *, pending_literature=False):
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    stamp = now()
    file = OUT / "pipeline.json"
    previous = read(file) if file.exists() else {}
    index = read(OUT / "index.json")
    items = products(index, read(OUT / "follow.json"))
    lock = read(WEIGHTS / "lock.json")
    models = restore(lock)
    reference = monitor.frozen()
    records = []
    for item in items:
        r = item["row"]
        curve = load_curve(r["id"], r["sha256"], OUT)
        records.append(analyze(item, curve, models, reference))
    anomaly.run(records, stamp)
    finish(index, items, records, stamp, lock, previous, retrain, pending_literature)


def finish(
    index,
    items,
    records,
    stamp,
    lock,
    previous,
    retrain=False,
    pending_literature=False,
):
    file = OUT / "pipeline.json"
    orbit_file = OUT / "orbits.json"
    gaia = orbit_sync.sync(
        items, read(orbit_file) if orbit_file.exists() else {}, stamp
    )
    history = previous.get("history", [])
    if retrain:
        history = monthly(history, stamp)
    if gaia["pending"]:
        print("::warning::Consultas Gaia pendentes", gaia["pending"])
    write(orbit_file, gaia)
    investigations.run()
    literature.run(pending_only=pending_literature)
    write(
        file,
        {
            "protocol": PROTOCOL,
            "at": stamp,
            "monitor": index["reports"][-1]["finished"],
            "thresholds": lock["thresholds"],
            "records": records,
            "history": history,
            "timeline": [
                *previous.get("timeline", []),
                timeline_entry(stamp, records, history, gaia["pending"]),
            ],
        },
    )
    print(
        "Curvas",
        len(records),
        "com redes",
        sum("scores" in x for x in records),
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--monthly", action="store_true")
    parser.add_argument("--pending-literature", action="store_true")
    options = parser.parse_args()
    run(options.monthly, pending_literature=options.pending_literature)
