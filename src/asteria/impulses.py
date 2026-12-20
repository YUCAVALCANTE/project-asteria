"""Classify local SAP windows versus Kepler impulsive outlier labels."""

import hashlib

import joblib
import numpy as np
from astropy.io import fits
from sklearn.ensemble import ExtraTreesClassifier

from .batch import CACHE, write
from .search import phase
from .stage3_data import OUT, WORK, read
from .vetting import cutoff, metrics


def shape(values):
    # Same recentering for both classes. Only raw aperture flux enters this vector.
    offset = int(np.argmin(values[10:15])) + 10
    window = values[offset - 10 : offset + 11]
    scale = np.median(np.abs(np.diff(window))) + 1e-9
    return ((window - np.median(np.r_[window[:4], window[-4:]])) / scale).clip(
        -100, 100
    )


def windows(row):
    path = CACHE / "q2" / (row["id"].zfill(9) + ".fits")
    if hashlib.sha256(path.read_bytes()).hexdigest() != row["info"]["raw_sha256"]:
        raise ValueError("FITS modificado")
    data = fits.getdata(path, 1)
    t, flux, q = [np.array(data[k]) for k in ("TIME", "SAP_FLUX", "SAP_QUALITY")]
    label = row["label"]
    p = float(label["koi_period"])
    off = phase(t, p, float(label["koi_time0bk"]))
    duration = float(label["koi_duration"]) / 24
    centers = (
        (abs(off) < row["info"]["TIMEDEL"] / 2) & (q == 0) & (row["group"] == "planet")
    )
    impulsive = ((q & 2048) != 0) & (abs(off) > duration)
    for i in np.flatnonzero(centers | impulsive):
        if i < 12 or i + 12 >= len(t):
            continue
        chunk = slice(i - 12, i + 13)
        if (
            not np.isfinite(flux[chunk]).all()
            or not np.isfinite(t[chunk]).all()
            or np.diff(t[chunk]).max() > 0.031
        ):
            continue
        if centers[i] and np.any(q[chunk] & 2048):
            continue
        yield {
            "id": row["id"],
            "split": row["split"],
            "center": float(t[i]),
            "transit": bool(centers[i]),
            "shape": shape(flux[chunk].astype(float)).tolist(),
        }


def run():
    path = OUT / "windows.json"
    if not path.exists():
        rows = [
            r
            for r in read(OUT / "observations.json")
            if r["split"] != "external" and "info" in r
        ]
        write(path, [w for r in rows for w in windows(r)])
    rows = read(path)
    x = np.array([w["shape"] for w in rows])
    y = np.array([w["transit"] for w in rows])
    split = np.array([w["split"] for w in rows])
    train, val, test = [split == s for s in ("train", "validation", "test")]
    model = ExtraTreesClassifier(
        n_estimators=200,
        min_samples_leaf=4,
        random_state=731,
        class_weight="balanced",
        n_jobs=2,
    )
    model.fit(x[train], y[train])
    cut = cutoff(y[val], model.predict_proba(x[val])[:, 1])
    joblib.dump(model, WORK / "impulse.joblib")
    result = metrics(y[test], model.predict_proba(x[test])[:, 1], cut)
    result.update(
        train=int(train.sum()),
        validation=int(val.sum()),
        stars=len({r["id"] for r in rows if r["split"] == "test"}),
        threshold=cut,
    )
    write(OUT / "impulses.json", result)
    print(result)


if __name__ == "__main__":
    run()
