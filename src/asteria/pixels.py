"""Where in the image does the light disappear?

One TESS pixel covers 21 arcseconds, so a dip can belong to a neighbour. The
picture outside the dip minus the picture inside it shows only the light that
was lost, and its position tells which star lost it.
"""

import io

import numpy as np
from astropy.io import fits
from astropy.wcs import WCS
from scipy.optimize import least_squares

from .data import get
from .sky import BUCKET

ARCSEC = 20.93
YEAR = 365.25


def cube(key):
    """Calibrated pixels of one star, with the map from pixels to the sky."""
    raw = get(BUCKET + key.replace("_lc.fits", "_tp.fits")).content
    with fits.open(io.BytesIO(raw), memmap=False) as hdus:
        head, table = hdus[0].header, hdus[1]
        t = np.asarray(table.data["TIME"], dtype=float)
        good = np.isfinite(t) & (table.data["QUALITY"] == 0)
        flux = np.asarray(table.data["FLUX"][good], dtype="f4")
        good_pixels = np.isfinite(flux).mean(axis=(1, 2)) > 0.5
        shape = flux.shape[1:]
        # The table stores one map per column. Column 5 is the calibrated flux.
        plane = WCS(naxis=2)
        h = table.header
        n = table.columns.names.index("FLUX") + 1
        plane.wcs.crpix = [h[f"1CRPX{n}"], h[f"2CRPX{n}"]]
        plane.wcs.crval = [h[f"1CRVL{n}"], h[f"2CRVL{n}"]]
        plane.wcs.cdelt = [h[f"1CDLT{n}"], h[f"2CDLT{n}"]]
        plane.wcs.pc = [[h[f"{i}{j}PC{n}"] for j in (1, 2)] for i in (1, 2)]
        plane.wcs.ctype = ["RA---TAN", "DEC--TAN"]
        corner = [float(hdus[2].header[k]) for k in ("CRVAL1P", "CRVAL2P")]
        aperture = (hdus[2].data & 2) > 0
        moved = [float(head.get(k) or 0) for k in ("PMRA", "PMDEC")]
        place = [float(head["RA_OBJ"]), float(head["DEC_OBJ"])]
    return {
        "time": t[good][good_pixels],
        "flux": flux[good_pixels],
        "shape": shape,
        "map": plane,
        "aperture": aperture,
        "corner": corner,
        "position": place,
        "motion": moved,
        "step": float(h["TIMEDEL"]),
    }


def chart(data):
    """The same map as plain numbers, for the tool that weighs the odds."""
    plane = data["map"].wcs
    return {
        **{
            k: np.asarray(getattr(plane, k)).tolist()
            for k in ("crpix", "crval", "cdelt")
        },
        "pc": np.asarray(plane.pc).tolist(),
        "corner": data["corner"],
    }


def used(data):
    """Camera column and row of each pixel summed in the light curve."""
    rows, cols = np.nonzero(data["aperture"])
    return (np.c_[cols, rows] + data["corner"]).tolist()


def locate(data, ra, dec, motion=(0, 0)):
    """Pixel of a catalogue position, moved from 2000 to the observation."""
    years = (np.median(data["time"]) + 2457000 - 2451545) / YEAR
    dec_now = dec + motion[1] * years / 3.6e6
    ra_now = ra + motion[0] * years / 3.6e6 / np.cos(np.radians(dec))
    x, y = data["map"].all_world2pix([[ra_now, dec_now]], 0)[0]
    return float(x), float(y)


def lost(data, centers, duration):
    """Light lost in each passage, averaged, with the error of every pixel."""
    t, flux = data["time"], data["flux"]
    images, errors, outside = [], [], []
    least = max(3, 0.5 * duration / data["step"])
    for center in centers:
        x = abs(t - center) / duration
        inner = flux[x < 0.4]
        left = flux[(x > 0.75) & (x < 1.75) & (t < center)]
        right = flux[(x > 0.75) & (x < 1.75) & (t > center)]
        if min(len(inner) / 0.8, len(left), len(right)) < least:
            continue
        a, b, c = (np.nanmean(v, axis=0) for v in (left, inner, right))
        spread = np.nanstd(np.concatenate([left - a, right - c]), axis=0)
        images.append((a + c) / 2 - b)
        errors.append(spread * np.sqrt(1 / len(inner) + 1 / (len(left) + len(right))))
        outside.append((a + c) / 2)
    if not images:
        return None
    errors = np.array(errors)
    n = len(images)
    difference = np.mean(images, axis=0)
    error = np.sqrt((errors**2).sum(axis=0)) / n
    if n >= 4:
        error = np.maximum(error, np.std(images, axis=0, ddof=1) / np.sqrt(n))
    return difference, error, np.mean(outside, axis=0), n


