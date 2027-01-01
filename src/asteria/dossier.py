"""One PDF in English with everything an astronomer needs to judge a signal.

The file goes only in the private message. The public example uses a planet
that is already known.
"""

import base64
import io
import textwrap

import numpy as np

from . import dips, transit
from .alerts import ABOUT, SITE, WHERE
from .search import phase, prepare

INK, MUTED, BLUE, RED = "#121823", "#5b6472", "#2f6f9f", "#d1495b"
# TOI-2384 b, a confirmed planet that the search finds without help.
EXAMPLE = "382602147"
HOME = "yucavalcante.com"
PAPER = (8.27, 11.69)
# Beginning of each check in Portuguese and its reading for the astronomers.
CHECKS = (
    ("Estrela fora das listas", "Not in the TOI or CTOI lists"),
    ("Uma única fonte Gaia", "Single Gaia DR3 source within 1 arcsec, no known orbit"),
    (
        "Velocidade estável",
        "No significant Gaia radial velocity variation within 10.5 arcsec",
    ),
    ("Queda maior que a onda", "Dip deeper than any stellar wave at the same period"),
    ("Queda abaixo do brilho", "Light falls below the normal level of the star"),
    ("Mesmo brilho antes", "Same light level before and after the passage"),
    ("Sinal forte mesmo sem rampas", "Still strong without passages on a light ramp"),
    ("Tamanho compatível", "Size compatible with a planet (up to 22 Earth radii)"),
    ("Queda em pelo menos 80%", "Dip present in at least 80% of the observed passages"),
    ("Sem queda relevante a meia órbita", "No significant dip at half phase"),
    ("Profundidade de até 2,5%", "Depth of at most 2.5%"),
    ("Duração menor", "Duration shorter than the 6-hour limit of the search"),
    ("Nota da IA", "Classifier score in the range of confirmed planets"),
    ("Nos pixels", "Difference-image centroid on the target star"),
    ("Queda única também", "Single dip in the uncorrected light as well"),
    ("Queda presente nas duas metades", "Dip present in both halves of the data"),
    ("Pixels examinados", "Pixels examined"),
    ("Chance de falso positivo", "TRICERATOPS false positive probability below 50%"),
    ("Chance de vir", "TRICERATOPS nearby false positive probability below 10%"),
)


def translate(name):
    return next((e for start, e in CHECKS if name.startswith(start)), name)


def ephemeris(item, rows, result, signals):
    """Refined period and epoch. None when a single passage was seen."""
    if item["level"] == "stack":
        # One passage is too faint to be measured, so the errors come from the sum.
        row = item["found"]["slow"]
        return {k: row[k] for k in ("period", "periodError", "epoch", "epochError")} | {
            "passages": len(row["times"]),
            "sectors": sorted(signals),
        }
    if not result["fit"]:
        return None
    parts = {}
    for info, curve, _ in rows:
        if info["sector"] in signals:
            t, y, _ = prepare(*curve)
            parts[info["sector"]] = (t, y, signals[info["sector"]], info["TIMEDEL"])
    sectors = sorted(parts)
    if item["level"] == "slow" and parts:
        # One passage per sector, so the sectors are read as a single curve.
        series = [parts[n] for n in sectors]
        t, y = (np.concatenate([s[i] for s in series]) for i in (0, 1))
        parts = {sectors[0]: (t, y, series[0][2], max(s[3] for s in series))}
    found = transit.ephemeris(parts, result["fit"]["best"], rows[0][0].get("teff"))
    if found and item["level"] == "slow":
        found["sectors"] = sectors
    return found


def number(value, digits, error=None):
    text = f"{value:.{digits}f}"
    return text if error is None else f"{text} ± {error:.{digits}f}"


def small(value):
    return "< 0.001" if value < 0.001 else f"{value:.3f}"


def sectors(numbers):
    if len(numbers) > 6:
        return f"{len(numbers)} sectors from {numbers[0]} to {numbers[-1]}"
    return "sectors " + ", ".join(map(str, numbers))


def digits(error):
    """Decimal places that show two digits of the error."""
    return int(np.clip(1 - np.floor(np.log10(error)), 1, 8)) if error > 0 else 5


