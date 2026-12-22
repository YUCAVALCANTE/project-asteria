import numpy as np
from astropy.timeseries import BoxLeastSquares
from scipy.ndimage import median_filter


def prepare(t, flux, error, mask, window=2):
    ok = mask & np.isfinite(t) & np.isfinite(flux) & np.isfinite(error) & (error > 0)
    idx = np.flatnonzero(ok)
    idx = idx[np.argsort(t[idx])]
    idx = idx[np.r_[True, np.diff(t[idx]) > 0]] if len(idx) else idx
    y, dy = flux.astype(float).copy(), error.astype(float).copy()
    if len(idx) > 1:
        dt = np.diff(t[idx])
        cadence = np.median(dt)
        for group in np.split(idx, np.flatnonzero(dt > 1.5 * cadence) + 1):
            level = np.median(flux[group])
            if level <= 0:
                raise ValueError("Fluxo inválido")
            size = int(window / cadence) // 2 * 2 + 1
            # Repeated reflection of a short, evenly split segment can select
            # either sign. Its positive segment median is the only baseline here.
            if len(group) < size and 2 * np.count_nonzero(flux[group] <= 0) == len(
                group
            ):
                trend = 1.0
            else:
                trend = median_filter(flux[group] / level, size=size, mode="reflect")
            if not np.all(np.isfinite(trend)) or np.any(trend <= 0):
                raise ValueError("Fluxo inválido")
            y[group] /= level * trend
            dy[group] /= level * trend
    return t[idx], y[idx], dy[idx]


def phase(t, period, epoch):
    return (t - epoch + period / 2) % period - period / 2


def search(t, flux, error, mask, *, minimum=1.0):
    if not 0.5 <= minimum <= 1.0:
        raise ValueError("Limite de período inválido")
    t, y, e = prepare(t, flux, error, mask)
    if len(t) < 6 or np.ptp(t) <= 2:
        return []
    bls = BoxLeastSquares(t, y, dy=e)
    durations = np.array([1, 2, 4, 6]) / 24
    limit = min(30, np.ptp(t) / 2)
    step = 1 / (32 * np.ptp(t))
    grid = np.arange(1 / limit, 1 / minimum, step)
    scan = bls.power(1 / np.r_[grid, 1 / minimum], durations, oversample=5)
    peaks = []
    for i in np.argsort(scan.power)[::-1]:
        p = scan.period[i]
        if any(abs(p / a["period"] - 1) < 0.01 for a in peaks):
            continue
        fine = bls.power(
            np.clip(1 / (1 / p + np.linspace(-step, step, 81)), minimum, limit),
            durations,
        )
        j = fine.power.argmax()
        period, epoch, duration, depth, power, snr = (
            float(getattr(fine, k)[j])
            for k in (
                "period",
                "transit_time",
                "duration",
                "depth",
                "power",
                "depth_snr",
            )
        )
        if not np.isfinite(snr) or any(
            abs(period / a["period"] - 1) < 0.01 for a in peaks
        ):
            continue
        stats = bls.compute_stats(period, duration, epoch)
        events = int(np.count_nonzero(stats["per_transit_count"]))
        odd, even, secondary = [
            stats[k] for k in ("depth_odd", "depth_even", "depth_phased")
        ]
        delta = abs(odd[0] - even[0])
        alerts = []
        if delta > 3 * np.hypot(odd[1], even[1]):
            alerts.append("Diferença par/ímpar")
        if secondary[0] > 3 * secondary[1]:
            alerts.append("Possível eclipse secundário")
        peaks.append(
            {
                "period": period,
                "epoch": epoch,
                "duration": duration,
                "depth": depth,
                "power": power,
                "snr": snr,
                "events": events,
                "alerts": alerts,
                "odd_even": float(delta) if np.isfinite(delta) else None,
                "secondary": float(secondary[0]) if np.isfinite(secondary[0]) else None,
            }
        )
        if len(peaks) == 5:
            break
    return sorted(peaks, key=lambda a: -a["power"])


def views(t, y, peak):
    dt = phase(t, peak["period"], peak["epoch"])

    def bin_view(width, n):
        idx = np.floor(n * (dt / width + 0.5)).astype(int)
        view = np.zeros((2, n), np.float32)
        for i in np.unique(idx[(idx >= 0) & (idx < n)]):
            view[:, i] = [(np.median(y[idx == i]) - 1) / max(peak["depth"], 1e-6), 1]
        return view

    return bin_view(peak["period"], 2001), bin_view(5 * peak["duration"], 201)
