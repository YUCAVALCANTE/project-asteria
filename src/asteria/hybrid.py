"""Compare matched-event classifiers and the actual highest blind peak separately."""

import hashlib
from pathlib import Path

import joblib
import numpy as np
import torch
from sklearn.ensemble import ExtraTreesClassifier
from torch import nn

from .batch import write
from .stage3_data import OUT, WORK, read
from .vetting import cutoff, metrics

PUBLIC = Path("web/public/stage3.json")
REAL = ("planet", "false")
ART = ("injected", "artifact")


def load(rows, associated):
    prefix = "a" if associated else ""
    inputs = []
    with np.load(OUT / "folds.npz") as archive:
        cache = {
            row["key"]: [
                archive[row["key"] + "_" + prefix + k] for k in ("g", "l", "x")
            ]
            for row in rows
        }
    for row in rows:
        g, local, x = cache[row["key"]]
        # Coarsen the sparse global view with coverage-weighted binning.
        pairs = g[:, :2000].reshape(2, 200, 10).sum(-1)
        global_view = np.stack([pairs[0] / pairs[1].clip(1), pairs[1] / 10])
        x = np.sign(x) * np.log1p(abs(x) * [1e6, 24, 1, 1, 1, 1, 1])
        inputs.append(
            (
                global_view.clip(-4, 4),
                local.clip(-4, 4),
                x,
                row["group"] in ("planet", "injected"),
            )
        )
    return tuple(
        torch.tensor(np.array(v), dtype=torch.float32)
        for v in zip(*inputs, strict=True)
    )


def arm():
    return nn.Sequential(
        nn.Conv1d(2, 12, 5, padding=2),
        nn.ReLU(),
        nn.MaxPool1d(2),
        nn.Conv1d(12, 24, 5, padding=2),
        nn.ReLU(),
        nn.AdaptiveAvgPool1d(6),
        nn.Flatten(),
    )


class Classifier(nn.Module):
    def __init__(self, attrs):
        super().__init__()
        self.g, self.l = arm(), arm()
        self.register_buffer("mean", attrs.mean(0))
        self.register_buffer("scale", attrs.std(0).clamp(min=0.01))
        self.head = nn.Sequential(
            nn.Linear(295, 48), nn.ReLU(), nn.Dropout(0.2), nn.Linear(48, 1)
        )

    def forward(self, g, l, x):
        return self.head(
            torch.cat(
                [self.g(g), self.l(l), ((x - self.mean) / self.scale).clamp(-5, 5)], 1
            )
        ).flatten()


def fit(train, val):
    torch.manual_seed(731)
    net = Classifier(train[2])
    opt = torch.optim.AdamW(net.parameters(), lr=0.002)
    loss = nn.BCEWithLogitsLoss()
    best = float("inf")
    for step in range(180):
        net.train()
        idx = torch.randint(len(train[-1]), (32,))
        opt.zero_grad()
        cost = loss(net(*(v[idx] for v in train[:-1])), train[-1][idx])
        cost.backward()
        opt.step()
        if step % 6 == 5:
            net.eval()
            with torch.no_grad():
                value = loss(net(*val[:-1]), val[-1]).item()
            if value < best:
                best, at = value, step + 1
                state = {k: v.clone() for k, v in net.state_dict().items()}
    net.load_state_dict(state)
    net.eval()
    return net, at


@torch.no_grad()
def predict(models, batch):
    g, l, x, _ = batch
    forest, real, hybrid = models
    return {
        "RF": forest.predict_proba(x.numpy())[:, 1],
        "M2": real(g, l, x).sigmoid().numpy(),
        "M3": hybrid(g, l, x).sigmoid().numpy(),
    }


def evaluate(rows, models, cuts):
    linked = [r for r in rows if r["rank"]]
    batch = load(linked, True)
    linked_scores = predict(models, batch)
    y = batch[-1].numpy().astype(bool)
    result = {name: metrics(y, s, cuts[name]) for name, s in linked_scores.items()}
    primary = load(rows, False)
    scores = predict(models, primary)
    truth = primary[-1].numpy().astype(bool)
    correct = np.array([r["rank"] == 1 for r in rows])
    for name, v in scores.items():
        pos = v >= cuts[name]
        result[name].update(
            topAccepted=int((pos & correct & truth).sum()),
            topFalse=int((pos & ~truth).sum()),
            wrongPeak=int((pos & truth & ~correct).sum()),
        )
    return {
        "n": len(rows),
        "matched": len(linked),
        "positive": int(truth.sum()),
        "positiveMatched": int(y.sum()),
        "models": result,
        "cases": [
            {
                "key": r["key"],
                "id": r["id"],
                "group": r["group"],
                "rank": r["rank"],
                "period": r["peaks"][0]["period"],
                "scores": {name: float(v[i]) for name, v in scores.items()},
            }
            for i, r in enumerate(rows)
        ],
    }


def run():
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    rows = read(OUT / "search.json")
    seen = {}
    for row in rows:
        if seen.setdefault(row["id"], row["split"]) != row["split"]:
            raise ValueError("Estrela em duas divisões")

    def subset(split, groups=REAL):
        return [r for r in rows if r["split"] == split and r["group"] in groups]

    tr = [r for r in subset("train") if r["rank"]]
    aug = [r for r in subset("train", ART) if r["rank"]]
    va = [r for r in subset("validation") if r["rank"]]
    train, val = load(tr, True), load(va, True)
    forest = ExtraTreesClassifier(
        n_estimators=300, min_samples_leaf=3, class_weight="balanced", random_state=731
    )
    forest.fit(train[2].numpy(), train[-1].numpy())
    real, i = fit(train, val)
    mixed, j = fit(load(tr + aug, True), val)
    models = forest, real, mixed
    cuts = {
        k: cutoff(val[-1].numpy().astype(bool), s)
        for k, s in predict(models, val).items()
    }
    joblib.dump(forest, WORK / "trees.joblib")
    for name, model in [("M2", real), ("M3", mixed)]:
        torch.save(model.state_dict(), WORK / (name + ".pt"))
    lock = {
        "thresholds": cuts,
        "updates": [i, j],
        "training": len(tr),
        "validation": len(va),
        "injected": sum(r["group"] == "injected" for r in aug),
        "artifacts": sum(r["group"] == "artifact" for r in aug),
        "sha256": {
            name: hashlib.sha256((WORK / name).read_bytes()).hexdigest()
            for name in (
                "M2.pt",
                "M3.pt",
                "trees.joblib",
                "vetting.joblib",
                "impulse.joblib",
            )
        },
    }
    write(OUT / "hybrid-lock.json", lock)
    report = {
        "version": "v2.0",
        "impulse": read(OUT / "impulses.json"),
        "catalog": read(OUT / "vetting.json"),
        "fit": lock,
    }
    for key, group in [
        ("kepler", subset("test")),
        ("tess", subset("external")),
        ("stress", subset("test", ART)),
    ]:
        report[key] = evaluate(group, models, cuts)
        print(
            key, len(group), report[key]["matched"], report[key]["models"], flush=True
        )
    write(PUBLIC, report)


if __name__ == "__main__":
    run()
