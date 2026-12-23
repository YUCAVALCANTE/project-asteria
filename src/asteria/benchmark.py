"""Search known TESS candidates blindly and keep labelled examples for training.

The catalogue period never enters the search. Labels come from the TESS
follow-up group (TFOPWG), never from the predictions of this project.
"""

import hashlib
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from .batch import ROOT, write
from .data import get, tap
from .evidence import describe
from .expansion import ARCHIVE
from .known import period as number
from .monitor import now, predict, products, read
from .recovery import _state, load
from .search import phase, search
from .tess import BASE, LIST, read_tess

PROTOCOL = "22.2"
PATH = ROOT / "watch" / "benchmark.json"
RECENT = (95, 101, 107, 108, 109)
# Confirmed or previously known planets, refuted signals, and open candidates.
GROUPS = {
    "CP": "planet",
    "KP": "planet",
    "FP": "false",
    "FA": "false",
    "PC": "open",
    "APC": "open",
}
COLUMNS = (
    "tid,toi,tfopwg_disp,pl_orbper,pl_orbpererr1,pl_tranmid,pl_tranmiderr1,"
    "pl_trandurh,pl_trandep"
)


def position(tic):
    """Stable pseudo-random place of a star, the same in every future run."""
    return int(hashlib.sha256(f"22:{tic}".encode()).hexdigest()[:8], 16) / 16**8


def split(tic):
    place = position(tic)
    return "train" if place < 0.75 else "test"


def catalogue(rows):
    """Stars with a single listed signal that the monitor search could reach."""
    stars = {}
    for r in rows:
        stars.setdefault(int(r["tid"]), []).append(r)
    result = {}
    for tic, signals in stars.items():
        r = signals[0]
        orbit, middle, hours = (
            number(r[k]) for k in ("pl_orbper", "pl_tranmid", "pl_trandurh")
        )
        group = GROUPS.get(r["tfopwg_disp"])
        if len(signals) > 1 or not (group and orbit and middle and hours):
            continue
        if not 1 <= orbit <= 13:
            continue
        result[tic] = {
            "name": "TOI-" + r["toi"],
            "disposition": r["tfopwg_disp"],
            "group": group,
            "period": orbit,
            "periodError": number(r["pl_orbpererr1"]),
            "epoch": middle - 2457000,
            "epochError": number(r["pl_tranmiderr1"]),
            "hours": hours,
            "depth": number(r["pl_trandep"]),
        }
    return result


def matched(signal, peak, start, span):
    """Same period and, when the catalogue is precise enough, the same transit."""
    ratio = peak["period"] / signal["period"]
    width = signal["hours"] / 24
    if peak["events"] < 3 or abs(ratio - 1) >= 0.01:
        return False
    cycles = abs(start - signal["epoch"]) / signal["period"]
    if signal["periodError"] is None or signal["epochError"] is None:
        return True
    drift = float(np.hypot(signal["epochError"], cycles * signal["periodError"]))
    if drift > width / 2:
        return True
    offset = abs(phase(peak["epoch"], signal["period"], signal["epoch"]))
    return offset <= width / 2 + 2 * drift


def examine(job):
    """Download up to two sectors of a star and run the monitor search on them."""
    tic, signal, files = job
    rows = []
    for sector, name in files:
        raw = get(BASE + name).content
        info, t, f, e = read_tess(raw, tic, sector)
        level = np.median(f)
        if level <= 0:
            continue
        curve = (t, f / level, e / level, np.ones(len(t), dtype=bool))
        try:
            peaks = search(*curve)
        except ValueError as exc:
            if str(exc) != "Fluxo inválido":
                raise
            continue
        if not peaks:
            continue
        found = [matched(signal, p, t[0], info["span"]) for p in peaks]
        rank = found.index(True) + 1 if any(found) else None
        ratios = [p["period"] / signal["period"] for p in peaks]
        row = {"id": f"TIC{tic}-S{sector}", "sha256": info["raw_sha256"], "info": info}
        rows.append(
            {
                "sector": sector,
                "url": BASE + name,
                "rank": rank,
                "multiple": rank is None
                and any(abs(r / f - 1) < 0.01 for r in ratios for f in (0.5, 2)),
                "covered": info["span"] >= 2 * signal["period"],
                "legacy": predict(_state["models"], curve, peaks[rank - 1])
                if rank
                else None,
                "evidence": describe(row, curve, peaks),
            }
        )
    return {"sectors": rows}


def attempt(job):
    try:
        return examine(job)
    except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
        return {"failure": type(exc).__name__}


def files(tics):
    """At most two public products per star, always chosen by sector order."""
    found = {}
    for n in sorted({*ARCHIVE, *RECENT}):
        text = get(LIST.replace("_1_", f"_{n}_")).content.decode()
        for tic, name in products(text, n, tics, 0).items():
            found.setdefault(tic, []).append((n, name))
    return {t: [v[0], v[-1]] if len(v) > 1 else v for t, v in found.items()}


def choose(signals, available, done, limit):
    """Next stars of each group, in a fixed order that ignores the light curve."""
    chosen = []
    for group in ("planet", "false", "open"):
        waiting = [
            t
            for t, s in signals.items()
            if s["group"] == group and t in available and str(t) not in done
        ]
        # Two sectors first: only they can reach the last gate of the alert.
        waiting.sort(key=lambda t: (len(available[t]) < 2, position(t * 7 + 1)))
        chosen += waiting[:limit]
    return chosen


def run(limit, path=PATH, workers=4):
    rows = tap(f"select {COLUMNS} from toi")
    if len(rows) != int(tap("select count(*) as n from toi")[0]["n"]):
        raise ValueError("Tabela TOI incompleta")
    signals = catalogue(rows)
    state = read(path) if path.exists() else {"stars": {}, "history": []}
    stars = state["stars"]
    changed = []
    for tic, star in stars.items():
        latest = signals.get(int(tic))
        if latest and latest["disposition"] != star["signal"]["disposition"]:
            changed.append([tic, star["signal"]["disposition"], latest["disposition"]])
            star["signal"].update({k: latest[k] for k in ("disposition", "group")})
    available = files(set(signals))
    chosen = choose(signals, available, stars, limit)
    jobs = [(t, signals[t], available[t]) for t in chosen]
    failures = 0
    with ProcessPoolExecutor(workers, initializer=load, initargs=(True,)) as pool:
        for (tic, signal, _), result in zip(
            jobs, pool.map(attempt, jobs, chunksize=1), strict=True
        ):
            if "failure" in result or not result["sectors"]:
                failures += 1
                print(tic, result.get("failure", "Sem curva válida"), flush=True)
                continue
            stars[str(tic)] = {"signal": signal, "split": split(tic), **result}
    if jobs and failures > len(jobs) / 2:
        raise ValueError("Muitas falhas de coleta")
    state["history"].append(
        {
            "at": now(),
            "added": len(jobs) - failures,
            "failures": failures,
            "relabelled": changed,
        }
    )
    counts = {
        g: sum(s["group"] == g and t in available for t, s in signals.items())
        for g in ("planet", "false", "open")
    }
    state.update(protocol=PROTOCOL, at=now(), available=counts, stars=stars)
    write(path, state, None)
    print(json.dumps(state["history"][-1]), counts, len(stars), flush=True)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=60)
    run(parser.parse_args().limit)