def parameters(info, signals, found, result, chance):
    """Label and value of each measure, in the order of the first page."""
    signal = next(iter(signals.values()))
    fit, place = result["fit"], result["pixels"]
    ra, dec = info["position"]

    def value(key, unit="", places=2):
        v = info.get(key)
        return "not available" if v is None else f"{v:.{places}f}{unit}"

    star = [
        ("TIC", str(info["tic"])),
        ("RA, Dec (J2000, deg)", f"{ra:.6f}, {dec:.6f}"),
        ("TESS magnitude", value("magnitude")),
        ("Radius (TIC)", value("radius", " solar radii")),
        ("Effective temperature (TIC)", value("teff", " K", 0)),
    ]
    if found:
        p, e = digits(found["periodError"]), digits(found["epochError"])
        orbit = [
            ("Period (days)", number(found["period"], p, found["periodError"])),
            (
                "Transit epoch (BJD, TDB)",
                number(2457000 + found["epoch"], e, found["epochError"]),
            ),
            (
                "Passages used",
                f"{found['passages']}, {sectors(found['sectors'])}",
            ),
        ]
    elif signal["period"]:
        orbit = [
            ("Period (days, no error estimate)", f"{signal['period']:.5f}"),
            ("Transit epoch (BJD, TDB)", f"{2457000 + signal['epoch']:.4f}"),
        ]
    else:
        times = ", ".join(f"{2457000 + s['epoch']:.4f}" for s in signals.values())
        orbit = [("Period", "unknown"), ("Dip times (BJD, TDB)", times)]
    orbit += [
        ("Duration (box search)", f"{signal['duration'] * 24:.1f} hours"),
        ("Depth (box search)", f"{signal['depth'] * 1e6:.0f} ppm"),
    ]
    if fit:
        orbit += [
            (
                "Planet radius",
                f"{fit['radius']:.1f} +{fit['plus']:.1f} -{fit['minus']:.1f} Earth radii",
            ),
            (
                "Radius ratio, impact parameter",
                f"{fit['ratio']:.4f}, {fit['impact']:.2f}",
            ),
        ]
    tests = [
        (
            "Centroid offset",
            "inconclusive"
            if place["offset"] is None
            else f"{place['offset']:.1f} ± {place['error']:.1f} arcsec, {place['sectors']} sector(s)",
        ),
        (
            "TRICERATOPS FPP, NFPP",
            f"{small(chance['fpp'])}, {small(chance['nfpp'])}"
            if chance
            else "not computed",
        ),
    ]
    return [("Star", star), ("Signal", orbit), ("Tests", tests)]


LIMITS = (
    "This is a candidate signal found by an automated search. It is not a confirmed or validated planet.",
    "A neighbour closer than about half a TESS pixel (10 arcsec) cannot be separated. No ground-based photometry, spectroscopy or high-resolution imaging was obtained.",
    "The transit fit assumes a circular orbit, approximate limb-darkening coefficients and the TIC stellar radius. The light of neighbours was not corrected beyond the pipeline correction.",
    "The false positive probability uses reduced photometric precision to keep the random sampling stable, so it should not be compared directly with the 1.5% validation threshold.",
)


def first_page(plt, title, tag, tables, checks):
    figure = plt.figure(figsize=PAPER)
    figure.text(0.09, 0.94, title, size=19, weight="bold", color=INK)
    figure.text(0.09, 0.918, tag, size=9.5, color=MUTED)
    y = 0.875

    def heading(text):
        figure.text(0.09, y, text, size=12, weight="bold", color=INK)

    for name, rows in tables:
        heading(name)
        for label, value in rows:
            y -= 0.0205
            figure.text(0.09, y, label, size=9.5, color=MUTED)
            figure.text(0.42, y, value, size=9.5, color=INK)
        y -= 0.036
    passed = sum(ok for _, ok in checks)
    heading(f"Automated checks: {passed} of {len(checks)} passed")
    for name, ok in checks:
        y -= 0.0205
        figure.text(
            0.09,
            y,
            "pass" if ok else "FAIL",
            size=9.5,
            color=INK if ok else RED,
            weight="normal" if ok else "bold",
        )
        figure.text(0.15, y, translate(name), size=9.5, color=INK)
    y -= 0.036
    heading("About Asteria")
    text = ABOUT.replace("that I develop", f"developed by the author of {HOME}")
    for part in [*textwrap.wrap(text, 100), *WHERE]:
        y -= 0.018
        figure.text(0.09, y, part, size=9, color=INK)
    figure.text(
        0.09, 0.04, f"Asteria · open-source search · {SITE}", size=8, color=MUTED
    )
    return figure


def style(axis, title, x):
    axis.set_title(title, loc="left", fontsize=9.5, color=INK)
    axis.set_xlabel(x, fontsize=8)
    axis.set_ylabel("Relative flux", fontsize=8)
    axis.tick_params(labelsize=7.5)
    axis.ticklabel_format(useOffset=False)
    axis.spines[["top", "right"]].set_visible(False)


