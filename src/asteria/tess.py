"""Sector 1 SPOC products. Parse the archive list as data, never run it."""

import hashlib
import io
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime

import numpy as np
from astropy.io import fits

from .batch import CACHE, ROOT, save, write
from .data import get

LIST = "https://archive.stsci.edu/missions/tess/download_scripts/sector/tesscurl_sector_1_lc.sh"
BASE = "https://mast.stsci.edu/api/v0.1/Download/file/?uri=mast:TESS/product/"
NAMES = [
    "AU Mic b",
    "DS Tuc A b",
    "GJ 238 b",
    "HATS-13 b",
    "HATS-14 b",
    "HATS-3 b",
    "HATS-30 b",
    "HATS-34 b",
    "HATS-46 b",
    "HATS-71 b",
    "HD 202772 A b",
    "HD 213885 b",
    "HD 21749 c",
    "HD 219666 b",
    "HD 2685 b",
    "L 168-9 b",
    "LHS 1815 b",
    "TOI-1052 b",
    "TOI-1062 b",
    "TOI-122 b",
    "TOI-125 b",
    "TOI-132 b",
    "TOI-700 b",
    "pi Men c",
]


def read_tess(raw, tic, sector=1, seconds=120):
    with fits.open(io.BytesIO(raw)) as hdus:
        h = hdus[0].header
        ext = hdus[1]
        hdr = ext.header
        if (
            h["TELESCOP"] != "TESS"
            or h["TICID"] != tic
            or hdr["TICID"] != tic
            or h["SECTOR"] != sector
            or not h["PROCVER"].lower().startswith("spoc")
            or hdr["TIMESYS"] != "TDB"
            or hdr["BJDREFI"] != 2457000
            or hdr["BJDREFF"] != 0
            or hdr["TIMEUNIT"] != "d"
            or not np.isclose(hdr["TIMEDEL"] * 86400, seconds)
        ):
            raise ValueError("Produto TESS incompatível")
        for item in hdus:
            loc = item.fileinfo()
            block = raw[loc["hdrLoc"] : loc["datLoc"] + loc["datSpan"]]
            total = int(np.frombuffer(block, dtype=">u4").sum(dtype=np.uint64))
            while total >> 32:
                total = (total & 0xFFFFFFFF) + (total >> 32)
            if total != 0xFFFFFFFF or item.verify_datasum() == 0:
                raise ValueError("Checksum TESS inválido")
        t, f, e, q = [
            np.array(ext.data[key], dtype=float)
            for key in ("TIME", "PDCSAP_FLUX", "PDCSAP_FLUX_ERR", "QUALITY")
        ]
        good = np.isfinite(t) & np.isfinite(f) & np.isfinite(e) & (e > 0) & (q == 0)
        times, idx = np.unique(t[good], return_index=True)
        if len(times) < 1000:
            raise ValueError("Cobertura insuficiente")
        info = {
            key: hdr[key]
            for key in ["BJDREFI", "BJDREFF", "TIMEUNIT", "TIMESYS", "TIMEDEL"]
        }
        info.update(
            tic=tic,
            sector=h["SECTOR"],
            version=h["PROCVER"],
            read=len(t),
            usable=len(times),
            rejected=len(t) - len(times),
            span=float(np.ptp(times)),
            gaps=int((np.diff(times) > 1.5 * hdr["TIMEDEL"]).sum()),
            raw_sha256=hashlib.sha256(raw).hexdigest(),
        )
        return info, times, f[good][idx], e[good][idx]


def run():
    CACHE.mkdir(exist_ok=True)
    (ROOT / "curves").mkdir(exist_ok=True, parents=True)
    listing = CACHE / "s1.txt"
    if not listing.exists():
        listing.write_bytes(get(LIST).content)
    products = {
        int(t): name
        for name, t in re.findall(
            r"(tess\d+-s0001-(\d{16})-\d+-s_lc\.fits)", listing.read_text()
        )
    }
    planets = {
        r["pl_name"]: r
        for r in json.loads((ROOT.parent / "catalog.json").read_text())["rows"]
    }

    def download(name):
        row = planets[name]
        tic = int(row["tic_id"].split()[-1])
        url = BASE + products[tic]
        target = {
            "id": f"TIC{tic}",
            "group": "tess",
            "split": "external",
            "label": {"name": name, "period": row["pl_orbper"]},
        }
        try:
            path = CACHE / f"{tic}.fits"
            if not path.exists():
                raw = get(url).content
                read_tess(raw, tic)
                path.write_bytes(raw)
            info, t, f, e = read_tess(path.read_bytes(), tic)
            info.update(
                url=url,
                collected=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
            )
            return save(target, info, t, f, e)
        except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
            return dict(**target, url=url, failure=str(exc)[:160])

    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(download, NAMES))
    write(ROOT / "tess.json", rows)
    print(len(rows), [r.get("failure") for r in rows if "failure" in r])


if __name__ == "__main__":
    run()
