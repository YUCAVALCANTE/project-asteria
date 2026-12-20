"""Blind detection for the observed cohort. No catalog columns enter search()."""

import hashlib
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from .batch import ROOT, write
from .search import phase, prepare, search, views


def records():
    return [
        row
        for file in ("kepler.json", "tess.json")
        for row in json.loads((ROOT / file).read_text())
        if "failure" not in row
    ]


def load_curve(target, digest, root=ROOT):
    path = root / "curves" / (target + ".npz")
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Amostra alterada")
    with np.load(path) as data:
        t, f, e = [data[k].astype(float) for k in ("time", "flux", "error")]
    level = np.median(f)
    if not (
        level > 0
        and np.all(np.diff(t) > 0)
        and np.all(e > 0)
        and np.isfinite([t, f, e]).all()
    ):
        raise ValueError("Curva inválida")
    return t, f / level, e / level, np.ones(len(t), dtype=bool)


def detect(pair):
    target, digest = pair
    curve = load_curve(target, digest)
    peaks = search(*curve)
    return target, {"sha256": digest, "peaks": peaks}


def matched(row, peak):
    # Only for post-search event attribution, never provided to BLS or CNN.
    label = row["label"]
    period = float(label["koi_period"])
    duration = float(label["koi_duration"]) / 24
    delta = abs(peak["period"] / period - 1)
    return (
        peak["events"] >= 3
        and delta < 0.01
        and delta * row["info"]["span"] < duration
        and abs(phase(peak["epoch"], period, float(label["koi_time0bk"])))
        <= duration / 2
    )


def tensor_input(curve, peak):
    t, y, _ = prepare(*curve)
    attrs = [
        peak[k] or 0.0
        for k in ("depth", "duration", "power", "odd_even", "snr", "secondary")
    ]
    return attrs, *views(t, y, peak)


def run():
    pairs = [(row["id"], row["sha256"]) for row in records()]
    if len({t for t, _ in pairs}) != len(pairs):
        raise ValueError("Identificador repetido")
    with ProcessPoolExecutor(max_workers=3) as pool:
        results = {}
        for n, (target, item) in enumerate(pool.map(detect, pairs), 1):
            results[target] = item
            if n % 30 == 0:
                print(n, flush=True)
    write(ROOT / "detections.json", results)


def series(target):
    from pathlib import Path

    root = Path("web/dist/research")
    if not root.is_dir():
        root = ROOT
    if not isinstance(target, str):
        raise TypeError("Identificador inválido")
    if target.startswith("TIC") and "-S" in target:
        root = root / "watch"
        records = json.loads((root / "index.json").read_text())["records"]
        det = next(i["row"] for i in records if i["row"]["id"] == target)
    else:
        det = json.loads((root / "detections.json").read_text())[target]
    t, f, e, m = load_curve(target, det["sha256"], root)
    _, corrected, _ = prepare(t, f, e, m)
    return {
        "time": t.tolist(),
        "flux": np.round((f - 1) * 1e6, 3).tolist(),
        "corrected": np.round((corrected - 1) * 1e6, 3).tolist(),
        "error": np.round(e * 1e6, 3).tolist(),
        "sha256": det["sha256"],
    }


if __name__ == "__main__":
    run()
