"""Build an offline, observed-only Gaia DR3 neighbourhood."""

import csv
import io
import json
import math
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

from .data import get, tap

ESA = "https://gea.esac.esa.int/tap-server/tap/sync"
PS = "select pl_name,hostname,gaia_dr3_id,pl_orbsmax,pl_orbsmaxlim,pl_orbper,pl_orbperlim,pl_rade,pl_radelim,st_mass,st_masslim,pl_orbeccen,pl_orbeccenlim from ps where default_flag=1 and gaia_dr3_id is not null"
GAIA = "SELECT source_id,ra,dec,parallax,parallax_error,ruwe,ref_epoch FROM gaiadr3.gaia_source WHERE source_id IN ("


def collect():
    planets = tap(PS)
    ids = sorted({p["gaia_dr3_id"].split()[-1] for p in planets})
    if len(ids) < 1000 or not all(i.isdecimal() for i in ids):
        raise ValueError("Invalid PS response")
    stars = []
    for start in range(0, len(ids), 240):
        batch = ids[start : start + 240]
        q = GAIA + ",".join(batch) + ")"
        response = get(ESA, REQUEST="doQuery", LANG="ADQL", FORMAT="csv", QUERY=q)
        rows = list(csv.DictReader(io.StringIO(response.text)))
        if not rows or not {s["source_id"] for s in rows} <= set(batch):
            raise ValueError("Invalid Gaia response")
        stars.extend(rows)
        print(len(stars), len(ids), flush=True)
    if len(stars) < 0.95 * len(ids):
        raise ValueError("Incomplete match")
    return {
        "collected": datetime.now(UTC).isoformat(),
        "planets": planets,
        "stars": stars,
    }


def measured(row, key, zero=False):
    value = row[key]
    if not value or row[key + "lim"] not in ("0", ""):
        return None
    n = float(value)
    return n if math.isfinite(n) and (n > 0 or zero and n == 0) else None


def build(planets, stars, collected):
    grouped = defaultdict(list)
    for p in planets:
        grouped[p["gaia_dr3_id"].split()[-1]].append(p)
    systems = []
    for s in stars:
        group = grouped[s["source_id"]]
        if len({p["hostname"] for p in group}) != 1 or not all(
            s.get(k) for k in ("parallax", "parallax_error", "ruwe", "ra", "dec")
        ):
            continue
        plx, err, ruwe = map(float, (s["parallax"], s["parallax_error"], s["ruwe"]))
        if not (
            plx >= 10
            and 0 < err <= plx / 10
            and 0 < ruwe <= 1.4
            and float(s["ref_epoch"]) == 2016
        ):
            continue
        bodies = []
        for p in group:
            period = measured(p, "pl_orbper")
            axis = measured(p, "pl_orbsmax")
            mass = measured(p, "st_mass")
            ecc = measured(p, "pl_orbeccen", True)
            if not period or not (axis or mass) or (ecc is not None and ecc >= 1):
                continue
            bodies.append(
                {
                    "name": p["pl_name"],
                    "period": period,
                    "axis": axis or (mass * (period / 365.25) ** 2) ** (1 / 3),
                    "derived": axis is None,
                    "mass": mass,
                    "e": ecc,
                    "radius": measured(p, "pl_rade"),
                }
            )
        if bodies:
            systems.append(
                {
                    "id": s["source_id"],
                    "name": group[0]["hostname"],
                    "ra": float(s["ra"]),
                    "dec": float(s["dec"]),
                    "plx": plx,
                    "error": err,
                    "ruwe": ruwe,
                    "planets": sorted(bodies, key=lambda b: b["axis"]),
                }
            )
    return {"collected": collected, "systems": sorted(systems, key=lambda s: -s["plx"])}


def save(raw):
    sky = build(**raw)
    if len(sky["systems"]) < 100:
        raise ValueError("Sparse Gaia response")
    target = Path("web/public/universe.json")
    tmp = target.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(sky, ensure_ascii=False, allow_nan=False, separators=(",", ":")),
        encoding="utf8",
    )
    tmp.replace(target)


if __name__ == "__main__":
    save(collect())
