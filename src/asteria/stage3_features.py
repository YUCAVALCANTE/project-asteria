"""Fold blind peaks before associating them with external ephemerides."""

from concurrent.futures import ProcessPoolExecutor

import numpy as np

from .batch import ROOT, write
from .physics import Orbit
from .research import load_curve, matched, records
from .search import prepare, search, views
from .stage3_data import OUT, WORK, read


def bin_tess(curve):
    t, f, e, _ = curve
    # 15 consecutive 2-minute exposures at most, with no bridging of gaps.
    start = np.r_[0, np.flatnonzero(np.diff(t) > 3 / 1440) + 1]
    groups = np.concatenate(
        [
            np.arange(i, j, 15)
            for i, j in zip(start, np.r_[start[1:], len(t)], strict=True)
        ]
    )
    n = np.diff(np.r_[groups, len(t)])
    valid = n >= 10
    mean = lambda x: (np.add.reduceat(x, groups) / n)[valid]
    return (
        mean(t),
        mean(f),
        mean(e**2) ** 0.5 / n[valid] ** 0.5,
        np.ones(valid.sum(), dtype=bool),
    )


def injection(curve, star, index):
    rng = np.random.default_rng([731, int(star), index])
    t, f, e, m = curve
    p = rng.uniform(2, 12)
    epoch = t[0] + rng.uniform(0, p)
    radius = rng.uniform(2, 8)
    if index % 2 == 0:
        orbit = Orbit(radius, p, 90, epoch)
        model = orbit.flux(t, 0.02043359821692)
        duration = orbit.duration
        kind = "injected"
    else:
        # Diagnostic only: repeated abrupt sensitivity loss with exponential recovery.
        tau = rng.uniform(0.025, 0.09)
        duration = 2 * tau
        age = (t - epoch + 0.5 * tau) % p
        model = 1 - (radius / 109) ** 2 * np.exp(-age / tau)
        kind = "artifact"
    truth = {
        "koi_period": p,
        "koi_time0bk": epoch,
        "koi_duration": duration * 24,
        "depth_scale": (radius / 109) ** 2,
    }
    return (t, f * model, e, m), kind, truth


def encode(curve, peak):
    t, y, _ = prepare(*curve)
    g, l = views(t, y, peak)
    depth = max(peak["depth"], 1e-8)
    attrs = [
        depth,
        peak["duration"],
        peak["snr"],
        (peak["odd_even"] or 0) / depth,
        (peak["secondary"] or 0) / depth,
        np.median(np.abs(y - 1)) / depth,
        peak["duration"] / peak["period"] ** (1 / 3),
    ]
    return g, l, np.array(attrs)


def worker(task):
    row, archive, index = task
    target = row["id"]
    curve = load_curve(target, row["sha256"], ROOT if archive else WORK)
    if row["split"] == "external":
        curve = bin_tess(curve)
    group, label = row["group"], row["label"]
    key = target
    if index is not None:
        curve, group, label = injection(curve, target, index)
        key += f"-{index}"
    dest = WORK / "features" / (key + ".npz")
    if archive and index is None:
        peaks = read(ROOT / "detections.json")[target]["peaks"]
    else:
        peaks = search(*curve)
    signal = {
        "id": target,
        "key": key,
        "group": group,
        "split": row["split"],
        "peaks": peaks,
    }
    if not peaks:
        return dict(**signal, rank=None)
    # First peak is always retained for end-to-end evaluation.
    rank = next(
        (
            i + 1
            for i, p in enumerate(peaks)
            if matched({"label": label, "info": row["info"]}, p)
        ),
        None,
    )
    top = encode(curve, peaks[0])
    associated = encode(curve, peaks[rank - 1]) if rank and rank != 1 else top
    np.savez_compressed(
        dest,
        g=top[0],
        l=top[1],
        x=top[2],
        ag=associated[0],
        al=associated[1],
        ax=associated[2],
    )
    return dict(**signal, rank=rank)


def run():
    (WORK / "features").mkdir(parents=True, exist_ok=True)
    tasks = []
    for row in records():
        if row["group"] == "control":
            tasks.extend((row, True, i) for i in range(4))
        elif row["split"] in ("train", "validation"):
            tasks.append((row, True, None))
    tasks.extend(
        (row, False, None) for row in read(OUT / "observations.json") if "info" in row
    )
    with ProcessPoolExecutor(3) as pool:
        rows = []
        for n, item in enumerate(pool.map(worker, tasks), 1):
            rows.append(item)
            if n % 50 == 0:
                print(n, flush=True)
                write(WORK / "folds.json", rows)
    write(OUT / "search.json", rows)
    pack(rows)


def pack(rows):
    arrays = {}
    for row in rows:
        key = row["key"]
        with np.load(WORK / "features" / (key + ".npz")) as file:
            for field in file.files:
                arrays[key + "_" + field] = file[field]
    np.savez_compressed(OUT / "folds.npz", **arrays)


if __name__ == "__main__":
    run()
