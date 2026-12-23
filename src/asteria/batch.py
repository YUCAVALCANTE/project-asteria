"""Bounded real-data cohort. Split before downloading or searching."""

import hashlib
import json
import random
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from .data import BASE, TARGETS, get, read_fits, tap

CACHE = Path("cache")
ROOT = Path("web/public/research")
KOI_FIELDS = "kepid,kepoi_name,kepler_name,koi_disposition,koi_period,koi_time0bk,koi_duration,koi_depth,koi_fpflag_ss,koi_fpflag_co,koi_fpflag_nt"
CLASSES = {"CONFIRMED": "planet", "FALSE POSITIVE": "false"}


def write(path, data, indent=1):
    path.parent.mkdir(exist_ok=True, parents=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(
            data,
            ensure_ascii=True,
            allow_nan=False,
            indent=indent,
            separators=None if indent else (",", ":"),
        )
    )
    tmp.replace(path)


def cohort():
    path = CACHE / "koi.json"
    if not path.exists():
        schema = {
            r["column_name"]
            for r in tap(
                "select column_name from TAP_SCHEMA.columns where table_name='Q1_Q17_DR25_KOI'"
            )
        }
        if not set(KOI_FIELDS.split(",")) <= schema:
            raise ValueError("Esquema KOI incompatível")
        write(
            path, tap("select " + KOI_FIELDS + " from Q1_Q17_DR25_KOI order by kepid")
        )
    rows = json.loads(path.read_text())
    if len(rows) != 8054:
        raise ValueError("Contagem DR25 divergente")
    count = Counter(k["kepid"] for k in rows)
    index = CACHE / "kic.txt"
    if not index.exists():
        index.write_bytes(get(BASE + "0081/").content)
    pools = {"planet": [], "false": [], "control": []}
    for row in rows:
        k = row["kepid"]
        if (
            k not in TARGETS
            and count[k] == 1
            and row["koi_disposition"] in CLASSES
            and 1 < float(row["koi_period"] or 0) < 15
            and 500 < float(row["koi_depth"] or 0) < 40000
            and 1 < float(row["koi_duration"] or 0) < 6
            and row["koi_time0bk"]
        ):
            pools[CLASSES[row["koi_disposition"]]].append(row)
    for k in sorted(set(re.findall(r'href="(0081\d{5})/"', index.read_text()))):
        if str(int(k)) not in count and str(int(k)) not in TARGETS:
            pools["control"].append({"kepid": str(int(k))})
    rng = random.Random(42)
    selected = []
    for group, pool in pools.items():
        n = 40 if group == "control" else 120
        for i, row in enumerate(rng.sample(pool, n)):
            selected.append(
                {
                    "id": row["kepid"],
                    "group": group,
                    "label": row,
                    "split": "train"
                    if i < n * 0.7
                    else "validation"
                    if i < n * 0.85
                    else "test",
                }
            )
    return selected


def collect(row, output=ROOT):
    target = row["id"]
    kid = target.zfill(9)
    url = BASE + f"{kid[:4]}/{kid}/kplr{kid}-2009259160929_llc.fits"
    root = CACHE / "q2"
    path = root / f"{kid}.fits"
    try:
        if not path.exists():
            response = get(url)
            tmp = path.with_suffix(".part")
            tmp.write_bytes(response.content)
            tmp.replace(path)
        info, data = read_fits(path, int(target))
        if (
            info["quarter"] != 2
            or info["BJDREFI"] != 2454833
            or info["BJDREFF"] != 0
            or info["usable"] < 1000
        ):
            raise ValueError("Cobertura ou referência inválida")
        info.update(
            url=url,
            collected=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
            raw_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
        )
        return save(
            row,
            info,
            data["time"][data["mask"]],
            data["flux"][data["mask"]],
            data["error"][data["mask"]],
            output,
        )
    except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
        return dict(**row, url=url, failure=str(exc)[:200])


def save(row, info, t, f, e, output=ROOT):
    out = output / "curves" / (row["id"] + ".npz")
    np.savez_compressed(out, time=t, flux=f.astype("f4"), error=e.astype("f4"))
    return dict(**row, info=info, sha256=hashlib.sha256(out.read_bytes()).hexdigest())


def run():
    (CACHE / "q2").mkdir(exist_ok=True, parents=True)
    (ROOT / "curves").mkdir(exist_ok=True, parents=True)
    plan = cohort()
    write(ROOT / "split.json", plan)
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = []
        for i, row in enumerate(pool.map(collect, plan), 1):
            rows.append(row)
            if i % 10 == 0:
                write(CACHE / "progress.json", rows)
                print(i, sum("failure" in x for x in rows), flush=True)
    write(ROOT / "kepler.json", rows)


if __name__ == "__main__":
    run()
