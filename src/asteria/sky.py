"""Public TESS products in the AWS copy kept by STScI, the owner of the archive."""

import io
import re
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from astropy.io import fits

from .data import get
from .tess import read_tess

BUCKET = "https://stpubdata.s3.amazonaws.com/"
SHORT = "tess/public/tid/"
FAINT = "mast/hlsp/tess-spoc/"
# Older full-frame images have 10 or 30 minute exposures, too long for this search.
FIRST_FAINT = 56
SECONDS = {"short": 120, "faint": 200}


def keys(prefix, delimiter=""):
    """Every object below a prefix. The listing arrives in pages of 1,000."""
    found, token = [], None
    while True:
        query = {"list-type": 2, "prefix": prefix, "delimiter": delimiter}
        if token:
            query["continuation-token"] = token
        text = get(BUCKET, **query).text
        found += re.findall(r"<(?:Key|Prefix)>([^<]+)</", text)
        following = re.search(r"<NextContinuationToken>([^<]+)<", text)
        if not following:
            return [k for k in found if k != prefix]
        token = following[1]


def curves(sector):
    """Star -> 2-minute light curve in one sector."""
    prefix = f"{SHORT}s{sector:04d}/0000/000"
    with ThreadPoolExecutor(10) as pool:
        pages = pool.map(keys, [prefix + str(d) for d in range(10)])
        names = [name for page in pages for name in page]
    pattern = re.compile(rf"-s{sector:04d}-(\d{{16}})-\d+-s_lc\.fits$")
    return {int(m[1]): k for k in sorted(names) if (m := pattern.search(k))}


def sectors(source):
    if source == "short":
        names = keys(SHORT, "/")
        found = (re.search(r"/s(0\d{3})/$", k) for k in names)
        return sorted(int(m[1]) for m in found if m)
    names = keys(FAINT + "target_lists/")
    found = (re.search(r"/s(\d{4})\.csv$", k) for k in names)
    return sorted(n for m in found if m and (n := int(m[1])) >= FIRST_FAINT)


def targets(sector):
    """Stars of the full-frame images, down to about magnitude 13.5."""
    text = get(f"{BUCKET}{FAINT}target_lists/s{sector:04d}.csv").text
    stars = [int(line.split(",")[0]) for line in text.splitlines()[1:] if line]
    if len(stars) < 1000:
        raise ValueError("Lista TESS-SPOC incompleta")
    return np.unique(stars)


def faint(tic, sector):
    name = f"{tic:016d}"
    place = "/".join(name[i : i + 4] for i in range(0, 16, 4))
    file = f"hlsp_tess-spoc_tess_phot_{name}-s{sector:04d}_tess_v1_lc.fits"
    return f"{FAINT}s{sector:04d}/target/{place}/{file}"


def fetch(source, tic, sector, key):
    """Validated curve plus what tells a real dip from a defect of the camera."""
    raw = get(BUCKET + key).content
    info, t, f, e = read_tess(raw, tic, sector, SECONDS[source])
    with fits.open(io.BytesIO(raw)) as hdus:
        head, data = hdus[0].header, hdus[1].data
        time = np.asarray(data["TIME"], dtype=float)
        order = np.argsort(np.where(np.isfinite(time), time, np.inf))
        rows = order[np.searchsorted(time[order], t)]
        extra = [
            np.asarray(data[k][rows], dtype=float)
            for k in ("SAP_BKG", "MOM_CENTR1", "MOM_CENTR2")
        ]
        info.update(
            url=BUCKET + key,
            magnitude=number(head.get("TESSMAG")),
            radius=number(head.get("RADIUS")),
            teff=number(head.get("TEFF")),
            logg=number(head.get("LOGG")),
            position=[float(head["RA_OBJ"]), float(head["DEC_OBJ"])],
        )
    return info, (t, f, e, np.ones(len(t), dtype=bool)), extra


# Pointing losses, safe mode and argon marks. Other flags may hide real dips.
SERIOUS = 0b1000000010111111


def raw(key):
    """Light before the pipeline correction, keeping the times it may discard."""
    with fits.open(io.BytesIO(get(BUCKET + key).content)) as hdus:
        data = hdus[1].data
        t = np.asarray(data["TIME"], dtype=float)
        y = np.asarray(data["SAP_FLUX"], dtype=float)
        good = np.isfinite(t) & np.isfinite(y) & (data["QUALITY"] & SERIOUS == 0)
    return t[good], y[good]


def number(value):
    try:
        value = float(value)
    except (TypeError, ValueError):
        return None
    return value if np.isfinite(value) else None
