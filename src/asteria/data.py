import csv
import hashlib
import io
import json
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import requests
from astropy.io import fits
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

TAP = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
BASE = "https://archive.stsci.edu/missions/kepler/lightcurves/"
session = requests.Session()
session.mount(
    "https://",
    HTTPAdapter(
        max_retries=Retry(
            total=3, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504]
        )
    ),
)


def get(url, **params):
    r = session.get(url, params=params, timeout=35)
    r.raise_for_status()
    return r


def tap(query):
    return list(csv.DictReader(io.StringIO(get(TAP, query=query, format="csv").text)))


TARGETS = {
    "10874614": "Kepler-6",
    "5780885": "Kepler-7",
    "11904151": "Kepler-10",
    "8191672": "Kepler-5",
    "6922244": "Kepler-8",
    "11804465": "Kepler-12",
}


def catalog(target="11904151"):
    host = TARGETS[target]
    result = {}
    for table, columns, where in [
        (
            "ps",
            "pl_name,hostname,pl_orbper,pl_rade,st_rad,st_teff,st_mass,pl_refname",
            f"default_flag=1 and hostname='{host}'",
        ),
        (
            "Q1_Q17_DR25_KOI",
            "kepid,kepoi_name,koi_disposition,koi_period,koi_time0bk,koi_duration,koi_depth,koi_impact,koi_sma,koi_srad,koi_prad,koi_period_err1,koi_period_err2",
            f"kepid={target}",
        ),
    ]:
        schema = tap(
            f"select column_name from TAP_SCHEMA.columns where table_name='{table}'"
        )
        missing = set(columns.split(",")) - {r["column_name"].lower() for r in schema}
        if missing:
            raise ValueError((table, missing))
        rows = tap(f"select top 100 {columns} from {table} where {where}")
        if not rows or len(rows) >= 100:
            raise ValueError(f"Resposta vazia ou truncada em {table}")
        result[table] = rows
    return result


def read_fits(path, kic):
    with fits.open(path) as hdus, open(path, "rb") as raw:
        h, table = hdus[0].header, hdus[1]
        if h["KEPLERID"] != kic or "long" not in h["OBSMODE"].lower():
            raise ValueError("Alvo ou cadência incompatível")
        for item in hdus:
            info = item.fileinfo()
            raw.seek(info["hdrLoc"])
            length = info["datLoc"] + info["datSpan"] - info["hdrLoc"]
            block = raw.read(length)
            # FITS ones-complement sum over the original HDU, including padding.
            total = int(np.frombuffer(block, dtype=">u4").sum(dtype=np.uint64))
            while total >> 32:
                total = (total & 0xFFFFFFFF) + (total >> 32)
            if (
                len(block) != length
                or ("CHECKSUM" in item.header and total != 0xFFFFFFFF)
                or item.verify_datasum() == 0
            ):
                raise ValueError("Checksum inválido")
        meta = {
            k: table.header[k]
            for k in ("BJDREFI", "BJDREFF", "TIMESYS", "TIMEDEL", "TIMEUNIT")
        }
        if meta["TIMEUNIT"] != "d" or meta["TIMESYS"] != "TDB":
            raise ValueError("Tempo incompatível")
        meta.update(
            kic=kic,
            quarter=h["QUARTER"],
            version=h.get("PROCVER"),
            exposure_s=table.header.get("INT_TIME", 0) * table.header.get("NUM_FRM", 1),
        )
        t, f, e, sap, q = [
            np.asarray(table.data[k], dtype=float)
            for k in (
                "TIME",
                "PDCSAP_FLUX",
                "PDCSAP_FLUX_ERR",
                "SAP_FLUX",
                "SAP_QUALITY",
            )
        ]
    idx = np.argsort(t)
    t, f, e, sap, q = (x[idx] for x in (t, f, e, sap, q))
    good = np.isfinite(t) & np.isfinite(f) & np.isfinite(e) & (e > 0) & (q == 0)
    valid = np.flatnonzero(good)
    good[valid[1:][np.diff(t[valid]) == 0]] = False
    if not good.any():
        raise ValueError("Cobertura insuficiente")
    gaps = np.diff(t[good]) > 1.5 * meta["TIMEDEL"]
    segment = np.full(len(t), -1)
    segment[good] = np.cumsum(np.r_[False, gaps])
    meta.update(
        read=len(t),
        usable=int(good.sum()),
        rejected=int((~good).sum()),
        gaps=int(gaps.sum()),
        span=float(np.ptp(t[good])),
    )
    return meta, {
        "time": t,
        "flux": f,
        "error": e,
        "sap": sap,
        "quality": q,
        "mask": good,
        "segment": segment,
    }


