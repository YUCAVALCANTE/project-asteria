"""Fit a realistic transit, with a darker stellar edge, to estimate the size."""

import numpy as np
from scipy.optimize import least_squares

EARTH = 109.076
RINGS, TURNS = 10, 20
STEPS = 6000


def darkening(teff):
    """Approximate quadratic terms in the TESS band (Claret 2017, solar metals)."""
    grid = (3000, 3500, 4000, 5000, 6000, 7000, 8000)
    first = (0.25, 0.25, 0.35, 0.36, 0.27, 0.21, 0.18)
    second = (0.31, 0.30, 0.22, 0.20, 0.26, 0.29, 0.28)
    return tuple(float(np.interp(teff or 5700, grid, v)) for v in (first, second))


# Points of equal area on the disk of the planet.
_angle = np.arange(TURNS) * 2 * np.pi / TURNS
_ring = np.sqrt((np.arange(RINGS) + 0.5) / RINGS)
_x = (_ring[:, None] * np.cos(_angle + np.arange(RINGS)[:, None] * 0.13)).ravel()
_y = (_ring[:, None] * np.sin(_angle + np.arange(RINGS)[:, None] * 0.13)).ravel()


def hidden(z, k, u):
    """Share of the star's light behind a planet of radius k at distance z."""
    z = np.asarray(z, dtype=float)[:, None]
    square = (z + k * _x) ** 2 + (k * _y) ** 2
    mu = np.sqrt(np.clip(1 - square, 0, None))
    light = (1 - u[0] * (1 - mu) - u[1] * (1 - mu) ** 2) * (square < 1)
    return k**2 * light.mean(axis=1) / (1 - u[0] / 3 - u[1] / 6)


def curve(t, period, k, b, axis, middle, u, exposure):
    """Relative light of a circular orbit, averaged during each exposure."""
    parts = 5
    times = np.asarray(t)[:, None] + exposure * (np.arange(parts) - parts // 2) / parts
    angle = 2 * np.pi * (times - middle) / period
    z = np.hypot(axis * np.sin(angle), b * np.cos(angle))
    front = np.cos(angle) > 0
    loss = np.zeros(z.shape)
    near = front & (z < 1 + k)
    if near.any():
        loss[near] = hidden(z[near], k, u)
    return 1 - loss.mean(axis=1)


def scale(period, mass, radius):
    """Orbit size in stellar radii, from the third law of Kepler."""
    return 4.2083 * (period**2 * mass) ** (1 / 3) / radius


def fold(t, y, period, epoch, duration, points=20):
    """Average the passages into one, keeping 2.5 durations on each side."""
    phase = (t - epoch + period / 2) % period - period / 2
    near = abs(phase) < 2.5 * duration
    width = duration / points
    index = np.floor(phase[near] / width).astype(int)
    values = np.unique(index)
    light = np.array([y[near][index == i].mean() for i in values])
    times = (values + 0.5) * width
    quiet = abs(times) > 0.75 * duration
    level = np.median(light[quiet])
    noise = 1.4826 * np.median(abs(light[quiet] / level - 1))
    return times, light / level, float(max(noise, 1e-6)), float(width)


def fit(folded, period, depth, mass, radius, teff, seed=24):
    """Size and path of the planet, with uncertainty from random walks."""
    t, y, noise, exposure = folded
    u = darkening(teff)
    guess = np.log(scale(period, mass, radius))

    def misfit(p):
        k, b, log_axis, middle = p
        if not (0 < k < 1 and 0 <= b < 1 + k and 0.7 < log_axis < 7):
            return np.full(len(t) + 1, 1e3)
        light = curve(t, period, k, b, np.exp(log_axis), middle, u, exposure)
        # The catalogue mass and radius fix the orbit within about 15%.
        return np.r_[(y - light) / noise, (log_axis - guess) / 0.15]

    size = np.sqrt(depth)
    starts = [
        least_squares(misfit, [size * f, b, guess, 0], x_scale=[size, 0.3, 0.1, 0.01])
        for f, b in ((1, 0.2), (1.1, 0.7), (1.5, 1.0))
    ]
    best = min(starts, key=lambda f: f.cost)
    chi = max(1.0, 2 * best.cost / max(1, len(t) - 3))
    rng = np.random.default_rng(seed)
    step = np.linalg.pinv(best.jac.T @ best.jac + np.diag([1, 4, 1, 1]) * 1e-3)
    values, vectors = np.linalg.eigh((step + step.T) / 2)
    root = vectors * np.sqrt(np.clip(values, 0, None)) * 0.8
    here, cost = best.x, (misfit(best.x) ** 2).sum()
    chain = []
    for _ in range(STEPS):
        there = here + root @ rng.normal(size=4)
        there[1] = abs(there[1])
        other = (misfit(there) ** 2).sum()
        if np.log(rng.random()) < (cost - other) / (2 * chi):
            here, cost = there, other
        chain.append(here)
    chain = np.array(chain[STEPS // 4 :])
    # Another 6% for the catalogue radius of the star.
    size = chain[:, 0] * radius * EARTH * rng.normal(1, 0.06, len(chain))
    low, middle, high = np.percentile(size, (16, 50, 84))
    return {
        "radius": round(float(middle), 2),
        "minus": round(float(middle - low), 2),
        "plus": round(float(high - middle), 2),
        "impact": round(float(np.median(chain[:, 1])), 2),
        "ratio": round(float(np.median(chain[:, 0])), 4),
        "grazing": round(float(np.mean(chain[:, 0] + chain[:, 1] > 1)), 2),
        "chi": round(float(2 * best.cost / max(1, len(t) - 3)), 2),
        "heat": round(float((teff or 5700) / np.sqrt(2 * np.exp(best.x[2]))))
        if teff
        else None,
    }