def spot(shape, x, y, width):
    rows, cols = np.mgrid[: shape[0], : shape[1]]
    return np.exp(-((cols - x) ** 2 + (rows - y) ** 2) / (2 * width**2))


def center(image, error, x, y):
    """Position of one source of light, starting from an expected place."""
    good = np.isfinite(image) & np.isfinite(error) & (error > 0)
    scale = np.nanmax(abs(image[good])) or 1

    def model(p):
        return scale * (p[0] * spot(image.shape, p[1], p[2], p[3]) + p[4])

    def misfit(p):
        return ((image - model(p)) / error)[good]

    rows, cols = image.shape
    tops = [(x, y)]
    peak = np.unravel_index(np.nanargmax(np.where(good, image, -np.inf)), image.shape)
    tops.append((peak[1], peak[0]))
    limits = ([0, -1, -1, 0.5, -1], [5, cols, rows, 1.6, 1])
    fits_ = [
        least_squares(
            misfit,
            np.clip(
                [1, a, b, 0.9, 0], np.add(limits[0], 1e-6), np.subtract(limits[1], 1e-6)
            ),
            bounds=limits,
        )
        for a, b in tops
    ]
    best = min(fits_, key=lambda f: f.cost)
    freedom = max(1, good.sum() - 5)
    chi = 2 * best.cost / freedom
    covariance = np.linalg.pinv(best.jac.T @ best.jac) * max(1, chi)
    return {
        "x": float(best.x[1]),
        "y": float(best.x[2]),
        "width": float(best.x[3]),
        "error": float(np.sqrt(covariance[1, 1] + covariance[2, 2])),
        "snr": float(best.x[0] / np.sqrt(max(covariance[0, 0], 1e-30))),
        "chi": float(chi),
    }


# Half a pixel. Known planets stay below it and most blended pairs above it.
FAR = 10.5
# The map and the shape of a star are never perfect, even for a strong dip.
FLOOR = 1.7
SURE = 3.5
VAGUE = 7.5
# Brighter stars bleed along the columns of the camera and have no center.
BRIGHT = 6.8


def shift(data, centers, duration):
    """How far the lost light is from the star, in arcseconds east and north."""
    result = lost(data, centers, duration)
    if result is None:
        return None
    difference, error, outside, passages = result
    x, y = locate(data, *data["position"], data["motion"])
    if not (0 <= x < data["shape"][1] and 0 <= y < data["shape"][0]):
        return None
    if not (np.isfinite(difference) & (error > 0)).any():
        return None
    found = center(difference, error, x, y)
    here = data["map"].all_pix2world([[x, y]], 0)[0]
    there = data["map"].all_pix2world([[found["x"], found["y"]]], 0)[0]
    east = (there[0] - here[0] + 180) % 360 - 180
    return {
        "east": float(east * np.cos(np.radians(here[1])) * 3600),
        "north": float((there[1] - here[1]) * 3600),
        "error": max(found["error"], 0.01) * ARCSEC,
        "snr": found["snr"],
        "chi": found["chi"],
        "passages": passages,
        "images": (outside, difference, (x, y), (found["x"], found["y"])),
    }


def judge(shifts, magnitude=None):
    """Combine the sectors. The systematic part of the error does not shrink."""
    useful = [s for s in shifts if s and s["snr"] >= 3]
    if not useful or (magnitude is not None and magnitude < BRIGHT):
        return {"verdict": "unsure", "offset": None, "error": None, "sectors": 0}
    weight = np.array([1 / (s["error"] ** 2 + FLOOR**2) for s in useful])
    east, north = (
        float(np.average([s[k] for s in useful], weights=weight))
        for k in ("east", "north")
    )
    offset = float(np.hypot(east, north))
    plain = 1 / np.sqrt(sum(1 / s["error"] ** 2 for s in useful))
    error = float(np.hypot(plain, FLOOR))
    verdict = (
        "other"
        if offset >= FAR and offset / error >= SURE
        else "star"
        if offset < FAR and error <= VAGUE
        else "unsure"
    )
    return {
        "verdict": verdict,
        "offset": round(offset, 2),
        "error": round(error, 2),
        "east": round(east, 2),
        "north": round(north, 2),
        "sectors": len(useful),
    }
