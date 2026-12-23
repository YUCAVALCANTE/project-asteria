import { en, locale, t } from "./i18n";
import { Term, Glossary } from "./Help";
import { pageNames, useView, type Page } from "./routes";
import { useState } from "react";
import { ArrowUpRight, X } from "lucide-react";

export function Masthead() {
  const { page } = useView();
  return (
    <header>
      <div className="row wrap">
        <a className="logo" href="#aprender">
          <svg viewBox="0 0 68 42" aria-hidden="true">
            {["#006dc6", "#ff1627", "#ffc800"].map((c, i) => (
              <circle
                key={c}
                cx={19 + 15 * i}
                cy="21"
                r="19"
                fill={c}
                style={{ mixBlendMode: "multiply" }}
              />
            ))}
          </svg>
          ASTERIA
        </a>
        <nav aria-label={t("Páginas", "Pages")}>
          {(Object.keys(pageNames) as Page[]).map((id) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={page === id ? "page" : undefined}
            >
              {pageNames[id]}
            </a>
          ))}
          <button
            onClick={() =>
              (document.getElementById("info") as HTMLDialogElement).showModal()
            }
          >
            {t("Método", "Method")}
          </button>
        </nav>
        <div className="mono local">
          <span>
            <a
              className="sourceLink"
              href="?codigo=1"
              target="_blank"
              rel="noopener"
            >
              {t("Código ↗", "Code ↗")}
            </a>
          </span>
          <Glossary />
          <a
            className="sourceLink"
            href={en ? "./" : "./en.html"}
            hrefLang={en ? "pt-BR" : "en"}
            lang={en ? "pt-BR" : "en"}
            onClick={(e) => {
              e.currentTarget.hash = location.hash;
            }}
          >
            {en ? "Português" : "English"}
          </a>
        </div>
      </div>
      <dialog id="info">
        <div className="row">
          <h2>{t("Método", "Method")}</h2>
          <form method="dialog">
            <button aria-label={t("Fechar", "Close")}>
              <X />
            </button>
          </form>
        </div>
        <a href="?codigo=1" target="_blank" rel="noopener">
          {t(
            "Método e código de todas as etapas ↗",
            "Method and code for every stage ↗",
          )}
        </a>
        <h3>{t("01 / Leia a curva", "01 / Read the curve")}</h3>
        <p>
          {t(
            <>
              Cada ponto representa uma exposição real de longa cadência da
              missão Kepler. O fluxo original é o{" "}
              <Term k="corrected">brilho PDCSAP</Term> dividido pela mediana da
              série. Na curva corrigida, uma mediana móvel de dois dias reduz
              tendências em cada segmento. Lacunas ficam vazias.
            </>,
            <>
              Each point is a real long-cadence exposure from the Kepler
              mission. The original flux is the{" "}
              <Term k="corrected">PDCSAP brightness</Term> divided by the median
              of the series. In the corrected curve, a two-day moving median
              reduces trends in each segment. Gaps stay empty.
            </>,
          )}
        </p>
        <h3>{t("02 / Procure repetições", "02 / Look for repetitions")}</h3>
        <p>
          {t(
            <>
              O algoritmo <Term k="bls">Box Least Squares (BLS)</Term> procura
              quedas com duração de 1, 2, 4 ou 6 horas e períodos de 1 a 30
              dias. A busca recebe somente tempos, fluxos, erros e máscara. O{" "}
              <Term k="dr25">catálogo DR25</Term> fornece a órbita ilustrada e a
              referência de comparação. A ilustração é esquemática.
            </>,
            <>
              The <Term k="bls">Box Least Squares (BLS)</Term> algorithm looks
              for dips lasting 1, 2, 4 or 6 hours, with periods from 1 to 30
              days. The search receives only times, fluxes, errors and a mask.
              The <Term k="dr25">DR25 catalog</Term> provides the illustrated
              orbit and the reference for comparison. The illustration is
              schematic.
            </>,
          )}
        </p>
        <h3>{t("03 / Interprete com cuidado", "03 / Interpret with care")}</h3>
        <p>
          {t(
            "Diferenças entre trânsitos pares e ímpares ou um possível eclipse secundário sugerem revisão. O ruído e a correção de tendências em trechos curtos podem gerar esses alertas. Uma busca automática não confirma um planeta.",
            "Differences between odd and even transits, or a possible secondary eclipse, call for review. Noise and trend correction in short segments can cause these alerts. An automatic search does not confirm a planet.",
          )}
        </p>
        <h3>{t("Experimento opcional", "Optional experiment")}</h3>
        <p>
          {t(
            "Apenas ao ativar a simulação, um trânsito calculado é multiplicado pelo fluxo da estrela selecionada. A busca tenta recuperar a injeção entre os cinco picos, com ao menos três eventos e sinal/ruído de 7 ou mais. A simulação nunca altera os arquivos originais.",
            "Only when you turn on the simulation, a calculated transit is multiplied by the flux of the selected star. The search tries to recover the injection among the five peaks, with at least three events and a signal-to-noise ratio of 7 or more. The simulation never changes the original files.",
          )}
        </p>
      </dialog>
    </header>
  );
}

