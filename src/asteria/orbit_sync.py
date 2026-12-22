"""Independent Gaia DR3 checks for observed positions. Never supply results to a model."""

import hashlib
from itertools import batched
from pathlib import Path

from astropy.coordinates import SkyCoord
from astropy.io import fits

from .gaia_check import query
from .monitor import ROOT, read


def coordinates(row):
    info = row["info"]
    path = Path("cache/watch") / info["product"]
    if not path.exists():
        from .data import get

        raw = get(info["url"]).content
    else:
        raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != info["raw_sha256"]:
        raise ValueError("FITS divergente")
    import io

    h = fits.getheader(io.BytesIO(raw))
    if h["TICID"] != info["tic"] or h["SECTOR"] != info["sector"]:
        raise ValueError("Produto incorreto")
    return [float(h["RA_OBJ"]), float(h["DEC_OBJ"])]


def cross(batch):
    sources = []
    cones = " OR ".join(
        f"1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',{a},{d},0.001))"
        for a, d in batch.values()
    )
    rows = query(
        f"SELECT source_id,ra,dec FROM gaiadr3.gaia_source WHERE {cones}", sources
    )
    results = {}
    for key, (a, d) in batch.items():
        center = SkyCoord(a, d, unit="deg")
        near = []
        for r in rows:
            dist = float(
                center.separation(
                    SkyCoord(float(r["ra"]), float(r["dec"]), unit="deg")
                ).arcsec
            )
            if dist <= 1:
                near.append({"id": r["source_id"], "arcsec": dist})
        results[key] = {"position": [a, d], "close": near, "orbits": []}
    ids = {r["close"][0]["id"] for r in results.values() if len(r["close"]) == 1}
    if ids:
        if not all(i.isdecimal() for i in ids):
            raise ValueError("ID Gaia inválido")
        sql = (
            "SELECT source_id,nss_solution_type,period,period_error FROM gaiadr3.nss_two_body_orbit WHERE source_id IN ("
            + ",".join(sorted(ids))
            + ")"
        )
        solutions = query(sql, sources)
        for r in results.values():
            if len(r["close"]) == 1:
                r["orbits"] = [
                    {
                        "type": x["nss_solution_type"],
                        "days": float(x["period"]),
                        "error": float(x["period_error"])
                        if x["period_error"]
                        else None,
                    }
                    for x in solutions
                    if x["source_id"] == r["close"][0]["id"] and x["period"]
                ]
    return results, sources


def sync(records, previous, stamp):
    state = previous.copy()
    data = state["targets"] = dict(previous.get("targets", {}))
    logs = state["queries"] = list(previous.get("queries", []))
    pending = state["pending"] = []
    positions = {}
    for item in records:
        row = item["row"]
        key = row["id"]
        if key in data and data[key].get("raw") == row["info"]["raw_sha256"]:
            continue
        try:
            positions[key] = coordinates(row)
        except (OSError, ValueError, KeyError):
            pending.append(key)
    # The static Kepler study remains unchanged. Recheck the same five positions monthly.
    for item in read(ROOT / "gaia-check.json")["targets"]:
        key = "KIC" + item["kic"]
        if data.get(key, {}).get("at", "")[:7] != stamp[:7]:
            positions[key] = [item["ra"], item["dec"]]
    raw = {i["row"]["id"]: i["row"]["info"]["raw_sha256"] for i in records}
    # A different sector can refer to exactly the same Gaia DR3 cone.
    # Only reuse a direct lookup for the same TIC and both exact coordinates.
    direct = {
        (key.split("-")[0], *value["position"]): key
        for key, value in data.items()
        if key.startswith("TIC")
        and "reusedFrom" not in value
        and "position" in value
        and key not in positions
    }
    aliases = {}
    for key, position in list(positions.items()):
        if not key.startswith("TIC"):
            continue
        token = (key.split("-")[0], *position)
        if token in direct:
            aliases[key] = direct[token]
            del positions[key]
        else:
            direct[token] = key
    for keys in batched(positions, 6):
        try:
            results, sources = cross({k: positions[k] for k in keys})
        except (OSError, ValueError, KeyError):
            pending.extend(keys)
            continue
        for k, result in results.items():
            data[k] = result | {"at": stamp, "raw": raw.get(k), "query": len(logs)}
        logs.append({"at": stamp, "keys": keys, "sources": sources})
        print("Gaia", len(data), flush=True)
    for key, source in aliases.items():
        if source in pending or source not in data:
            pending.append(key)
            continue
        original = data[source]
        idx = original["query"]
        logs[idx] = {
            **logs[idx],
            "keys": list(dict.fromkeys([*logs[idx]["keys"], key])),
        }
        data[key] = {**original, "raw": raw[key], "reusedFrom": source}
    return state
