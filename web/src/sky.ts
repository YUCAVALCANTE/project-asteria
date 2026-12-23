import { locale, t } from "./i18n";
export type Planet = {
  name: string;
  period: number;
  axis: number;
  derived: boolean;
  e: number | null;
  radius: number | null;
  mass: number | null;
};
export type Star = {
  name: string;
  id: string;
  ra: number;
  dec: number;
  plx: number;
  error: number;
  ruwe: number;
  planets: Planet[];
};
export type Atlas = { collected: string; systems: Star[] };
let request: Promise<Atlas> | undefined;
export const atlas = () =>
  (request ??= fetch("./universe.json").then((r) => {
    if (!r.ok) throw Error();
    return r.json();
  }));
export const fmt = (n: number) =>
  n.toLocaleString(locale, { maximumSignificantDigits: 4 });
export function xyz(s: Star) {
  const ra = (s.ra * Math.PI) / 180,
    d = (s.dec * Math.PI) / 180,
    r = 1000 / s.plx;
  return [
    r * Math.cos(d) * Math.cos(ra),
    r * Math.cos(d) * Math.sin(ra),
    r * Math.sin(d),
  ];
}
// Solve Kepler's equation by bisection, including for highly eccentric bound orbits.
export function position(p: Planet, days: number) {
  const e = p.e ?? 0,
    m = ((days % p.period) / p.period) * 2 * Math.PI;
  let low = 0,
    high = 2 * Math.PI;
  for (let i = 0; i < 36; i++) {
    const a = (low + high) / 2;
    if (a - e * Math.sin(a) < m) low = a;
    else high = a;
  }
  return [
    p.axis * (Math.cos(low) - e),
    p.axis * Math.sqrt(1 - e * e) * Math.sin(low),
  ];
}
export const solar = [
  {
    name: t("Terra", "Earth"),
    radius: 1,
    period: 365.256,
    axis: 1,
    color: "#007ec3",
  },
  {
    name: t("Marte", "Mars"),
    radius: 3389.5 / 6371.0084,
    period: 686.98,
    axis: 1.52371,
    color: "#e6441e",
  },
  {
    name: t("Vênus", "Venus"),
    radius: 6051.8 / 6371.0084,
    period: 224.701,
    axis: 0.723336,
    color: "#ffb315",
  },
];
