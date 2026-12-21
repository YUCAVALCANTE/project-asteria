import hashlib
import json
from pathlib import Path

import numpy as np
import pytest

ROOT = Path("experiments/deep16")
DATA = Path("web/public/research/deep.json")


def test_locked_protocol():
    report = json.loads(DATA.read_bytes())
    lock = json.loads((ROOT / "lock.json").read_bytes())
    assert report == lock | {"kepler": report["kepler"], "tess": report["tess"]}
    assert (
        lock["folds"]
        == hashlib.sha256(Path("experiments/v2/folds.npz").read_bytes()).hexdigest()
    )
    ids = (
        lock["train"]
        + lock["validation"]
        + [c["id"] for m in ("kepler", "tess") for c in report[m]["cases"]]
    )
    assert len(ids) == len(set(ids)) == 296
    for name, runs in lock["runs"].items():
        assert [run["seed"] for run in runs] == [731, 732, 733]
        assert lock["validationMetrics"][name]["fp"] <= 1
        for run in runs:
            assert run["step"] == 6 * (np.argmin(run["loss"]) + 1)
            assert (
                hashlib.sha256((ROOT / run["file"]).read_bytes()).hexdigest()
                == run["sha256"]
            )


def test_reproduce_predictions():
    torch = pytest.importorskip("torch")
    from asteria import deep as d

    torch.set_num_threads(2)
    report = d.read(DATA)
    rows = d.read(d.OUT / "search.json")
    parts = d.partitions(rows)
    with pytest.raises(ValueError, match="repetida"):
        d.partitions([parts["train"][0], dict(parts["train"][0], split="test")])
    for split in ("train", "validation"):
        assert report[split] == [r["id"] for r in parts[split] if r["rank"]]
    models = {}
    for kind in d.KINDS:
        models[kind] = []
        for run in report["runs"][kind]:
            with np.load(ROOT / run["file"], allow_pickle=False) as f:
                model = d.Detector(kind, torch.zeros((2, 7)))
                model.load_state_dict({k: torch.tensor(f[k]) for k in f.files})
                models[kind].append(model.eval())
    baseline = d.read(d.PUBLIC)
    for mission, split in (("kepler", "test"), ("tess", "external")):
        result = d.assess(parts[split], baseline[mission], models, report["thresholds"])
        expected = report[mission]
        for kind, stats in result["models"].items():
            assert stats == pytest.approx(expected["models"][kind], abs=1e-6)
        for a, b in zip(result["cases"], expected["cases"], strict=True):
            assert a["id"] == b["id"]
            for group in ("blind", "linked"):
                for kind in d.KINDS:
                    if b[group][kind] is None:
                        assert a[group][kind] is None
                    else:
                        assert a[group][kind] == pytest.approx(b[group][kind], abs=1e-6)
