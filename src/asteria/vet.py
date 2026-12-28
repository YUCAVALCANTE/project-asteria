"""Try to knock a signal down: pixels, realistic transit and false positive odds.

Nothing here prints or saves the name of a star. The caller decides what is
public, and only counts are.
"""

import base64
import io
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np

from . import dips, pixels, sky, transit
from .search import prepare

# Rules 24.2. Published studies use 1.5% to call a planet validated.
VALID = 0.015
WEAK = 0.5
# Giacalone et al. (2021) reject a signal above this one.
NEAR = 0.1
# Longest period, in days, whose wave a sector can show.
TURN = 13
# Waves tried in one period: the whole period, its half, its third and so on.
WAVES = 8
TIMEOUT = 900
# The tool draws random orbits. With a very precise curve almost none of them
# fits and the answer changes at each try, so the precision given has a ceiling.
CLEAR = 5
# Orbits tried by the odds tool when only one passage was seen.
LONGEST = 200


def mass(info):
    """Stellar mass from the surface gravity, or from the radius alone."""
    radius, gravity = info["radius"], info.get("logg")
    if gravity is None:
        return float(np.clip(radius**1.25, 0.1, 3))
    return float(np.clip(10 ** (gravity - 4.438) * radius**2, 0.08, 5))


def wave(rows, signals):
    """Height of the waves that fit in the period, divided by the depth of the dip.

    The search removes slow changes of the star, and what is left of a rotating
    spot can look like a dip. Here only the drift of each stretch is removed.
    The wave is measured with the dips covered, so a planet does not create it.
    """
    parts = []
    for info, curve, *_ in rows:
        signal = signals.get(info["sector"])
        if not signal or not signal["period"] or signal["period"] > TURN:
            continue
        period, epoch, width = (signal[k] for k in ("period", "epoch", "duration"))
        t, y = dips.grid(curve[0], curve[1])
        good = np.isfinite(y)
        t, y = t[good], y[good]
        for cut in np.split(np.arange(len(t)), np.flatnonzero(np.diff(t) > 1) + 1):
            x, v = t[cut], y[cut]
            phase = (x - epoch + period / 2) % period - period / 2
            out = abs(phase) > width
            if out.sum() < 100 or np.ptp(x) < 1.5 * period:
                continue
            place = (x - x.mean()) / np.ptp(x)
            drift = np.polyval(np.polyfit(place[out], v[out], 2), place)
            parts.append((phase / period, v - drift, out, width / period))
    if not parts:
        return None
    width = parts[0][3]
    phase, light, out = (
        np.concatenate(v) for v in zip(*(p[:3] for p in parts), strict=True)
    )
    noise = 1.4826 * np.median(abs(light[out]))
    keep = out & (abs(light) <= 5 * noise)
    # The search can take several turns of a star, or the moment when two waves
    # meet again, as one period. Waves shorter than two dips are left out.
    count = int(np.clip(1 / (2 * width), 2, WAVES))
    fit = np.linalg.lstsq(waves(phase[keep], count), light[keep], rcond=None)[0]
    seen = np.linspace(width, 1 - width, 300)
    depth = next(iter(signals.values()))["depth"]
    return float(np.ptp(waves(seen, count) @ fit) / depth)


def waves(phase, count):
    turn = 2 * np.pi * phase
    terms = [f(n * turn) for n in range(1, count + 1) for f in (np.sin, np.cos)]
    return np.array([np.ones_like(turn), *terms]).T


def passages(item):
    """Sector -> centers, duration, period, epoch and depth of the dips to test."""
    found, level = item["found"], item["level"]
    if level in ("strong", "review"):
        proof = found["verdict"]
        first = next(i for i in found["items"] if i["id"] == proof["id"])["peaks"][0]
        result = {}
        for one in found["items"]:
            for p in one["peaks"]:
                if abs(p["period"] / first["period"] - 1) < 0.01:
                    result[int(one["sector"])] = {
                        "period": p["period"],
                        "epoch": p["epoch"],
                        "duration": p["duration"],
                        "depth": proof["depth"] / 1e6,
                    }
                    break
        return result
    if level == "slow":
        row = found["slow"]
        shared = {
            "period": row["period"],
            "epoch": row["times"][0],
            "duration": row["hours"] / 24,
            "depth": row["depth"] / 1e6,
        }
        return {i["sector"]: shared for i in item["infos"]}
    if level == "stack":
        row = found["slow"]
        shared = {k: row[k] for k in ("period", "epoch")} | {
            "duration": row["hours"] / 24,
            "depth": row["depth"] / 1e6,
        }
        return {i["sector"]: shared for i in item["infos"]}
    return {
        row["sector"]: {
            "period": None,
            "epoch": row["time"],
            "duration": row["hours"] / 24,
            "depth": row["depth"] / 1e6,
        }
        for row in found["lone"]
    }


