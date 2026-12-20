"""Independent Kepler/TESS evaluation cohorts and pre-vetting DR25 measurements."""

import hashlib
import json
import random
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from .batch import CACHE, ROOT, collect, write
from .data import TARGETS, get, tap
from .tess import BASE, LIST, read_tess

OUT = Path("experiments/v2")
WORK = CACHE / "v2"
TCE = "kepid,tce_plnt_num,tce_period,tce_time0bk,tce_duration,tce_depth,tce_impact,tce_model_snr,tce_max_sngle_ev,tce_max_mult_ev,tce_bin_oedp_stat,tce_robstat,tce_mesmad,tce_chisqgof,tce_chisqgofdof,wst_depth,wst_depth_err,tce_dikco_msky,tce_dikco_msky_err,tce_ror,tce_sradius,tce_num_transits,dec"
KOI = "kepid,kepoi_name,koi_disposition,koi_fpflag_ss,koi_fpflag_nt,koi_tce_plnt_num,koi_tce_delivname,koi_period,koi_time0bk,koi_duration"
TOI = "tid,toi,tfopwg_disp,pl_tranmid,pl_orbper,pl_trandurh,pl_trandep,ra,dec"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def query(table, fields, where=""):
    path = WORK / (table + ".json")
    if not path.exists():
        columns = {
            r["column_name"]
            for r in tap(
                f"select column_name from TAP_SCHEMA.columns where table_name='{table}'"
            )
        }
        if not set(fields.split(",")) <= columns:
            raise ValueError(table)
        n = int(tap(f"select count(*) as n from {table} {where}")[0]["n"])
        rows = tap(f"select {fields} from {table} {where}")
        if not n or len(rows) != n:
            raise ValueError((table, len(rows), n))
        write(path, rows)
    return read(path)


def old_ids():
    return set(TARGETS) | {r["id"] for r in read(ROOT / "split.json")}


def kepler_plan():
    rows = read(CACHE / "koi.json")
    count = Counter(r["kepid"] for r in rows)
    rng = random.Random(731)
    old = old_ids()
    selected = []
    for disp in ("CONFIRMED", "FALSE POSITIVE"):
        pool = [
            r
            for r in rows
            if r["kepid"] not in old
            and count[r["kepid"]] == 1
            and r["koi_disposition"] == disp
            and 1 < float(r["koi_period"] or 0) < 15
            and 500 < float(r["koi_depth"] or 0) < 40000
            and 1 < float(r["koi_duration"] or 0) < 6
            and r["koi_time0bk"]
        ]
        for i, r in enumerate(rng.sample(pool, 100)):
            selected.append(
                {
                    "id": r["kepid"],
                    "group": "planet" if disp == "CONFIRMED" else "false",
                    "label": r,
                    "split": "train" if i < 55 else "validation" if i < 70 else "test",
                }
            )
    return selected


def tess_plan():
    index = CACHE / "s1.txt"
    if not index.exists():
        index.write_bytes(get(LIST).content)
    products = {
        int(t): name
        for name, t in re.findall(
            r"(tess\d+-s0001-(\d{16})-\d+-s_lc\.fits)", index.read_text()
        )
    }
    old = {x["info"]["tic"] for x in read(ROOT / "tess.json")}
    path = CACHE / "tois1.json"
    if not path.exists():
        rows = query(
            "toi",
            TOI,
            "where pl_orbper>1 and pl_orbper<12 and tfopwg_disp in ('FP','KP','CP','FA')",
        )
        write(path, [r for r in rows if int(r["tid"]) in products.keys() - old])
    rows = read(path)
    count = Counter(r["tid"] for r in rows)
    result = []
    for r in rows:
        tic = int(r["tid"])
        if (
            count[r["tid"]] != 1
            or tic in old
            or not r["pl_tranmid"]
            or not r["pl_trandurh"]
            or float(r["dec"]) >= 0
        ):
            continue
        label = dict(
            r,
            koi_period=r["pl_orbper"],
            koi_time0bk=float(r["pl_tranmid"]) - 2457000,
            koi_duration=r["pl_trandurh"],
        )
        result.append(
            {
                "id": f"TIC{tic}",
                "group": "planet" if r["tfopwg_disp"] in ("CP", "KP") else "false",
                "label": label,
                "url": BASE + products[tic],
                "split": "external",
            }
        )
    return result


def download(row):
    if row["split"] != "external":
        return collect(row, output=WORK)
    path = WORK / (row["id"] + ".fits")
    try:
        if not path.exists():
            path.write_bytes(get(row["url"]).content)
        info, t, f, e = read_tess(path.read_bytes(), int(row["id"][3:]))
        info.update(
            url=row["url"],
            collected=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
        )
        out = WORK / "curves" / (row["id"] + ".npz")
        np.savez_compressed(out, time=t, flux=f, error=e)
        return dict(
            **row, info=info, sha256=hashlib.sha256(out.read_bytes()).hexdigest()
        )
    except (OSError, ValueError, KeyError) as exc:
        return dict(**row, failure=str(exc))


def run():
    (WORK / "curves").mkdir(parents=True, exist_ok=True)
    (CACHE / "q2").mkdir(exist_ok=True)
    plan = OUT / "split.json"
    if not plan.exists():
        write(plan, tess_plan() + kepler_plan())
    with ThreadPoolExecutor(4) as pool:
        rows = []
        for i, row in enumerate(pool.map(download, read(plan)), 1):
            rows.append(row)
            if i % 25 == 0:
                print(i, sum("failure" in x for x in rows), flush=True)
                write(WORK / "progress.json", rows)
    write(OUT / "observations.json", rows)


if __name__ == "__main__":
    run()