def average(x, y, width):
    index = np.floor(x / width).astype(int)
    values = np.unique(index)
    return (values + 0.5) * width, np.array([y[index == i].mean() for i in values])


def curves_page(plt, rows, signals, fit, teff, shown=None):
    """Whole curves, then the dips with the model, by parity and half an orbit away."""
    figure = plt.figure(figsize=PAPER, layout="constrained")
    figure.get_layout_engine().set(rect=(0.06, 0.04, 0.88, 0.92), hspace=0.03)
    # A star with dozens of sectors shows a few of them, but folds them all.
    plain = {r[0]["sector"] for r in rows} if not shown else set(shown[:3])
    count = len(plain)
    grid = figure.add_gridspec(count + 2, 2, height_ratios=[1] * count + [1.7, 1.2])
    series = []
    for info, curve, _ in rows:
        own = prepare(*curve)
        signal = signals.get(info["sector"])
        if signal:
            series.append((info["sector"], own[0], own[1], signal))
        if info["sector"] not in plain:
            continue
        t, y = dips.grid(*own[:2])
        axis = figure.add_subplot(grid[len(figure.axes), :])
        axis.plot(t, y, ".", ms=1.6, color=BLUE, rasterized=True)
        if signal:
            low = np.nanmin(y)
            for c in marks(signal, t):
                axis.plot(c, low, "^", ms=4, color=RED)
        style(axis, f"Sector {info['sector']}", "Time (BJD - 2457000, days)")
    signal = next(iter(signals.values()))
    hours = signal["duration"] * 24
    reach = 2.5 * hours

    def fold(shift=0.0, parity=None):
        xs, ys = [], []
        for _, t, y, s in series:
            period = s["period"] or 1e4
            x = phase(t, period, s["epoch"] + shift * period) * 24
            keep = abs(x) < reach
            if parity is not None:
                turn = np.round((t - s["epoch"]) / period).astype(int)
                keep &= turn % 2 == parity
            xs.append(x[keep])
            ys.append(y[keep])
        return np.concatenate(xs), np.concatenate(ys)

    axis = figure.add_subplot(grid[count, :])
    x, y = fold()
    axis.plot(x, y, ".", ms=2, color=MUTED, alpha=0.35, rasterized=True)
    middle = average(x, y, hours / 8)
    axis.plot(*middle, "o", ms=4, color=BLUE, label="Average")
    if shown:
        # A small planet would vanish on the scale of the individual points.
        room = 4 * signal["depth"]
        axis.set_ylim(1 - room, 1 + room / 2)
    if fit:
        fine = np.linspace(-reach, reach, 400) / 24
        k, b, orbit, middle = fit["best"]
        model = transit.curve(
            fine, signal["period"], k, b, orbit, middle, transit.darkening(teff), 0.002
        )
        axis.plot(fine * 24, model, color=RED, lw=1.6, label="Transit model")
    axis.legend(fontsize=8, frameon=False)
    names = sectors([s[0] for s in series])
    style(axis, f"All dips together, {names}", "Hours from the center")
    if signal["period"]:
        left, right = (figure.add_subplot(grid[count + 1, i]) for i in (0, 1))
        for parity, color, name in ((0, BLUE, "Even"), (1, RED, "Odd")):
            x, y = fold(parity=parity)
            if len(x):
                left.plot(
                    *average(x, y, hours / 5), "o-", ms=3, lw=1, color=color, label=name
                )
        left.legend(fontsize=8, frameon=False)
        style(left, "Odd and even dips", "Hours from the center")
        x, y = fold(shift=0.5)
        if len(x):
            right.plot(*average(x, y, hours / 5), "o-", ms=3, lw=1, color=BLUE)
        right.set_ylim(left.get_ylim())
        style(right, "Half an orbit later", "Hours from half phase")
    return figure


def marks(signal, t):
    from .vet import centers

    return [c for c in centers(signal, t) if t[0] <= c <= t[-1]]


