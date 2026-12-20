"""Post-search checks for observed peaks. No model selection or catalog features."""

import hashlib
import json
from collections import defaultdict

import numpy as np

from .batch import ROOT, write
from .research import load_curve, records
from .search import phase, prepare

VERSION = "1.0"
OUT = ROOT / "watch"


def measure(series, peak, offset=0.0):
    t, y, dt = series
    period, width = peak["period"], peak["duration"]
    epoch = peak["epoch"] + offset * period
    first = int(np.ceil((t[0] - epoch) / period))
    last = int(np.floor((t[-1] - epoch) / period))
    windows = []
    minimum = max(2, int(np.ceil(0.5 * width / dt)))
    for cycle in range(first, last + 1):
        center = epoch + cycle * period
        a, b, c, d, e, f = np.searchsorted(
            t, center + width * np.array([-1.75, -0.75, -0.5, 0.5, 0.75, 1.75])
        )
        value = None
        if min(b - a, d - c, f - e) >= minimum:
            baseline = (np.median(y[a:b]) + np.median(y[e:f])) / 2
            value = round(float((baseline - np.median(y[c:d])) * 1e6), 2)
        windows.append({"time": round(center, 7), "points": int(d - c), "depth": value})
    valid = [w["depth"] for w in windows if w["depth"] is not None]
    return {
        "total": len(windows),
        "usable": len(valid),
        "positive": sum(v > 0 for v in valid),
        "median": round(float(np.median(valid)), 2) if valid else None,
        "withoutLargest": round(float(np.median(sorted(valid)[:-1])), 2)
        if len(valid) >= 3
        else None,
        "events": windows,
    }


def profile(series, p):
    t, y, _ = series
    x = phase(t, p["period"], p["epoch"]) / p["duration"]
    result = []
    for start in np.arange(-2, 2, 0.125):
        section = y[(x >= start) & (x < start + 0.125)]
        result.append(
            round(float((1 - np.median(section)) * 1e6), 2) if len(section) else None
        )
    return result


def links(period, peaks):
    matches = []
    for rank, p in enumerate(peaks[:5], 1):
        for factor in (1, 2, 3, 4, 0.5, 1 / 3, 0.25):
            delta = abs(period * factor / p["period"] - 1)
            if delta < 0.01:
                matches.append(
                    {
                        "rank": rank,
                        "period": p["period"],
                        "factor": factor,
                        "delta": delta,
                    }
                )
                break
    return matches


def analyze(item, group, curves):
    uid = item["row"]["id"]
    peak = item["peaks"][0]
    primary = measure(curves[uid], peak)
    secondary = measure(curves[uid], peak, 0.5)
    secondary.pop("events")
    others = []
    for other in group:
        row = other["row"]
        if row["id"] == uid:
            continue
        validation = measure(curves[row["id"]], peak)
        others.append(
            {
                "id": row["id"],
                "sector": row["info"]["sector"],
                "sha256": row["sha256"],
                "url": row["info"]["url"],
                "matches": links(peak["period"], other["peaks"]),
                "projected": validation,
            }
        )
    return {
        "sha256": item["row"]["sha256"],
        "period": peak["period"],
        "epoch": peak["epoch"],
        "primary": primary,
        "secondary": secondary,
        "profile": profile(curves[uid], peak),
        "others": others,
    }


def generate(state, out=OUT):
    path = out / "dossiers.json"
    previous = json.loads(path.read_text()) if path.exists() else {}
    det = json.loads((ROOT / "detections.json").read_text())
    groups = defaultdict(list)
    for row in records():
        entry = det[row["id"]]
        if entry["sha256"] != row["sha256"]:
            raise ValueError("Detecção divergente")
        groups[row["id"]].append({"row": row, "peaks": entry["peaks"]})
    for item in state["records"]:
        groups["TIC" + str(item["row"]["info"]["tic"])].append(item)
    result = {}
    for group in groups.values():
        group.sort(key=lambda x: x["row"]["info"].get("sector", 0))
        signature = hashlib.sha256(
            json.dumps(
                [
                    VERSION,
                    [(i["row"]["id"], i["row"]["sha256"], i["peaks"]) for i in group],
                ],
                sort_keys=True,
            ).encode()
        ).hexdigest()
        cached = previous.get("items", {})
        if all(
            cached.get(i["row"]["id"], {}).get("signature") == signature for i in group
        ):
            for i in group:
                uid = i["row"]["id"]
                result[uid] = cached[uid]
            continue
        curves = {}
        for i in group:
            row = i["row"]
            uid = row["id"]
            info = row["info"]
            if (
                info["TIMESYS"] != "TDB"
                or info["BJDREFF"] != 0
                or info["BJDREFI"] != (2457000 if uid.startswith("TIC") else 2454833)
            ):
                raise ValueError("Referência temporal divergente")
            t, y, _ = prepare(
                *load_curve(
                    uid, row["sha256"], out if row["group"] == "watch" else ROOT
                )
            )
            curves[uid] = (t, y, info["TIMEDEL"])
        for i in group:
            result[i["row"]["id"]] = {
                "signature": signature,
                **analyze(i, group, curves),
            }
    if result != previous.get("items"):
        write(path, {"version": VERSION, "items": result})
    return len(result)


if __name__ == "__main__":
    print(generate(json.loads((OUT / "index.json").read_text())))
