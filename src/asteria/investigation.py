"""Reinspect the first five DR25 signals with fixed ephemerides."""

import hashlib
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from .batch import ROOT, write
from .data import BASE, get, read_fits
from .search import search
from .stage3_data import TCE, query

ARCHIVE = Path("cache/investigation")
OUT = ROOT / "investigation.json"


def collect(kic):
    kid = kic.zfill(9)
    base = BASE + f"{kid[:4]}/{kid}/"
    folder = ARCHIVE / kid
    folder.mkdir(exist_ok=True, parents=True)
    listing = folder / "listing.txt"
    if not listing.exists():
        html = get(base).text
        if "llc.fits" not in html:
            raise ValueError(kid)
        listing.write_text(html, encoding="utf8")
    names = sorted(
        set(
            re.findall(
                rf"kplr{kid}-[0-9]{{13}}_llc\.fits", listing.read_text(encoding="utf8")
            )
        )
    )
    if not names:
        raise ValueError(kid)
    for name in names:
        path = folder / name
        if not path.exists():
            tmp = path.with_suffix(".pending")
            for attempt in range(4):
                try:
                    tmp.write_bytes(get(base + name).content)
                    read_fits(tmp, int(kic))
                    tmp.replace(path)
                    print(name, flush=True)
                    break
                except (ValueError, OSError):
                    if attempt == 3:
                        raise
    return [folder / name for name in names]


def download(items):
    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(collect, [i["kic"] for i in items]))


def median(seq):
    values = [v for v in seq if v is not None]
    return round(float(np.median(values)), 2) if values else None


def windows(t, flux, sap, dt, peak, offset=0):
    period, width = peak["period"], peak["hours"] / 24
    epoch = peak["epoch"] + period * offset
    need = max(2, int(np.ceil(width * 0.5 / dt)))
    # Keep the flanks outside the predicted central window at half phase.
    edge = min(1.75, period / (2 * width) - 0.51)
    if edge <= 0.75:
        raise ValueError("Sem espaço para comparar o entorno")
    flank = max(2, int(np.ceil((edge - 0.75) * width * 0.5 / dt)))
    result = []
    for cycle in range(
        int(np.ceil((t[0] - epoch) / period)),
        int(np.floor((t[-1] - epoch) / period)) + 1,
    ):
        center = epoch + cycle * period
        a, b, c, d, e, f = np.searchsorted(
            t, center + width * np.array([-edge, -0.75, -0.5, 0.5, 0.75, edge])
        )
        if (
            d - c < need
            or min(b - a, f - e) < flank
            or np.any(np.diff(t[a:f]) > dt * 1.5)
        ):
            result.append(
                {"cycle": cycle, "time": round(center, 7), "depth": None, "sap": None}
            )
            continue

        def depth(y, left=a, right=b, start=c, end=d, post=e, last=f):
            if not np.isfinite(y[left:last]).all():
                return None
            ref = (np.median(y[left:right]) + np.median(y[post:last])) / 2
            return (
                round(float(1e6 * (1 - np.median(y[start:end]) / ref)), 2)
                if ref > 0
                else None
            )

        result.append(
            {
                "cycle": cycle,
                "time": round(center, 7),
                "depth": depth(flux),
                "sap": depth(sap),
            }
        )
    return result


def summarize(events):
    valid = [w for w in events if w["depth"] is not None]
    values = [w["depth"] for w in valid]
    return {
        "total": len(events),
        "usable": len(values),
        "positive": sum(x > 0 for x in values),
        "depth": median(values),
        "sap": median(w["sap"] for w in valid),
        "paired": sum(w["sap"] is not None for w in valid),
        "even": median(w["depth"] for w in valid if w["cycle"] % 2 == 0),
        "odd": median(w["depth"] for w in valid if w["cycle"] % 2),
        "withoutLargest": median(sorted(values)[:-1]) if len(values) >= 3 else None,
    }


def quarter(path, peak):
    meta, data = read_fits(path, int(peak["kic"]))
    if meta["BJDREFI"] != 2454833 or meta["BJDREFF"] != 0 or meta["TIMEDEL"] <= 0:
        raise ValueError("Escala temporal incompatível")
    t, y, sap = (data[k][data["mask"]] for k in ("time", "flux", "sap"))
    blind = search(data["time"], data["flux"], data["error"], data["mask"], minimum=0.5)
    comparable = bool(blind) and 0.5 <= peak["period"] <= min(30, meta["span"] / 2)
    match = (
        next(
            (
                rank
                for rank, p in enumerate(blind, 1)
                if p["events"] >= 3
                and p["snr"] >= 7
                and abs(p["period"] / peak["period"] - 1) < 0.01
            ),
            None,
        )
        if comparable
        else None
    )
    args = t, y, sap, meta["TIMEDEL"], peak
    events = windows(*args)
    control = windows(*args, offset=0.5)
    meta.update(
        url=BASE + path.parent.name[:4] + "/" + path.parent.name + "/" + path.name,
        sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
        collected=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
    )
    return {
        "info": meta,
        "blind": blind,
        "comparable": comparable,
        "match": match,
        "stats": summarize(events),
        "events": events,
        "control": summarize(control),
        "controls": control,
    }


def run():
    ranking = json.loads((ROOT / "expansion.json").read_bytes())
    previous = json.loads(OUT.read_bytes()) if OUT.exists() else None
    items = [c["peak"] for c in previous["cases"]] if previous else ranking["items"][:5]
    locked = (
        {
            q["info"]["url"]: q["info"]["sha256"]
            for c in previous["cases"]
            for q in c["quarters"]
        }
        if previous
        else {}
    )
    rows = {
        (r["kepid"], int(r["tce_plnt_num"])): r for r in query("Q1_Q17_DR25_TCE", TCE)
    }
    cases = []
    for i, paths in zip(items, download(items), strict=True):
        row = rows[i["kic"], i["event"]]
        peak = {**i, "epoch": float(row["tce_time0bk"])}
        if float(row["tce_period"]) != i["period"] or i["hours"] != float(
            row["tce_duration"]
        ):
            raise ValueError("Previsão inválida")
        qs = sorted(
            [quarter(p, peak) for p in paths], key=lambda q: q["info"]["quarter"]
        )
        if len(qs) != len({q["info"]["quarter"] for q in qs}):
            raise ValueError("Trimestre duplicado")
        if previous and (
            peak != i
            or any(
                locked.pop(q["info"]["url"], None) != q["info"]["sha256"] for q in qs
            )
        ):
            raise ValueError("Produto ou previsão alterada")
        events = [w for q in qs for w in q["events"]]
        if len(events) != len({w["cycle"] for w in events}):
            raise ValueError("Ciclo repetido")
        stats = summarize(events)
        controls = summarize([w for q in qs for w in q.pop("controls")])
        eligible = [q["stats"]["depth"] for q in qs if q["stats"]["usable"]]
        stats.update(quarters=len(eligible), dips=sum(v > 0 for v in eligible))
        stats.update(
            comparable=sum(q["comparable"] for q in qs),
            matched=sum(q["match"] is not None for q in qs),
        )
        cases.append(
            {"peak": peak, "stats": stats, "control": controls, "quarters": qs}
        )
        print(i["kic"], stats, controls["depth"], flush=True)
    if locked:
        raise ValueError("Produtos ausentes")
    write(
        OUT,
        {
            "protocol": "10.1",
            "at": datetime.now(UTC).isoformat(),
            "ranking": previous["ranking"] if previous else ranking["at"],
            "sources": previous["sources"] if previous else ranking["sources"],
            "cases": cases,
        },
    )


if __name__ == "__main__":
    run()
