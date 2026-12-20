import json
from pathlib import Path

import numpy as np
from scipy.stats import binomtest

from .lab import execute, simulate


def survey(seed, repeat):
    if repeat < 1:
        raise ValueError("Repetições positivas")
    rng = np.random.default_rng(seed)
    report = []
    for r in [0.5, 1, 2, 4]:
        for lo, hi in [(1, 3), (3, 10), (10, 30)]:
            attempts = []
            for _ in range(repeat):
                p = rng.uniform(lo, hi)
                result, truth = execute(
                    simulate(
                        int(rng.integers(2**31)),
                        rng.uniform(r, 2 * r),
                        p,
                        epoch=rng.uniform(0, p),
                    )
                )
                attempts.append(dict(**truth, source=result["source"]))
            n = sum(a["status"] != "Cobertura insuficiente" for a in attempts)
            k = sum(a["status"] == "Recuperado" for a in attempts)
            report.append(
                {
                    "radius": [r, 2 * r],
                    "period": [lo, hi],
                    "eligible": n,
                    "recovered": k,
                    "ci95": list(binomtest(k, n).proportion_ci()) if n else None,
                    "attempts": attempts,
                }
            )
    path = Path("runs") / f"survey-{seed}-{repeat}.json"
    path.write_text(json.dumps(report, indent=2))
    print(path)