export function System({
  data,
  p,
  time,
}: {
  data: { axis: number; b: number; duration: number };
  p: { period: number; radius: number; epoch?: number; name?: string };
  time: number;
}) {
  const [front, setFront] = useState(false);
  const a = ((time - (p.epoch ?? 2)) * Math.PI * 2) / p.period;
  const x = Math.sin(a) * (front ? data.axis * 64 : 183);
  const y = Math.cos(a) * (front ? data.b * 64 : 70);
  const marker = (
    <g transform={"translate(" + (215 + x) + " " + (177 + y) + ")"}>
      <circle
        r={9 + p.radius / 2}
        fill="#11151d"
        stroke="#faf7e9"
        strokeWidth="2.5"
      />
      <circle r="2" fill="#fffce7" />
    </g>
  );
  return (
    <section className="system">
      <div className="row">
        <h2>{p.name ?? t("Órbita simulada", "Simulated orbit")}</h2>
        <button className="light" onClick={() => setFront(!front)}>
          {front
            ? t("Vista orbital", "Orbital view")
            : t("Ver de frente", "View from the front")}{" "}
          <ArrowUpRight />
        </button>
      </div>
      <svg
        viewBox="0 0 430 316"
        role="img"
        aria-label={t(
          "Órbita esquemática sincronizada com a curva",
          "Schematic orbit synchronized with the curve",
        )}
      >
        <defs>
          <linearGradient id="cold" x2="0" y2="1">
            <stop stopColor="#4f38cd" stopOpacity=".04" />
            <stop offset=".38" stopColor="#42eaff" stopOpacity=".48" />
            <stop offset=".64" stopColor="#fcf99a" stopOpacity=".25" />
            <stop offset=".87" stopColor="#00e3e7" />
            <stop offset="1" stopColor="#1649be" />
          </linearGradient>
          <linearGradient id="hot" x2="0" y2="1">
            <stop stopColor="#ffcb1e" />
            <stop offset=".32" stopColor="#ffe96a" />
            <stop offset=".65" stopColor="#ff5106" />
            <stop offset="1" stopColor="#ef0049" />
          </linearGradient>
          <linearGradient id="solar" x2="0" y2="1">
            <stop stopColor="#ff2500" />
            <stop offset=".49" stopColor="#ff0056" />
            <stop offset="1" stopColor="#311674" />
          </linearGradient>
          <linearGradient id="ink" x2="0" y2="1">
            <stop stopColor="#d60b21" />
            <stop offset=".43" stopColor="#33184c" />
            <stop offset=".7" stopColor="#08113c" />
            <stop offset="1" stopColor="#061022" />
          </linearGradient>
        </defs>
        {[
          [145, 11, 0.48],
          [158, 54, 0.56],
          [169, 101, 0.62],
          [183, 151, 0.68],
          [194, 203, 0.72],
          [169, 237, 0.85],
        ].map(([rx, top, o]) => (
          <ellipse
            key={top}
            cx="215"
            cy={(291 + top) / 2}
            rx={rx}
            ry={(291 - top) / 2}
            fill="url(#cold)"
            opacity={o}
            style={{ mixBlendMode: "multiply" }}
          />
        ))}
        {[
          [104, 31, 0.48],
          [94, 69, 0.76],
          [87, 110, 1],
          [79, 148, 1],
          [70, 186, 1],
          [62, 211, 1],
        ].map(([rx, top, o], i) => (
          <ellipse
            key={top}
            cx="215"
            cy={(291 + top) / 2}
            rx={rx}
            ry={(291 - top) / 2}
            fill={i < 3 ? "url(#hot)" : i < 5 ? "url(#solar)" : "url(#ink)"}
            opacity={o}
            style={{ mixBlendMode: "multiply" }}
          />
        ))}
        {!front && (
          <ellipse
            cx="215"
            cy="177"
            rx="183"
            ry="70"
            stroke="#161920"
            strokeWidth="1"
            fill="none"
          />
        )}
        {Math.cos(a) < 0 && marker}
        <circle
          cx="215"
          cy="177"
          r="64"
          fill="url(#hot)"
          opacity={front ? 1 : 0.45}
          style={{ mixBlendMode: front ? "normal" : "multiply" }}
        />
        {Math.cos(a) >= 0 && marker}
        {front && Math.abs(x) > 205 && (
          <text x="215" y="310" textAnchor="middle" fontSize="12">
            {t(
              "Planeta fora do campo de visão",
              "Planet outside the field of view",
            )}
          </text>
        )}
      </svg>
      <div className="row mono">
        <span>
          {data.duration ? (
            <Term k="duration">
              {t("Duração do trânsito", "Transit duration")}
            </Term>
          ) : (
            t("Órbita sem trânsito", "Orbit without a transit")
          )}
        </span>
        <strong>
          {data.duration
            ? (data.duration * 24).toLocaleString(locale, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }) + " h"
            : "—"}
        </strong>
      </div>
      <p>
        {t(
          <>
            {p.name ? "Órbita catalogada · DR25" : "Trânsito injetado"} · escala
            visual ampliada
          </>,
          <>
            {p.name ? "Cataloged orbit · DR25" : "Injected transit"} · enlarged
            for display
          </>,
        )}
      </p>
    </section>
  );
}