def centers(signal, t):
    if not signal["period"]:
        return [signal["epoch"]]
    n = (np.array([t[0], t[-1]]) - signal["epoch"]) / signal["period"]
    return (
        signal["epoch"]
        + np.arange(np.ceil(n[0]), np.floor(n[1]) + 1) * (signal["period"])
    )


def look(info, signal):
    """The pixel images of one sector. None when the file cannot be used."""
    try:
        data = pixels.cube(info["url"].removeprefix(sky.BUCKET))
        result = pixels.shift(data, centers(signal, data["time"]), signal["duration"])
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return None
    return result and result | {
        "sector": info["sector"],
        "chart": pixels.chart(data),
        "used": pixels.used(data),
        "aperture": data["aperture"],
    }


def folded(rows, signals):
    """One average passage from every sector where the signal was seen."""
    times, light = [], []
    signal = next(iter(signals.values()))
    for info, curve, _ in rows:
        if info["sector"] not in signals:
            continue
        own = signals[info["sector"]]
        t, y, _ = prepare(*curve)
        period = own["period"] or 1e4
        times.append((t - own["epoch"] + period / 2) % period - period / 2)
        light.append(y)
    if not times:
        return None
    return transit.fold(
        np.concatenate(times), np.concatenate(light), 1e5, 0, signal["duration"]
    )


def span(signal, rows):
    """Shortest and longest orbit allowed by a single passage."""
    gaps = [
        max(signal["epoch"] - t[0], t[-1] - signal["epoch"])
        for _, (t, *_), _ in rows
        if t[0] <= signal["epoch"] <= t[-1]
    ]
    return [round(float(max([*gaps, 5])), 2), LONGEST]


def attempt(job):
    """One star in its own process. A failure says nothing about its reason."""
    item, load = job
    try:
        return examine(item, load[0](*load[1:]))
    except Exception:  # noqa: BLE001 - a trace in the log could name the star
        return None


def repeated(item):
    """Other dips like a single one, in light that the pipeline had set aside."""
    if item["level"] != "lone":
        return []
    event, times = item["found"]["lone"][0], []
    for info in item["infos"]:
        try:
            t, y = sky.raw(info["url"].removeprefix(sky.BUCKET))
            times += dips.echoes(t, y, event["depth"], event["hours"])
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            continue
    known = [e["time"] for e in item["found"]["lone"]]
    return sorted(times) if len(times) > len(known) else []


def examine(item, rows):
    """Pixels and transit of one star, plus the question for the odds tool."""
    if not rows:
        raise ValueError("Curvas indisponíveis")
    signals = passages(item)
    infos = {r[0]["sector"]: r[0] for r in rows}
    first = next(iter(infos.values()))
    # With many sectors, only the clearest ones pay for the download of the pixels.
    chosen = item.get("closest") or infos
    seen = [look(infos[n], s) for n, s in signals.items() if n in infos and n in chosen]
    seen = [s for s in seen if s]
    result = {
        "pixels": pixels.judge(seen, first["magnitude"]),
        "images": seen,
        "echoes": repeated(item),
        "fit": None,
        "case": None,
    }
    signal = next(iter(signals.values()))
    curve = folded(rows, signals)
    if curve is None or first["radius"] is None:
        return result
    if signal["period"]:
        result["fit"] = transit.fit(
            curve,
            signal["period"],
            signal["depth"],
            mass(first),
            first["radius"],
            first["teff"],
        )
    if seen:
        result["case"] = question(first, signal, curve, seen, result["pixels"], rows)
    return result


