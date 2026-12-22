"""17.1: out-of-star reconstruction of contiguous TESS windows. No labels."""

import hashlib
import itertools
from collections import defaultdict

import numpy as np
import torch
from torch import nn

from .batch import write
from .monitor import OUT, read
from .research import load_curve

WIDTH = 31
STRIDE = 5
GROUPS = 5
SEED = 1701
LIMIT = 12.0


def group(tic):
    return int(hashlib.sha256(str(tic).encode()).hexdigest(), 16) % GROUPS


def windows(t, f, e):
    # No interpolation. Reject any window containing nonpositive flux or a missing cadence.
    if len(t) < WIDTH:
        return None
    adjacent = (np.diff(t) * 1440 <= 3) & (np.diff(t) * 1440 >= 1)
    breaks = np.r_[0, np.flatnonzero(~adjacent) + 1, len(t)]
    indexes = np.concatenate(
        [np.arange(a, b - WIDTH + 1, STRIDE) for a, b in itertools.pairwise(breaks)]
    )
    chunks = np.lib.stride_tricks.sliding_window_view(f, WIDTH)[indexes]
    valid = np.all(chunks > 0, axis=1)
    if not valid.any():
        return None
    diffs = np.diff(f)[adjacent]
    sigma = max(
        float(np.median(e)),
        float(np.median(abs(diffs - np.median(diffs))) * 1.4826 / np.sqrt(2)),
    )
    chunks = chunks[valid]
    observed = chunks - np.median(chunks, axis=1, keepdims=True)
    return {
        "start": indexes[valid],
        "observed": observed,
        "sigma": sigma,
        "x": np.clip(observed / sigma, -LIMIT, LIMIT).astype("f4"),
    }


def fit(x, fold):
    torch.manual_seed(SEED + fold)
    net = nn.Sequential(
        nn.Linear(WIDTH, 20),
        nn.GELU(),
        nn.Linear(20, 5),
        nn.Linear(5, 20),
        nn.GELU(),
        nn.Linear(20, WIDTH),
    )
    optimizer = torch.optim.AdamW(net.parameters(), lr=0.003)
    for _ in range(400):
        batch = x[torch.randint(len(x), (128,))]
        optimizer.zero_grad()
        loss = nn.functional.smooth_l1_loss(net(batch), batch)
        loss.backward()
        optimizer.step()
    return net.eval()


@torch.no_grad()
def errors(net, x):
    predicted = net(x)
    return torch.mean((predicted - x) ** 2, dim=1).sqrt().numpy(), predicted.numpy()


def sample(groups, folds):
    # Give each training star the same number of windows regardless of its sector count.
    rows = []
    for k in folds:
        stars = defaultdict(list)
        for r, w in groups[k]:
            stars[r["tic"]].append(w["x"])
        for tic in sorted(stars):
            x = np.concatenate(stars[tic])
            rows.append(x[np.linspace(0, len(x) - 1, 512, dtype=int)])
    return torch.from_numpy(np.concatenate(rows))


def inspect(row, w, net, scale):
    loss, pred = errors(net, torch.from_numpy(w["x"]))
    events = []
    for idx in np.argsort(-loss, kind="stable"):
        start = int(w["start"][idx])
        if any(abs(start - v["index"]) < WIDTH for v in events):
            continue
        raw = w["observed"][idx]
        peak = int(np.argmax(abs(raw)))
        outside = np.sign(raw[peak]) * raw >= 4 * w["sigma"]
        streak = max(
            (
                len(s)
                for s in np.split(
                    np.flatnonzero(outside),
                    np.where(np.diff(np.flatnonzero(outside)) > 1)[0] + 1,
                )
                if peak in s
            ),
            default=0,
        )
        events.append(
            {
                "index": start,
                "score": float(loss[idx] / scale),
                "error": float(loss[idx]),
                "peak": peak,
                "streak": streak,
                "clipped": int(np.sum(abs(raw) > LIMIT * w["sigma"])),
                "time": w["time"][start : start + WIDTH].tolist(),
                "flux": (raw * 1e6).round(4).tolist(),
                "prediction": (pred[idx].astype(float) * w["sigma"] * 1e6)
                .round(4)
                .tolist(),
            }
        )
        if len(events) == 3:
            break
    return row | {"noise": w["sigma"] * 1e6, "count": len(loss), "events": events}


def run(records, stamp):
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    groups = defaultdict(list)
    result = {
        "protocol": "17.1",
        "at": stamp,
        "seed": SEED,
        "width": WIDTH,
        "stride": STRIDE,
        "limit": LIMIT,
        "torch": str(torch.__version__),
        "folds": [],
        "skipped": [],
        "items": [],
    }
    for item in sorted(records, key=lambda r: r["id"]):
        t, f, e, _ = load_curve(item["id"], item["sha256"], OUT)
        w = windows(t, f, e)
        row = {k: item[k] for k in ("id", "tic", "sector", "archive", "sha256", "url")}
        if w is None:
            result["skipped"].append(
                row | {"reason": "Sem 31 medições contínuas válidas"}
            )
            continue
        w["time"] = t
        fold = group(row["tic"])
        groups[fold].append((row | {"fold": fold}, w))
    if len(groups) != GROUPS:
        raise ValueError(
            "Grupos insuficientes para separar treino, calibração e avaliação"
        )
    for k in range(GROUPS):
        cal = (k + 1) % GROUPS
        train = sorted(set(groups) - {k, cal})
        net = fit(sample(groups, train), k)
        validation, _ = errors(net, sample(groups, [cal]))
        scale = float(np.quantile(validation, 0.99))
        if not np.isfinite(scale) or scale <= 0:
            raise ValueError("Calibração inválida")
        result["folds"].append(
            {"test": k, "train": train, "calibration": cal, "p99": scale}
        )
        for row, w in groups[k]:
            result["items"].append(inspect(row, w, net, scale))
    result["items"].sort(key=lambda r: (-r["events"][0]["score"], r["id"]))
    write(OUT / "anomaly.json", result)
    print(
        "Anomalias",
        len(result["items"]),
        sum(r["count"] for r in result["items"]),
        "janelas",
    )


if __name__ == "__main__":
    snapshot = read(OUT / "pipeline.json")
    run(snapshot["records"], snapshot["at"])