def last_page(plt, seen, urls):
    """Difference images, limitations and the way to repeat everything."""
    figure = plt.figure(figsize=PAPER)
    seen = seen[:2]
    top = 0.94
    if seen:
        figure.text(0.09, top, "Difference images", size=12, weight="bold", color=INK)
        text = "Circle: catalogue position of the star. Cross: center of the lost light. Outline: aperture."
        figure.text(0.09, top - 0.02, text, size=8.5, color=MUTED)
        for i, one in enumerate(seen):
            outside, lost, star, dip = one["images"]
            for j, (image, title) in enumerate(
                ((outside, "outside the dip"), (lost, "lost during the dip"))
            ):
                axis = figure.add_axes((0.09 + 0.43 * j, 0.685 - 0.255 * i, 0.38, 0.21))
                axis.imshow(image, origin="lower", cmap="Blues")
                axis.contour(
                    one["aperture"].astype(float), [0.5], colors=MUTED, linewidths=1
                )
                axis.plot(*star, "o", mfc="none", mec=RED, ms=11, mew=1.8)
                axis.plot(*dip, "x", color="#e08a00", ms=9, mew=2.5)
                axis.set_xlim(-0.5, image.shape[1] - 0.5)
                axis.set_ylim(-0.5, image.shape[0] - 0.5)
                axis.set_title(f"Sector {one['sector']}, {title}", fontsize=8.5)
                axis.tick_params(labelsize=7)
        top = 0.64 - 0.255 * (len(seen) - 1)

    def block(title, lines, y, size=8.5):
        figure.text(0.09, y, title, size=12, weight="bold", color=INK)
        for line in lines:
            wrapped = textwrap.wrap(line, 105) or [""]
            for part in wrapped:
                y -= 0.0165
                figure.text(0.09, y, part, size=size, color=INK)
            y -= 0.005
        return y - 0.03

    y = block("Limitations", LIMITS, top)
    block(
        "Data and method",
        [
            "Light curves (public, MAST):",
            *(
                [f"{len(urls)} files, 2-minute cadence, all from this star at MAST."]
                if len(urls) > 6
                else (u.rsplit("/", 1)[-1] for u in urls)
            ),
            "Vetting tool: TRICERATOPS 1.1.0 (Giacalone et al. 2021). Stellar parameters: TESS Input Catalog.",
        ],
        y,
    )
    return figure


def build(item, rows, result, chance, checks, example=None, previews=None):
    """The PDF as bytes, plus the refined orbit for the text of the message."""
    import matplotlib as mpl

    mpl.use("Agg")
    from matplotlib import pyplot as plt
    from matplotlib.backends.backend_pdf import PdfPages

    from .vet import passages

    signals = passages(item)
    info = rows[0][0]
    found = ephemeris(item, rows, result, signals)
    tables = parameters(info, signals, found, result, chance)
    title = f"Transit candidate on TIC {info['tic']}"
    tag = "Candidate signal for expert review. Not a confirmed planet."
    if example:
        title = f"Example dossier: {example}"
        tag = "Format demonstration with a planet that is already known. Nothing to submit."
    pages = [
        first_page(plt, title, tag, tables, checks),
        curves_page(
            plt, rows, signals, result["fit"], info.get("teff"), item.get("closest")
        ),
        last_page(plt, result["images"], [r[0]["url"] for r in rows]),
    ]
    file = io.BytesIO()
    with PdfPages(file, metadata={"Title": title, "CreationDate": None}) as pdf:
        for place, page in enumerate(pages, 1):
            pdf.savefig(page, dpi=170)
            if previews:
                page.savefig(previews / f"dossier-example-{place}.webp", dpi=110)
            plt.close(page)
    return file.getvalue(), found


def attach(item, rows, result, chance, checks):
    """File ready for the message. A failure must not hold the signal back."""
    try:
        content, found = build(item, rows, result, chance, checks)
    except Exception:  # noqa: BLE001 - a trace in the log could name the star
        return None, None
    name = f"TIC-{item['tic']}-dossier.pdf"
    return {"filename": name, "content": base64.b64encode(content).decode()}, found


def example(folder):
    """Public sample with a known planet, from the same code as the private file."""
    from . import sky, trials, vet, wide
    from .batch import ROOT
    from .monitor import read

    stars = read(ROOT / "watch" / "benchmark.json")["stars"]
    star = {EXAMPLE: stars[EXAMPLE]}
    numbers = {s["sector"] for s in star[EXAMPLE]["sectors"]}
    case = trials.cases(star, {n: sky.curves(n) for n in numbers})[0]
    wide.start()
    item = wide.examine(("short", case["tic"], case["files"], None))
    rows = wide.load("short", case["tic"], case["files"])
    result = vet.examine(item, rows)
    chance = vet.odds({"star": result["case"]}).get("star")
    if not chance:
        raise ValueError("Chance de engano indisponível")
    nearby = wide.gaia(rows[0][0]["position"])
    checks = wide.gates(item, nearby, result, listed=True, curves=rows) + vet.checks(
        result, chance
    )
    content, _ = build(item, rows, result, chance, checks, case["name"], folder)
    (folder / "dossier-example.pdf").write_bytes(content)


if __name__ == "__main__":
    from .batch import ROOT

    example(ROOT / "watch")
