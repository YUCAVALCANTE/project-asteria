"""16.1: two locked CNN experiments on the real, star-disjoint stage 3 sample."""

import hashlib
from pathlib import Path

import numpy as np
import torch
from torch import nn

from .batch import write
from .hybrid import PUBLIC, REAL, load
from .stage3_data import OUT, read
from .vetting import cutoff, metrics

DEST = Path("runs/deep16")
SEEDS = (731, 732, 733)
KINDS = ("residual", "multiscale")


class Block(nn.Module):
    def __init__(self, kind):
        super().__init__()
        kernels = (3, 7, 15) if kind == "multiscale" else (5,)
        self.paths = nn.ModuleList(
            nn.Conv1d(12, 12 // len(kernels), k, padding=k // 2) for k in kernels
        )
        self.mix = nn.Sequential(nn.GELU(), nn.Conv1d(12, 12, 3, padding=1))
        self.skip = kind == "residual"

    def forward(self, x):
        z = self.mix(torch.cat([path(x) for path in self.paths], dim=1))
        return z + x if self.skip else z


def encoder(kind):
    return nn.Sequential(
        nn.Conv1d(2, 12, 5, padding=2),
        nn.GELU(),
        Block(kind),
        nn.GELU(),
        nn.MaxPool1d(2),
        Block(kind),
        nn.GELU(),
        nn.AdaptiveAvgPool1d(6),
        nn.Flatten(),
    )


class Detector(nn.Module):
    def __init__(self, kind, attrs):
        super().__init__()
        self.global_view = encoder(kind)
        self.local_view = encoder(kind)
        self.register_buffer("mean", attrs.mean(0))
        self.register_buffer("scale", attrs.std(0).clamp(min=0.01))
        self.head = nn.Sequential(
            nn.Linear(144 + attrs.shape[1], 48),
            nn.GELU(),
            nn.Dropout(0.2),
            nn.Linear(48, 1),
        )

    def forward(self, g, local, x):
        features = ((x - self.mean) / self.scale).clamp(-5, 5)
        return self.head(
            torch.cat([self.global_view(g), self.local_view(local), features], 1)
        ).flatten()


def fit(kind, seed, train, val):
    torch.manual_seed(seed)
    net = Detector(kind, train[2])
    opt = torch.optim.AdamW(net.parameters(), lr=0.002)
    criterion = nn.BCEWithLogitsLoss()
    losses = []
    best = float("inf")
    for step in range(1, 181):
        net.train()
        idx = torch.randint(len(train[-1]), (32,))
        opt.zero_grad()
        loss = criterion(net(*(v[idx] for v in train[:-1])), train[-1][idx])
        loss.backward()
        opt.step()
        if step % 6 == 0:
            net.eval()
            with torch.no_grad():
                value = criterion(net(*val[:-1]), val[-1]).item()
            losses.append(value)
            if value < best:
                best, at = value, step
                state = {k: v.clone() for k, v in net.state_dict().items()}
    net.load_state_dict(state)
    file = DEST / f"{kind}-{seed}.npz"
    np.savez_compressed(file, **{k: v.numpy() for k, v in state.items()})
    print(kind, seed, at, flush=True)
    return net.eval(), {
        "seed": seed,
        "step": at,
        "loss": losses,
        "file": file.name,
        "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
    }


@torch.no_grad()
def score(nets, batch):
    return np.mean(
        [net(*batch[:-1]).sigmoid().numpy() for net in nets], axis=0, dtype=np.float64
    )


def partitions(rows):
    groups = {s: [] for s in ("train", "validation", "test", "external")}
    seen = set()
    for r in rows:
        if r["group"] not in REAL:
            continue
        if r["id"] in seen:
            raise ValueError("Estrela repetida")
        seen.add(r["id"])
        groups[r["split"]].append(r)
    return groups


def assess(rows, baseline, models, thresholds):
    linked = [r for r in rows if r["rank"]]
    matched = load(linked, True)
    blind = load(rows, False)
    y = matched[-1].numpy().astype(bool)
    truth = blind[-1].numpy().astype(bool)
    right = np.array([r["rank"] == 1 for r in rows])
    if [(r["key"], r["rank"], r["group"]) for r in rows] != [
        (r["key"], r["rank"], r["group"]) for r in baseline["cases"]
    ]:
        raise ValueError("Amostra de referência divergente")
    result = {k: baseline[k] for k in ("n", "matched", "positive", "positiveMatched")}
    result["models"] = baseline["models"].copy()
    result["cases"] = [
        {k: r[k] for k in ("key", "id", "rank", "group")} | {"linked": {}, "blind": {}}
        for r in rows
    ]
    for name, nets in models.items():
        cut = thresholds[name]
        scores = score(nets, matched)
        first = score(nets, blind)
        positive = first >= cut
        result["models"][name] = metrics(y, scores, cut) | {
            "topAccepted": int((positive & truth & right).sum()),
            "topFalse": int((positive & ~truth).sum()),
            "wrongPeak": int((positive & truth & ~right).sum()),
        }
        by_key = {r["key"]: float(v) for r, v in zip(linked, scores, strict=True)}
        for case, v in zip(result["cases"], first, strict=True):
            case["blind"][name] = float(v)
            case["linked"][name] = by_key.get(case["key"])
    return result


def run():
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    DEST.mkdir(parents=True, exist_ok=True)
    parts = partitions(read(OUT / "search.json"))
    tr, va = ([r for r in parts[s] if r["rank"]] for s in ("train", "validation"))
    train, val = load(tr, True), load(va, True)
    report = {
        "protocol": "16.1",
        "torch": str(torch.__version__),
        "train": [r["id"] for r in tr],
        "validation": [r["id"] for r in va],
        "folds": hashlib.sha256((OUT / "folds.npz").read_bytes()).hexdigest(),
        "runs": {},
        "thresholds": {},
        "validationMetrics": {},
    }
    models = {}
    for kind in KINDS:
        models[kind], report["runs"][kind] = zip(
            *(fit(kind, s, train, val) for s in SEEDS), strict=True
        )
        pred = score(models[kind], val)
        y = val[-1].numpy().astype(bool)
        cut = cutoff(y, pred)
        report["thresholds"][kind] = cut
        report["validationMetrics"][kind] = metrics(y, pred, cut)
    write(DEST / "lock.json", report)
    baseline = read(PUBLIC)
    for key, split in (("kepler", "test"), ("tess", "external")):
        result = assess(parts[split], baseline[key], models, report["thresholds"])
        report[key] = result
        print(key, result["models"])
    write(DEST / "deep.json", report)


if __name__ == "__main__":
    run()
