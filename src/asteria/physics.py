from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Orbit:
    radius: float = 2
    period: float = 10
    inclination: float = 90
    epoch: float = 2
    mass_star: float = 1
    radius_star: float = 1

    def __post_init__(self):
        if not (
            0 < self.radius <= 12
            and 1 <= self.period <= 100
            and 0 <= self.inclination <= 90
            and np.isfinite(self.epoch)
            and 0.1 <= self.mass_star <= 10
            and 0.2 <= self.radius_star <= 10
        ):
            raise ValueError("Parâmetros fora do domínio")
        if self.axis <= 1 + self.k:
            raise ValueError("Órbita cruza a estrela")

    @property
    def axis(self):
        return (
            1.3271244e20 * (self.period * 86400 / (2 * np.pi)) ** 2 * self.mass_star
        ) ** (1 / 3) / (6.957e8 * self.radius_star)

    @property
    def k(self):
        return self.radius / (109 * self.radius_star)

    @property
    def b(self):
        return self.axis * np.cos(np.radians(self.inclination))

    @property
    def duration(self):
        if self.b >= 1 + self.k:
            return 0.0
        return (
            self.period
            / np.pi
            * np.arcsin(
                np.sqrt(((1 + self.k) ** 2 - self.b**2) / (self.axis**2 - self.b**2))
            )
        )

    def flux(self, t, exposure=1 / 48):
        # Uniform stellar disk, exact circular overlap at nine midpoint samples.
        theta = (
            (np.asarray(t)[:, None] + exposure * np.arange(-4, 5) / 9 - self.epoch)
            * 2
            * np.pi
            / self.period
        )
        d = np.hypot(self.axis * np.sin(theta), self.b * np.cos(theta))
        d[np.cos(theta) <= 0] = np.inf
        k = self.k
        loss = np.where(d <= 1 - k, k * k, 0.0)
        edge = (d > 1 - k) & (d < 1 + k)
        z = d[edge]
        x = np.clip((z * z + 1 - k * k) / (2 * z), -1, 1)
        loss[edge] = (
            np.arccos(x)
            + k * k * np.arccos(np.clip((z - x) / k, -1, 1))
            - z * np.sqrt(1 - x * x)
        ) / np.pi
        return 1 - loss.mean(axis=1)
