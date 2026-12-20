"""Smoke training on fictional stars. No claims of transfer to Kepler."""

import copy
import json
from pathlib import Path

import numpy as np
import torch
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    precision_recall_curve,
)
from torch import nn

from .lab import evaluate, simulate
from .search import prepare, search, views


def split(ids, seed):
    unique = np.random.default_rng(seed).permutation(sorted(set(ids)))
    a, b = int(0.7 * len(unique)), int(0.85 * len(unique))
    return {
        k: list(map(int, v))
        for k, v in zip(("train", "validation", "test"), np.split(unique, [a, b]))
    }


def branch():
    layers = []
    for i, j in [(2, 16), (16, 32), (32, 64)]:
        layers.extend([nn.Conv1d(i, j, 5, padding=2), nn.ReLU(), nn.MaxPool1d(2)])
    return nn.Sequential(*layers, nn.AdaptiveAvgPool1d(8), nn.Flatten())


class CNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.global_view, self.local_view = branch(), branch()
        self.head = nn.Sequential(
            nn.Linear(1024, 128), nn.ReLU(), nn.Dropout(0.2), nn.Linear(128, 1)
        )

    def forward(self, g, l):
        return self.head(
            torch.cat([self.global_view(g), self.local_view(l)], 1)
        ).squeeze(-1)


def sample(ids):
    rows = []
    for star in ids:
        rng = np.random.default_rng(star)
        period = rng.uniform(3, 14)
        for kind in ("control", "binary", "injection"):
            orbit, curve, *_ = simulate(
                seed=star,
                period=period,
                radius=rng.uniform(2.5, 5),
                inclination=70 if kind == "control" else 90,
            )
            t, f, _e, _m = curve
            if kind == "binary":
                from dataclasses import replace

                f *= 1 + 0.55 * (
                    replace(orbit, epoch=orbit.epoch + period / 2).flux(t) - 1
                )
            peaks = search(*curve)
            p = peaks[0]
            if (
                kind == "injection"
                and evaluate(orbit, curve, [p])["status"] != "Recuperado"
            ):
                continue
            t, y, _ = prepare(*curve)
            features = [p[k] for k in ("depth", "duration", "power", "odd_even", "snr")]
            rows.append((features, *views(t, y, p), float(kind == "injection")))
    x, g, l, y = [np.asarray(a, dtype=np.float32) for a in zip(*rows)]
    return x, torch.tensor(g), torch.tensor(l), torch.tensor(y)


def train(seed):
    torch.manual_seed(seed)
    torch.set_num_threads(2)
    root = Path("runs") / f"training-{seed}"
    root.mkdir(parents=True, exist_ok=True)
    groups = split(range(seed, seed + 60), seed)
    (root / "stars.json").write_text(json.dumps(groups))
    x, g, l, y = sample(groups["train"])
    xv, gv, lv, yv = sample(groups["validation"])
    forest = RandomForestClassifier(n_estimators=100, random_state=seed).fit(
        x, y.numpy()
    )
    net = CNN()
    loss = nn.BCEWithLogitsLoss()
    opt = torch.optim.AdamW(net.parameters(), lr=0.001)
    best = float("inf")
    for epoch in range(50):
        net.train()
        for idx in torch.randperm(len(y)).split(32):
            opt.zero_grad()
            loss(net(g[idx], l[idx]), y[idx]).backward()
            opt.step()
        net.eval()
        with torch.no_grad():
            value = loss(net(gv, lv), yv).item()
        if value < best:
            best, state, at = value, copy.deepcopy(net.state_dict()), epoch
        elif epoch - at >= 7:
            break
    net.load_state_dict(state)
    torch.save(state, root / "candidate.pt")
    import joblib

    joblib.dump(forest, root / "forest.joblib")
    report = {
        "population": "synthetic only",
        "seed": seed,
        "train": len(y),
        "validation": len(yv),
        "test": "reserved",
        "best_epoch": at + 1,
        "positive_validation": int(yv.sum()),
    }
    for name, score in [
        ("BLS", xv[:, -1]),
        ("RF", forest.predict_proba(xv)[:, 1]),
        ("CNN", net(gv, lv).sigmoid().detach().numpy()),
    ]:
        precision, recall, threshold = precision_recall_curve(yv.numpy(), score)
        f1 = 2 * precision * recall / (precision + recall + 1e-10)
        report[name] = {
            "ap": float(average_precision_score(yv.numpy(), score)),
            "threshold": float(threshold[f1[:-1].argmax()]),
            "brier": None
            if name == "BLS"
            else float(brier_score_loss(yv.numpy(), score)),
            "precision": precision.tolist(),
            "recall": recall.tolist(),
        }
    (root / "validation.json").write_text(json.dumps(report, indent=2))
    print(root / "validation.json")