def question(info, signal, curve, seen, place, rows):
    ra, dec = info["position"]
    case = {
        "tic": info["tic"],
        "position": [ra, dec],
        "maps": [s["chart"] for s in seen],
        "apertures": [s["used"] for s in seen],
        "period": signal["period"] or span(signal, rows),
        "depth": signal["depth"],
        "time": curve[0].tolist(),
        "flux": curve[1].tolist(),
        "error": max(curve[2], signal["depth"] / CLEAR),
        "exposure": curve[3],
    }
    if place["verdict"] == "star":
        # Only neighbours where the pixels allow the light to be lost remain.
        east = place["east"] / 3600 / np.cos(np.radians(dec))
        case["place"] = [ra + east, dec + place["north"] / 3600]
        case["within"] = max(pixels.FAR, 3 * place["error"])
    return case


def odds(cases):
    """Ask the published tool, which lives in another environment."""
    python = os.getenv("ASTERIA_ODDS")
    cases = {k: v for k, v in cases.items() if v}
    if not python or not cases:
        return {}
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        answers = pool.map(partial(ask, python), cases.values())
        return {k: v for k, v in zip(cases, answers, strict=True) if v}


def ask(python, case):
    """One star per call, so that a slow one does not cost the others."""
    script = Path(__file__).with_name("odds.py")
    with tempfile.TemporaryDirectory() as folder:
        source, target = Path(folder) / "in.json", Path(folder) / "out.json"
        source.write_text(json.dumps({"star": case}))
        try:
            subprocess.run(
                [python, "-I", str(script), str(source), str(target)],
                check=True,
                timeout=TIMEOUT,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            answer = json.loads(target.read_text())["star"]
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            return None
    return answer if "fpp" in answer else None


def small(value):
    return "< 0.001" if value < 0.001 else f"= {value:.3f}"


def percent(value):
    return "menos de 0,1%" if value < 0.001 else f"{100 * value:.1f}%".replace(".", ",")


PLACE = {
    "star": "A luz perdida sai do lugar desta estrela",
    "other": "A luz perdida sai de outro lugar, provavelmente de uma vizinha",
    "unsure": "Os pixels não permitem decidir de onde sai a luz perdida",
}


def checks(result, chance):
    """Conditions that a strong signal must also meet."""
    rows = [
        (
            "Nos pixels, a luz perdida sai desta estrela",
            result["pixels"]["verdict"] == "star",
        )
    ]
    if result.get("echoes"):
        rows.append(("Queda única também na luz bruta", False))
    if chance:
        rows.append(
            (
                f"Chance de falso positivo abaixo de {WEAK:.0%} (TRICERATOPS)",
                chance["fpp"] < WEAK,
            )
        )
        rows.append(
            (
                f"Chance de vir de uma estrela vizinha abaixo de {NEAR:.0%} (TRICERATOPS)",
                chance["nfpp"] < NEAR,
            )
        )
    return rows


def facts(result, chance):
    """Lines in Portuguese for the private message."""
    place, fit = result["pixels"], result["fit"]
    lines = ["Tentativas de derrubar o sinal", PLACE[place["verdict"]] + "."]
    if place["offset"] is not None:
        lines.append(
            f"Distância até a estrela: {place['offset']:.1f} ± {place['error']:.1f} segundos de arco, em {place['sectors']} setor(es). Um pixel tem 21."
        )
    if times := result.get("echoes"):
        period = dips.rhythm(times)
        lines.append(
            f"Na luz bruta há {len(times)} quedas parecidas"
            + (f", a cada {period:.3f} dias" if period else "")
            + ". O sinal se repete e pode ser uma estrela dupla."
        )
    if fit:
        lines.append(
            f"Ajuste de trânsito: {fit['radius']:.1f} (+{fit['plus']:.1f} -{fit['minus']:.1f}) vezes o raio da Terra, sem corrigir luz de vizinhas."
        )
        if fit["grazing"] > 0.5:
            lines.append(
                "O ajuste prefere um objeto que só raspa a borda da estrela, então o tamanho real pode ser bem maior."
            )
    if chance:
        lines.append(
            f"Chance de falso positivo: {percent(chance['fpp'])} no total e {percent(chance['nfpp'])} por estrela vizinha. Estudos publicados pedem menos de 1,5% para validar um planeta."
        )
    else:
        lines.append("Chance de falso positivo: não foi possível calcular.")
    return lines


def english(result, chance):
    """The same results, ready for the message to astronomers."""
    place, fit = result["pixels"], result["fit"]
    lines = []
    if place["offset"] is not None:
        lines.append(
            f"Difference-image centroid: {place['offset']:.1f} +/- {place['error']:.1f} arcsec from the target ({place['sectors']} sector(s))."
        )
    else:
        lines.append("The difference-image centroid was inconclusive.")
    if fit:
        lines.append(
            f"Transit fit (circular orbit, TIC stellar radius, no dilution correction): Rp = {fit['radius']:.1f} (+{fit['plus']:.1f} -{fit['minus']:.1f}) Earth radii, b = {fit['impact']:.2f}."
        )
    if chance:
        lines.append(
            f"TRICERATOPS: FPP {small(chance['fpp'])}, NFPP {small(chance['nfpp'])} (no high-resolution imaging)."
        )
    else:
        lines.append("A false positive probability has not been computed.")
    return lines


def summary(result, chance, tic):
    """What the private message needs, as plain data."""
    if not result:
        return None
    return {
        "checks": checks(result, chance),
        "facts": facts(result, chance),
        "english": english(result, chance),
        "image": picture(result, tic),
    }


def recheck(tic, items, proof, infos, listed=None):
    """The same tests for a signal of the weekly monitor."""
    from .dossier import attach

    rows = []
    for info in infos:
        name = f"{int(tic):016}"
        folder = "/".join(name[i : i + 4] for i in range(0, 16, 4))
        key = f"tess/public/tid/s{info['sector']:04}/{folder}/{info['product']}"
        try:
            detail, (t, f, e, m), extra = sky.fetch(
                "short", int(tic), info["sector"], key
            )
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            continue
        level = np.median(f)
        if level > 0:
            rows.append((detail, (t, f / level, e / level, m), extra))
    if not rows:
        return None
    item = {
        "tic": int(tic),
        "level": "review",
        "found": {"verdict": proof, "items": items},
        "infos": [r[0] for r in rows],
    }
    try:
        result = examine(item, rows)
    except (OSError, ValueError, KeyError, IndexError, TypeError, ArithmeticError):
        return None
    chance = odds({tic: result["case"]}).get(tic)
    answer = summary(result, chance, tic)
    # The message is dropped later unless Gaia shows a single star without orbit.
    tests = [
        ("Estrela fora das listas de candidatos TOI e CTOI", listed == []),
        ("Uma única fonte Gaia no lugar, sem órbita dupla registrada", True),
        *proof["checks"],
        *answer["checks"],
    ]
    answer["dossier"], answer["ephemeris"] = attach(item, rows, result, chance, tests)
    return answer


def picture(result, tic):
    """Star outside the dip and the light that was lost, side by side."""
    seen = result["images"]
    if not seen:
        return None
    import matplotlib as mpl

    mpl.use("Agg")
    from matplotlib import pyplot as plt

    figure, axes = plt.subplots(
        len(seen), 2, figsize=(8, 3.6 * len(seen)), layout="constrained", squeeze=False
    )
    for line, one in zip(axes, seen, strict=True):
        outside, lost, star, dip = one["images"]
        for axis, image, title in zip(
            line,
            (outside, lost),
            ("Fora da queda", "Luz perdida na queda"),
            strict=True,
        ):
            axis.imshow(image, origin="lower", cmap="Blues")
            axis.contour(
                one["aperture"].astype(float), [0.5], colors="#777", linewidths=1
            )
            axis.plot(
                *star, "o", mfc="none", mec="#d1495b", ms=12, mew=2, label="Estrela"
            )
            axis.plot(*dip, "x", color="#e08a00", ms=10, mew=3, label="Centro da queda")
            axis.set_xlim(-0.5, image.shape[1] - 0.5)
            axis.set_ylim(-0.5, image.shape[0] - 0.5)
            axis.set_title(f"TIC {tic} · setor {one['sector']} · {title}", fontsize=9)
            axis.tick_params(labelsize=7)
    axes[0][0].legend(fontsize=8)
    file = io.BytesIO()
    figure.savefig(file, format="png", dpi=110)
    plt.close(figure)
    return base64.b64encode(file.getvalue()).decode()
