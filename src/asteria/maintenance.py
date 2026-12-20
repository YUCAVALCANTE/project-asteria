"""Read-only checks and reviewable snapshot generation for all Kepler targets."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from . import catalog as planets
from .data import BASE, TARGETS, catalog, freeze, get, observations, pilot, read_fits
from .lab import execute, simulate


def audit(remote=False):
    planets.validate(json.loads(planets.PATH.read_text(encoding="utf-8")))
    total = 0
    for target in TARGETS:
        info, t, f, e = observations(target)
        if not (
            len(t) == len(f) == len(e) == info["usable"]
            and info["usable"] + info["rejected"] == info["read"]
            and info["quarter"] == 2
            and np.all(np.diff(t) > 0)
            and np.all(np.isfinite([t, f, e]))
            and np.all(e > 0)
            and info["BJDREFI"] == 2454833
            and info["BJDREFF"] == 0
            and info["TIMESYS"] == "TDB"
        ):
            raise ValueError(f"Série inválida: {target}")
        total += len(t)
        if remote:
            kid = target.zfill(9)
            url = BASE + f"{kid[:4]}/{kid}/kplr{kid}-2009259160929_llc.fits"
            raw = get(url).content
            hashes = [v for k, v in info["hashes"].items() if k.endswith(".fits")]
            if info["url"] != url or hashes != [hashlib.sha256(raw).hexdigest()]:
                raise ValueError(f"FITS mudou: {target}")
            with TemporaryDirectory() as directory:
                path = Path(directory) / "raw.fits"
                path.write_bytes(raw)
                meta, data = read_fits(path, int(target))
                if any(
                    meta[k] != info[k]
                    for k in ("gaps", "span", "usable", "quarter", "BJDREFI", "TIMESYS")
                ):
                    raise ValueError(f"Metadados alterados: {target}")
                for key, values in zip(
                    ("time", "flux", "error"), (t, f, e), strict=True
                ):
                    np.testing.assert_array_equal(values, data[key][data["mask"]])
    print(f"{len(TARGETS)} estrelas / {total} exposições válidas")


def canonical(data):
    return {
        k: sorted(json.dumps(row, sort_keys=True) for row in v) for k, v in data.items()
    }


def changes():
    snapshot = json.loads(planets.PATH.read_text(encoding="utf-8"))
    planets.validate(snapshot)
    fresh = planets.fetch()
    planets.validate(fresh)
    changed = ["PS"] if fresh["sha256"] != snapshot["sha256"] else []
    for target in TARGETS:
        info, *_ = observations(target)
        kid = target.zfill(9)
        if info["url"].split("/")[-1] not in get(BASE + f"{kid[:4]}/{kid}/").text:
            raise ValueError(f"Produto Q2 ausente: {target}")
        if canonical(info["catalog"]) != canonical(catalog(target)):
            changed.append(target)
    return changed


def process():
    # Run in an isolated checkout. Only validated artifacts leave the runner.
    snapshot = planets.fetch()
    planets.validate(snapshot)
    updated = []
    for target in TARGETS:
        old, *_ = observations(target)
        new = pilot(refresh=True, target=target)
        if (
            canonical(old["catalog"]) != canonical(new["catalog"])
            or old["hashes"].keys() != new["hashes"].keys()
        ):
            updated.append(target)
    freeze(updated)
    planets.update(snapshot)
    audit()
    for target in TARGETS:
        result, _ = execute(simulate(target=target, inject=False))
        print(target, result["peaks"][0]["period"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["audit", "remote", "check", "process"])
    action = parser.parse_args().action
    if action == "check":
        delta = changes()
        print("targets=" + ",".join(delta))
        print("changed=" + str(bool(delta)).lower())
    elif action == "process":
        process()
    else:
        audit(remote=action == "remote")
