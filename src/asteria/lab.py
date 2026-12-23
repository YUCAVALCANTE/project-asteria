import hashlib
import json
from dataclasses import asdict
from pathlib import Path

import numpy as np

from .physics import Orbit
from .search import phase, prepare, search


def simulate(
    seed=42,
    radius=2,
    period=10,
    inclination=90,
    noise=120,
    target="demo",
    epoch=2,
    inject=True,
):
    if not isinstance(seed, int) or not 0 <= seed < 2**32 or not 10 <= noise <= 1000:
        raise ValueError("Ruído ou semente inválidos")
    source = {"target": target, "mission": "Fictícia", "origin": "Dia 0 simulado"}
    cadence = exposure = 1 / 48
    if target == "demo":
        t = np.arange(4320) / 48
        mask = ~(
            ((t >= 16) & (t < 18)) | ((t >= 41) & (t < 44)) | ((t >= 70) & (t < 71))
        )
        e = np.full_like(t, noise * 1e-6)
        base = (
            1
            + 0.00025 * np.sin(t * 0.53)
            + np.random.default_rng(seed).normal(size=len(t)) * e
        )
    else:
        from .data import observations

        info, t, f, e = observations(target)
        mask = np.ones(len(t), dtype=bool)
        start = t[0]
        t = t - start
        scale = np.median(f)
        base, e = f / scale, e / scale
        cadence, exposure = info["TIMEDEL"], info["exposure_s"] / 86400
        noise = None
        source.update(mission="Kepler", origin_bkjd=float(start), product=info)
    if inject and period > 30:
        raise ValueError("Parâmetros fora do domínio")
    if target == "demo":
        if not inject:
            raise ValueError("Selecione uma estrela real")
        orbit = Orbit(radius, period, inclination, epoch)
        source["star"] = "Hipótese solar • disco uniforme"
    elif inject:
        star = info["catalog"]["ps"][0]
        orbit = Orbit(
            radius,
            period,
            inclination,
            epoch,
            float(star["st_mass"]),
            float(star["st_rad"]),
        )
        source["star"] = star["pl_name"]
    else:
        orbit = None
    source["injected"] = inject
    model = orbit.flux(t, exposure) if inject else np.ones_like(t)
    curve = (t, base * model, e, mask)
    source.update(
        seed=seed if target == "demo" else None,
        noise=noise,
        cadence=cadence,
        exposure=exposure,
        version="asteria-0.1.0",
        model="BLS-1",
        digest=hashlib.sha256(np.array(curve, dtype="<f8").tobytes()).hexdigest(),
    )
    return orbit, curve, source, base, model


def preview(run):
    orbit, curve, source, base, model = run
    t, f, e, m = curve
    _, corrected, _ = prepare(*curve)
    ppm = lambda x: np.round((x[m] - 1) * 1e6, 3).tolist()
    return {
        "source": source,
        "time": t[m].tolist(),
        "base": ppm(base),
        "model": ppm(model),
        "raw": ppm(f),
        "corrected": np.round((corrected - 1) * 1e6, 3).tolist(),
        "error": (e[m] * 1e6).tolist(),
        "axis": orbit.axis if orbit else None,
        "b": orbit.b if orbit else None,
        "duration": orbit.duration if orbit else None,
    }


def evaluate(orbit, curve, peaks):
    t, _, _, m = curve
    times = t[m]
    span = np.ptp(times) if len(times) else 0
    cycles = np.rint((times - orbit.epoch) / orbit.period)
    inside = abs(phase(times, orbit.period, orbit.epoch)) <= orbit.duration / 2
    count = len(np.unique(cycles[inside])) if orbit.duration else 0
    outcome = "Sinal perdido"
    rank = None
    if not orbit.duration:
        outcome = "Órbita sem trânsito"
    elif count < 3 or span < 2 * orbit.period:
        outcome = "Cobertura insuficiente"
    else:
        for i, p in enumerate(peaks):
            if p["events"] < 3 or p["snr"] < 7:
                continue
            ratio = p["period"] / orbit.period
            if (
                abs(ratio - 1) < 0.01
                and abs(phase(p["epoch"], orbit.period, orbit.epoch))
                <= orbit.duration / 2
                and abs(ratio - 1) * span < orbit.duration
            ):
                outcome, rank = "Recuperado", i + 1
                break
            if rank is None and min(abs(ratio / x - 1) for x in (0.5, 2)) < 0.01:
                outcome, rank = "Harmônico", i + 1
    return {"orbit": asdict(orbit), "status": outcome, "observed": count, "rank": rank}


def execute(run):
    orbit, curve, source, _, _ = run
    peaks = search(*curve)
    root = Path("runs") / source["digest"]
    root.mkdir(exist_ok=True, parents=True)
    result = {"source": source, "peaks": peaks}
    (root / "search.json").write_text(json.dumps(result, indent=2, allow_nan=False))
    if orbit is None:
        return result, None
    truth = evaluate(orbit, curve, peaks)
    key = hashlib.sha256(json.dumps(asdict(orbit)).encode()).hexdigest()[:12]
    (root / f"truth-{key}.json").write_text(json.dumps(truth, indent=2))
    return result, truth
