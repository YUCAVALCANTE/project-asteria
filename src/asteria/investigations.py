"""Stage 18. Reevaluate retained TESS windows and preserve case revisions."""

import json
from collections import defaultdict
from hashlib import sha256
from pathlib import Path

from .batch import write
from .monitor import OUT, read

VERSION = "18.1"


def describe(item, event, rank, record, gaia):
    peak = event["peak"]
    time = event["time"][peak]
    flux = event["flux"][peak]
    streak = event["streak"]
    direction = 1 if flux > 0 else -1
    start = end = peak
    values = event["flux"]
    threshold = 4 * item["noise"]
    while start and direction * values[start - 1] >= threshold:
        start -= 1
    while end + 1 < len(values) and direction * values[end + 1] >= threshold:
        end += 1
    shape = "weak"
    if streak >= 3:
        if flux > 0:
            shape = (
                "flare"
                if peak - start < end - peak and end < len(values) - 1
                else "rise"
            )
        else:
            shape = "dip"
    transit = None
    if flux < 0 and record and record["peaks"]:
        p = record["peaks"][0]
        offset = (time - p["epoch"] + p["period"] / 2) % p["period"] - p["period"] / 2
        transit = {
            "period": p["period"],
            "inside": abs(offset) <= p["duration"] / 2,
            "offsetMinutes": round(offset * 1440, 2),
            "alerts": p["alerts"],
        }
    return {
        "product": item["id"],
        "sector": item["sector"],
        "hash": item["sha256"],
        "url": item["url"],
        "archive": item["archive"],
        "time": time,
        "rank": rank,
        "shape": shape,
        "noise": item["noise"],
        "event": event,
        "orbitCount": len(gaia["orbits"]) if gaia else None,
        "transit": transit,
        "nearby": [],
    }


def investigate(report, index, orbits, previous, reviews, stamp):
    records = {r["row"]["id"]: r for r in index["records"]}
    history = previous.get("cases", {})
    cases = {}
    by_sector = defaultdict(list)
    observed = defaultdict(set)
    products = defaultdict(dict)
    groups = defaultdict(list)
    for item in report["items"]:
        tic = item["tic"]
        observed[tic].add(item["sector"])
        products[tic][item["id"]] = item["sha256"]
        rec = records.get(item["id"])
        if rec and rec["row"]["sha256"] != item["sha256"]:
            raise ValueError("Curva do monitor divergente")
        gaia = orbits["targets"].get(item["id"])
        if gaia and rec and gaia["raw"] != rec["row"]["info"]["raw_sha256"]:
            gaia = None
        for rank, event in enumerate(item["events"], 1):
            flux = event["flux"][event["peak"]]
            if event["score"] < 1 or not flux:
                continue
            direction = "up" if flux > 0 else "down"
            row = describe(item, event, rank, rec, gaia)
            groups[tic, direction].append(row)
            by_sector[item["sector"]].append((tic, row))
    for rows in by_sector.values():
        rows.sort(key=lambda pair: pair[1]["time"])
        for i, (tic, row) in enumerate(rows):
            j = i + 1
            while j < len(rows) and (rows[j][1]["time"] - row["time"]) * 1440 <= 2:
                other, second = rows[j]
                if other != tic:
                    row["nearby"].append(other)
                    second["nearby"].append(tic)
                j += 1
    for (tic, direction), rows in sorted(groups.items()):
        uid = f"{tic}-{direction}"
        rows.sort(key=lambda r: (-r["event"]["score"], r["product"], r["time"]))
        strong = sorted(
            {
                r["sector"]
                for r in rows
                if r["rank"] == 1
                and r["event"]["score"] >= 2
                and r["event"]["streak"] >= 3
            }
        )
        longest = max(r["event"]["streak"] for r in rows)
        status = (
            "Prioritária"
            if len(strong) >= 2
            else "Promissora"
            if strong
            else "Em investigação"
            if longest >= 3
            else "Inconclusiva"
            if longest
            else "Detectada"
        )
        case = {
            "id": uid,
            "tic": tic,
            "direction": direction,
            "rows": rows,
            "strong": strong,
            "observed": sorted(observed[tic]),
            "limit": report["limit"],
            "protocol": VERSION,
        }
        # Só medições e setores fortes. As previsões da rede variam a cada treino
        # e reabririam casos já revisados sem nenhuma observação nova.
        evidence = {
            "id": uid,
            "products": products[tic],
            "strong": strong,
            "protocol": VERSION,
        }
        fingerprint = sha256(json.dumps(evidence, sort_keys=True).encode()).hexdigest()
        review = reviews.get(uid)
        if review and review["fingerprint"] == fingerprint:
            if (
                review["status"] not in ("Explicada", "Descartada")
                or not review["reason"].strip()
                or not review["source"].startswith("https://")
            ):
                raise ValueError("Revisão sem justificativa ou fonte")
            status = review["status"]
            case["review"] = review
        case.update(status=status, active=True, fingerprint=fingerprint)
        cases[uid] = case
    for uid, old in history.items():
        if uid not in cases:
            cases[uid] = {
                **old,
                "active": False,
                "status": "Inconclusiva",
                "review": None,
            }
    for uid, case in cases.items():
        log = list(history.get(uid, {}).get("history", []))
        record = {
            k: case[k]
            for k in ("status", "active", "strong", "observed", "fingerprint")
        }
        record.update(
            count=len(case["rows"]),
            score=case["rows"][0]["event"]["score"],
            review=case.get("review"),
        )
        if not log or any(log[-1].get(k) != v for k, v in record.items()):
            log.append({"at": stamp, **record})
        case["history"] = log
    return {"protocol": VERSION, "at": stamp, "dataAt": report["at"], "cases": cases}


def run():
    from .monitor import now

    path = OUT / "investigations.json"
    reviews = Path("docs/investigation-reviews.json")
    result = investigate(
        read(OUT / "anomaly.json"),
        read(OUT / "index.json"),
        read(OUT / "orbits.json"),
        read(path) if path.exists() else {},
        read(reviews),
        now(),
    )
    write(path, result)
    print("Investigações", len(result["cases"]))


if __name__ == "__main__":
    run()
