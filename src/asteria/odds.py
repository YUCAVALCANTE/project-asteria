"""Chance that something other than a planet makes the dip, with TRICERATOPS.

This file runs in its own environment, because the published tool (Giacalone et
al. 2021) needs old libraries. It reads one JSON file and writes another, and
never prints the name of the star.
"""

import contextlib
import json
import os
import socket
import sys
import tempfile
import warnings
from pathlib import Path

DRAWS = 200_000
REPEATS = 3


def nearby(stars, kept):
    """Stars that the pixel check could not rule out. The target always stays."""
    return [int(i) for i in stars[1:] if int(i) not in kept]


def by_position(tic, ra, dec):
    """Search the TESS catalogue by position, without a second name service."""
    from astropy.coordinates import SkyCoord
    from triceratops import triceratops

    catalogue = getattr(triceratops.Catalogs, "original", triceratops.Catalogs)

    class Local:
        original = catalogue

        @staticmethod
        def query_object(_, radius, catalog):
            place = SkyCoord(ra, dec, unit="deg")
            rows = catalogue.query_region(place, radius=radius, catalog=catalog)
            # The tool expects the target in the first line.
            own = [str(i) == str(tic) for i in rows["ID"]]
            if not any(own):
                raise ValueError("Estrela fora do catálogo")
            first = own.index(True)
            return rows[[first, *(i for i in range(len(rows)) if i != first)]]

    triceratops.Catalogs = Local
    return triceratops


def chart(row, stars):
    """Column and row of every star on the camera, from the map of one sector."""
    from astropy.wcs import WCS

    plane = WCS(naxis=2)
    for key in ("crpix", "crval", "cdelt", "pc"):
        setattr(plane.wcs, key, row[key])
    plane.wcs.ctype = ["RA---TAN", "DEC--TAN"]
    places = stars[["ra", "dec"]].to_numpy(dtype=float)
    return plane.all_world2pix(places, 0) + row["corner"]


def weigh(case):
    import numpy as np

    triceratops = by_position(case["tic"], *case["position"])
    star = triceratops.target(ID=case["tic"], sectors=np.array([], dtype=int))
    # The images were already read by the pixel check. Only the map is needed.
    star.pix_coords = [chart(m, star.stars) for m in case["maps"]]
    if case.get("place"):
        ra, dec = case["place"]
        x = (star.stars["ra"] - ra) * np.cos(np.radians(dec))
        far = np.hypot(x, star.stars["dec"] - dec) * 3600 > case["within"]
        kept = {int(i) for i in star.stars["ID"][~far]}
        star.remove_star(np.array(nearby(star.stars["ID"], kept)))
    star.calc_depths(case["depth"], [np.array(a) for a in case["apertures"]])
    first = star.stars.iloc[0]
    if not np.isfinite([first[k] for k in ("mass", "rad", "Teff")]).all():
        raise ValueError("Estrela sem massa, raio ou temperatura")
    tries = []
    for seed in range(REPEATS):
        np.random.seed(seed)
        star.calc_probs(
            np.array(case["time"]),
            np.array(case["flux"]),
            case["error"],
            case["period"] if np.isscalar(case["period"]) else np.array(case["period"]),
            N=DRAWS,
            verbose=0,
            exptime=case["exposure"],
            nsamples=5,
            parallel=True,
        )
        if star.FPP_degenerate or star.trilegal_fname is None:
            raise ValueError("Cálculo sem resultado")
        tries.append((float(star.FPP), float(star.NFPP)))
    table = star.probs.groupby("scenario")["prob"].sum().sort_values(ascending=False)
    if not "".join(table.index[:1]):
        raise ValueError("Nenhuma simulação parecida com a curva")
    fpp, nfpp = np.mean(tries, axis=0)
    return {
        "fpp": float(fpp),
        "nfpp": float(nfpp),
        "spread": float(np.std([t[0] for t in tries])),
        "stars": int((star.stars["tdepth"] > 0).sum()),
        "mass": float(first["mass"]),
        "teff": float(first["Teff"]),
        "scenarios": {str(k): round(float(v), 4) for k, v in table.head(4).items()},
    }


def main(source, target):
    cases = json.loads(Path(source).read_text())
    target = Path(target).resolve()
    results = {}
    warnings.simplefilter("ignore")
    # The catalogue servers sometimes accept a connection and never answer.
    socket.setdefaulttimeout(120)
    with tempfile.TemporaryDirectory() as folder, open(os.devnull, "w") as quiet:
        os.chdir(folder)
        for name, case in cases.items():
            try:
                with (
                    contextlib.redirect_stdout(quiet),
                    contextlib.redirect_stderr(quiet),
                ):
                    results[name] = weigh(case)
            except Exception as exc:  # noqa: BLE001 - one star must not stop the rest
                results[name] = {"failure": type(exc).__name__}
                if os.getenv("ASTERIA_DEBUG"):
                    results[name]["detail"] = repr(exc)
        os.chdir("/")
    target.write_text(json.dumps(results))
    print("Probabilidades", sum("fpp" in r for r in results.values()), len(results))


if __name__ == "__main__":
    main(*sys.argv[1:])
