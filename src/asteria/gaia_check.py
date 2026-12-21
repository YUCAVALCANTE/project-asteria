"""Assess positional matches for the frozen Kepler sample against independent Gaia DR3 orbits."""

import csv
import hashlib
import io
import json
from datetime import UTC, datetime

from astropy.coordinates import SkyCoord
from astropy.io import fits

from .batch import ROOT, write
from .data import get
from .investigation import OUT, collect
from .universe import ESA


def query(sql, sources):
    r = get(ESA, REQUEST="doQuery", LANG="ADQL", FORMAT="csv", QUERY=sql)
    reader = csv.DictReader(io.StringIO(r.text))
    if not reader.fieldnames or "source_id" not in reader.fieldnames:
        raise ValueError("Resposta Gaia inválida")
    rows = list(reader)
    sources.append(
        {
            "sql": sql,
            "url": r.url,
            "sha256": hashlib.sha256(r.content).hexdigest(),
            "rows": rows,
        }
    )
    return rows


def run():
    sample = json.loads(OUT.read_bytes())
    targets = []
    sources = []
    for star in sample["cases"]:
        k = star["peak"]["kic"]
        path = collect(k)[0]
        info = next(
            q["info"]
            for q in star["quarters"]
            if q["info"]["url"].endswith("/" + path.name)
        )
        if hashlib.sha256(path.read_bytes()).hexdigest() != info["sha256"]:
            raise ValueError(k)
        h = fits.getheader(path)
        a, d = h["RA_OBJ"], h["DEC_OBJ"]
        rows = query(
            f"SELECT source_id,ra,dec,phot_g_mean_mag,phot_variable_flag FROM gaiadr3.gaia_source WHERE 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',{a},{d},0.001))",
            sources,
        )
        center = SkyCoord(a, d, unit="deg")
        neighbors = sorted(
            [
                {
                    "id": r["source_id"],
                    "arcsec": round(
                        float(
                            center.separation(
                                SkyCoord(float(r["ra"]), float(r["dec"]), unit="deg")
                            ).arcsec
                        ),
                        5,
                    ),
                }
                for r in rows
            ],
            key=lambda x: x["arcsec"],
        )
        close = [r for r in neighbors if r["arcsec"] <= 1]
        targets.append(
            {
                "kic": k,
                "period": star["peak"]["period"],
                "ra": a,
                "dec": d,
                "product": info["url"],
                "neighbors": neighbors,
                "match": close[0] if len(close) == 1 else None,
            }
        )
    ids = ",".join(t["match"]["id"] for t in targets if t["match"])
    if not ids:
        raise ValueError("Sem associações")
    solutions = query(
        f"SELECT source_id,nss_solution_type,period,period_error FROM gaiadr3.nss_two_body_orbit WHERE source_id IN ({ids})",
        sources,
    )
    for t in targets:
        t["orbits"] = [
            {
                "type": r["nss_solution_type"],
                "days": float(r["period"]),
                "error": float(r["period_error"]) if r["period_error"] else None,
                "difference": abs(float(r["period"]) / t["period"] - 1),
            }
            for r in solutions
            if t["match"] and r["source_id"] == t["match"]["id"] and r["period"]
        ]
        print(t["kic"], t["match"], t["orbits"])
    write(
        ROOT / "gaia-check.json",
        {
            "protocol": "12.1",
            "at": datetime.now(UTC).isoformat(),
            "sources": sources,
            "targets": targets,
        },
    )


if __name__ == "__main__":
    run()