def pilot(refresh=False, target="11904151"):
    if target not in TARGETS:
        raise ValueError("KIC inválido")
    import pyarrow as pa
    import pyarrow.parquet as pq

    root = Path("cache") if target == "11904151" else Path("cache") / target
    root.mkdir(exist_ok=True, parents=True)
    manifest = root / "pilot.json"
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    if manifest.exists() and not refresh:
        old = json.loads(manifest.read_text())
        if all(
            (root / p).exists() and digest(root / p) == v
            for p, v in old["hashes"].items()
        ):
            return old
    cat = catalog(target)
    kid = target.zfill(9)
    base = BASE + f"{kid[:4]}/{kid}/"
    name = f"kplr{kid}-2009259160929_llc.fits"
    if name not in get(base).text:
        raise ValueError("Produto ausente no arquivo MAST")
    tmp = root / "pending.fits"
    tmp.write_bytes(get(base + name).content)
    try:
        meta, data = read_fits(tmp, int(target))
        if meta["quarter"] != 2:
            raise ValueError("Trimestre incorreto")
    except Exception:
        tmp.replace(root / "quarantine.fits")
        raise
    key = digest(tmp)[:16]
    raw, silver = root / (key + ".fits"), root / (key + ".parquet")
    tmp.replace(raw)
    pq.write_table(pa.table(data), silver)
    meta.update(
        catalog=cat,
        url=base + name,
        collected=datetime.now(UTC).isoformat(),
        hashes={p.name: digest(p) for p in (raw, silver)},
    )
    draft = root / "pilot.tmp"
    draft.write_text(json.dumps(meta, indent=2))
    draft.replace(manifest)
    return meta


SAMPLES = Path(__file__).parent / "samples"


def freeze(targets=TARGETS):
    """Pin reduced observations after a successful pilot. No network needed on replay."""
    SAMPLES.mkdir(exist_ok=True)
    for kic in targets:
        root = Path("cache") if kic == "11904151" else Path("cache") / kic
        info = json.loads((root / "pilot.json").read_text())
        name = next(n for n in info["hashes"] if n.endswith(".fits"))
        path = root / name
        if hashlib.sha256(path.read_bytes()).hexdigest() != info["hashes"][name]:
            raise ValueError("Produto modificado")
        _, data = read_fits(path, int(kic))
        out = SAMPLES / f"{kic}.npz"
        np.savez_compressed(
            out, **{k: data[k][data["mask"]] for k in ("time", "flux", "error")}
        )
        info["sample_sha256"] = hashlib.sha256(out.read_bytes()).hexdigest()
        (SAMPLES / f"{kic}.json").write_text(json.dumps(info, indent=2))


def observations(target):
    if target not in TARGETS:
        raise ValueError("KIC desconhecido")
    info = json.loads((SAMPLES / f"{target}.json").read_text())
    path = SAMPLES / f"{target}.npz"
    if (
        info["kic"] != int(target)
        or hashlib.sha256(path.read_bytes()).hexdigest() != info["sample_sha256"]
    ):
        raise ValueError("Amostra inválida")
    with np.load(path) as data:
        return info, data["time"], data["flux"], data["error"]
