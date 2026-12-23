import { locale, t } from "./i18n";
import { Term } from "./Help";
import { ArrowDown, ArrowUpRight } from "lucide-react";
export function Manifesto() {
  return (
    <article className="manifest">
      <div className="copy">
        <small>
          {t(
            <>
              <i className="spectrum" />
              Manifesto &nbsp; / &nbsp; Observatório de exoplanetas
            </>,
            <>
              <i className="spectrum" /> Manifesto &nbsp; / &nbsp; Exoplanet
              observatory
            </>,
          )}
        </small>
        <h1>
          {t(
            <>
              O que atravessa
              <br />a luz de uma
              <br />
              estrela?
            </>,
            <>
              What crosses
              <br />
              the light of
              <br />a star?
            </>,
          )}
        </h1>
        <p>
          {t(
            <>
              Quando um <Term k="planet">planeta</Term> passa diante de uma{" "}
              <Term k="star">estrela</Term>, o brilho que chega até nós diminui.
              A queda pode durar só algumas horas. Se ela se repete, podemos
              medir quanto tempo o planeta leva para dar uma volta.
            </>,
            <>
              When a <Term k="planet">planet</Term> passes in front of a{" "}
              <Term k="star">star</Term>, the brightness that reaches us drops.
              The dip may last only a few hours. If it repeats, we can measure
              how long the planet takes to go around once.
            </>,
          )}
        </p>
        <p>
          {t(
            "Criamos o Asteria para que qualquer pessoa possa investigar esses sinais. Começamos pela luz medida, mostramos de onde vêm os dados e deixamos à vista o que ainda é incerto.",
            "We created Asteria so that anyone can investigate these signals. We start from measured light, show where the data comes from and leave in plain sight what is still uncertain.",
          )}
        </p>
        <a className="primary" href="#observacoes">
          {t("Explorar observações", "Explore observations")} <ArrowDown />
        </a>
      </div>
      <div className="poster" aria-hidden="true">
        <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient
              id="band"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="-841"
              x2="-175"
              y2="-203"
            >
              {[
                "#f6f4ed",
                "#edeaf3",
                "#b49deb",
                "#4820a5",
                "#311489",
                "#134dbf",
                "#02bccd",
                "#52ead1",
                "#c3ee7b",
                "#ffcb36",
                "#ff5125",
                "#d11644",
                "#531c42",
                "#1f172a",
                "#181727",
              ].map((c, i) => (
                <stop key={c} offset={i / 14} stopColor={c} />
              ))}
            </linearGradient>
            <radialGradient id="eclipse" cx=".3" cy=".25">
              <stop stopColor="#332342" />
              <stop offset="1" stopColor="#151623" />
            </radialGradient>
          </defs>
          <rect width="600" height="600" fill="#f0eef3" />
          {Array.from({ length: 22 }, (_, i) => (
            <path
              key={i}
              d="M0 0 L-110 -960 L210 -960 Z"
              fill="url(#band)"
              transform={"translate(640 638) rotate(" + (-88 + i * 4.5) + ")"}
            />
          ))}{" "}
          <circle cx="454" cy="466" r="220" fill="url(#eclipse)" />
          <ellipse
            cx="454"
            cy="466"
            rx="375"
            ry="106"
            transform="rotate(-29 454 466)"
            fill="none"
            stroke="#fffbe2"
            opacity=".76"
            strokeWidth="1.3"
          />
          <circle
            cx="454"
            cy="466"
            r="18"
            fill="#fff8e1"
            transform="rotate(-29 454 466) translate(-264 -75.28)"
          />
        </svg>
        <div className="caption">
          <span>ASTERIA &nbsp; / &nbsp; 01</span>
          <i className="spectrum" />
        </div>
      </div>
    </article>
  );
}

