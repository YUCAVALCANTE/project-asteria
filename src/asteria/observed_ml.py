"""Train only on event-matched Kepler observations, then evaluate frozen models."""

import copy
import hashlib
import json
from pathlib import Path

import joblib
import numpy as np
import torch
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    precision_recall_curve,
)
from torch import nn

from .batch import ROOT, write
from .models import CNN
from .research import load_curve, matched, records, tensor_input

NAMES = ("BLS", "RF", "CNN")
MODELS = Path("runs/kepler-v1")


def make(rows, det, split):
    examples = []
    for row in rows:
        if row["split"] != split or row["group"] not in ("planet", "false"):
            continue
        target = row["id"]
        peak = next((p for p in det[target]["peaks"] if matched(row, p)), None)
        if peak:
            examples.append(
                (
                    *tensor_input(load_curve(target, row["sha256"]), peak),
                    float(row["group"] == "planet"),
                    target,
                )
            )
    if {r[3] for r in examples} != {0.0, 1.0}:
        raise ValueError(f"Classes insuficientes: {split}")
    x, g, l, y, ids = zip(*examples, strict=True)
    return (
        np.array(x),
        torch.tensor(np.array(g)),
        torch.tensor(np.array(l)),
        torch.tensor(y),
        ids,
    )


def fit(train, val):
    x, g, l, y, _ = train
    _, gv, lv, yv, _ = val
    forest = RandomForestClassifier(
        n_estimators=200, min_samples_leaf=2, class_weight="balanced", random_state=42
    ).fit(x, y.numpy())
    net = CNN()
    optimizer = torch.optim.AdamW(net.parameters(), lr=0.001)
    loss = nn.BCEWithLogitsLoss()
    best = float("inf")
    for epoch in range(50):
        net.train()
        for idx in torch.randperm(len(y)).split(32):
            optimizer.zero_grad()
            loss(net(g[idx], l[idx]), y[idx]).backward()
            optimizer.step()
        net.eval()
        with torch.no_grad():
            value = loss(net(gv, lv), yv).item()
        if value < best:
            best, state, at = value, copy.deepcopy(net.state_dict()), epoch
        elif epoch - at >= 7:
            break
    net.load_state_dict(state)
    return forest, net, at + 1


@torch.no_grad()
def scores(models, x, g, l):
    forest, net = models
    return {
        "BLS": x[:, 4],
        "RF": forest.predict_proba(x)[:, 1],
        "CNN": net(g, l).sigmoid().numpy(),
    }


def evaluate(models, batch, thresholds=None):
    x, g, l, y, ids = batch
    y = y.numpy()
    summary = {"n": len(y), "positive": int(y.sum()), "ids": ids}
    for k, s in scores(models, x, g, l).items():
        precision, recall, cut = precision_recall_curve(y, s)
        f1 = 2 * precision * recall / (precision + recall + 1e-12)
        threshold = thresholds[k] if thresholds else float(cut[f1[:-1].argmax()])
        tn, fp, fn, tp = map(
            int, confusion_matrix(y, s >= threshold, labels=[0, 1]).ravel()
        )
        summary[k] = {
            "threshold": threshold,
            "ap": float(average_precision_score(y, s)),
            "tp": tp,
            "fp": fp,
            "tn": tn,
            "fn": fn,
            "precision": tp / max(1, tp + fp),
            "recall": tp / (tp + fn),
            "brier": None if k == "BLS" else float(brier_score_loss(y, s)),
            "pr": [precision.tolist(), recall.tolist()],
        }
    return summary


def run():
    torch.manual_seed(42)
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    rows = records()
    det = json.loads((ROOT / "detections.json").read_text())
    if len({r["id"] for r in rows}) != len(rows) or any(
        det[r["id"]]["sha256"] != r["sha256"] for r in rows
    ):
        raise ValueError("Conjunto inconsistente")
    train, val = [make(rows, det, s) for s in ("train", "validation")]
    print("matched", len(train[3]), len(val[3]), flush=True)
    forest, net, epoch = fit(train, val)
    models = forest, net
    MODELS.mkdir(exist_ok=True, parents=True)
    joblib.dump(forest, MODELS / "rf.joblib")
    torch.save(net.state_dict(), MODELS / "cnn.pt")
    validation = evaluate(models, val)
    cuts = {k: validation[k]["threshold"] for k in NAMES}
    frozen = {
        "epoch": epoch,
        "seed": 42,
        "version": "kepler-v1",
        "train_ids": train[-1],
        "validation": validation,
        "thresholds": cuts,
        "hashes": {
            p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in [MODELS / "rf.joblib", MODELS / "cnn.pt"]
        },
    }
    write(MODELS / "frozen.json", frozen)
    test = make(rows, det, "test")
    result = evaluate(models, test, cuts)
    print(
        "test",
        result["n"],
        result["positive"],
        [(k, result[k]["tp"], result[k]["fp"]) for k in NAMES],
        flush=True,
    )
    items = []
    # Score the strongest blind peak regardless of its catalog match.
    for row in rows:
        target = row["id"]
        peaks = det[target]["peaks"]
        if not peaks:
            raise ValueError(f"Sem picos: {target}")
        rank = None
        if row["group"] in ("planet", "false"):
            rank = next((i + 1 for i, p in enumerate(peaks) if matched(row, p)), None)
        attrs, g, l = tensor_input(load_curve(target, row["sha256"]), peaks[0])
        predictions = scores(
            models, np.array([attrs]), torch.tensor(g[None]), torch.tensor(l[None])
        )
        items.append(
            {
                "id": target,
                "rank": rank,
                "score": {k: float(v[0]) for k, v in predictions.items()},
            }
        )
    write(ROOT / "scores.json", dict(**frozen, test=result, items=items))


if __name__ == "__main__":
    run()