export const targets: Record<string, string> = {
  "10874614": "Kepler-6",
  "5780885": "Kepler-7",
  "11904151": "Kepler-10",
  "8191672": "Kepler-5",
  "6922244": "Kepler-8",
  "11804465": "Kepler-12",
};
export type EventRow = {
  kepoi_name: string;
  koi_disposition: string;
  koi_period: string;
  koi_period_err1: string;
  koi_duration: string;
  koi_prad: string;
  koi_depth: string;
  koi_sma: string;
  koi_srad: string;
  koi_impact: string;
  koi_time0bk: string;
};
export type Source = {
  cadence: number;
  digest: string;
  injected: boolean;
  origin_bkjd: number;
  target: string;
  product: {
    catalog: { Q1_Q17_DR25_KOI: EventRow[] };
    read: number;
    usable: number;
    rejected: number;
    span: number;
    collected: string;
    url: string;
  };
};
export function Evidence({ source }: { source: Source }) {
  const meta = source.product;
  return (
    <details className="evidence">
      <summary>
        {t(
          <>Dados e procedência · KIC {source.target}</>,
          <>Data and provenance · KIC {source.target}</>,
        )}
      </summary>
      <p>
        {t(
          <>
            <Term k="missions">Kepler Q2</Term> · {meta.usable} de {meta.read}{" "}
            exposições utilizadas. Foram excluídas {meta.rejected} exposições
            por qualidade, duplicação ou valores inválidos. A série usa{" "}
            <Term k="corrected">PDCSAP_FLUX</Term>. Dia zero em{" "}
            <Term k="bjd">BKJD</Term> {source.origin_bkjd.toFixed(6)}.{" "}
            <Term k="cadence">Cadência</Term> de{" "}
            {(source.cadence * 1440).toFixed(2)} min.
          </>,
          <>
            <Term k="missions">Kepler Q2</Term> · {meta.usable} of {meta.read}{" "}
            exposures used. {meta.rejected} exposures were excluded because of
            quality, duplication or invalid values. The series uses{" "}
            <Term k="corrected">PDCSAP_FLUX</Term>. Day zero at{" "}
            <Term k="bjd">BKJD</Term> {source.origin_bkjd.toFixed(6)}.{" "}
            <Term k="cadence">Cadence</Term> of{" "}
            {(source.cadence * 1440).toFixed(2)} min.
          </>,
        )}
      </p>
      <p>
        {t(
          <>
            <Term k="dr25">Catálogo KOI DR25</Term> · coleta em{" "}
            {new Date(meta.collected).toLocaleDateString(locale)}
          </>,
          <>
            <Term k="dr25">KOI DR25 catalog</Term> · collected on{" "}
            {new Date(meta.collected).toLocaleDateString(locale)}
          </>,
        )}
      </p>
      {meta.catalog.Q1_Q17_DR25_KOI.map((k) => (
        <p key={k.kepoi_name}>
          {t(
            <>
              {k.kepoi_name} ·{" "}
              {k.koi_disposition === "CONFIRMED"
                ? "Confirmado no catálogo"
                : k.koi_disposition}{" "}
              · {k.koi_period} ± {k.koi_period_err1} dias · {k.koi_prad} R⊕ ·{" "}
              {k.koi_depth} ppm
            </>,
            <>
              {k.kepoi_name} ·{" "}
              {k.koi_disposition === "CONFIRMED"
                ? "Confirmed in the catalog"
                : k.koi_disposition}{" "}
              · {k.koi_period} ± {k.koi_period_err1} days · {k.koi_prad} R⊕ ·{" "}
              {k.koi_depth} ppm
            </>,
          )}
        </p>
      ))}
      <a href={meta.url}>
        {t("FITS original · MAST", "Original FITS · MAST")} <ArrowUpRight />
      </a>{" "}
      <a
        href="https://exoplanetarchive.ipac.caltech.edu/"
        target="_blank"
        rel="noreferrer"
      >
        NASA Exoplanet Archive <ArrowUpRight />
      </a>
    </details>
  );
}
