import { Term, Glossary } from "./Help";
import { useState } from "react";
import { ArrowUpRight, X } from "lucide-react";

export function Masthead() {
  const [panel, open] = useState("");
  return (
    <header>
      <div className="row wrap">
        <div className="logo">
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
        </div>
        <nav>
          {[
            "Manifesto",
            "Observações",
            "Pesquisa",
            "Descobertas",
            "Universo",
            "Catálogo",
            "Método",
          ].map((v, i) => (
            <button
              key={v}
              onClick={() => {
                if (!i) window.scrollTo(0, 0);
                else if (i === 1)
                  document.getElementById("observacoes")?.scrollIntoView();
                else if (i === 2)
                  document.getElementById("pesquisa")?.scrollIntoView();
                else if (i === 3)
                  document.getElementById("descobertas")?.scrollIntoView();
                else if (i === 4)
                  document.getElementById("universo")?.scrollIntoView();
                else if (i === 5)
                  document.getElementById("catalogo")?.scrollIntoView();
                else {
                  open(v);
                  (
                    document.getElementById("info") as HTMLDialogElement
                  ).showModal();
                }
              }}
            >
              {v}
            </button>
          ))}
        </nav>
        <div className="mono local">
          <span>
            <a
              className="sourceLink"
              href="./?codigo=1"
              target="_blank"
              rel="noopener"
            >
              Código ↗
            </a>
          </span>
          <Glossary />
        </div>
      </div>
      <dialog id="info">
        <div className="row">
          <h2>{panel}</h2>
          <form method="dialog">
            <button aria-label="Fechar">
              <X />
            </button>
          </form>
        </div>
        <a href="./?codigo=1" target="_blank" rel="noopener">
          Método e código de todas as etapas ↗
        </a>
        <h3>01 / Leia a curva</h3>
        <p>
          Cada ponto representa uma exposição real de longa cadência da missão
          Kepler. O fluxo original é o <Term k="corrected">brilho PDCSAP</Term>{" "}
          dividido pela mediana da série. Na curva corrigida, uma mediana móvel
          de dois dias reduz tendências em cada segmento. Lacunas ficam vazias.
        </p>
        <h3>02 / Procure repetições</h3>
        <p>
          O algoritmo <Term k="bls">Box Least Squares (BLS)</Term> procura
          quedas com duração de 1, 2, 4 ou 6 horas e períodos de 1 a 30 dias. A
          busca recebe somente tempos, fluxos, erros e máscara. O{" "}
          <Term k="dr25">catálogo DR25</Term> fornece a órbita ilustrada e a
          referência de comparação. A ilustração é esquemática.
        </p>
        <h3>03 / Interprete com cuidado</h3>
        <p>
          Diferenças entre trânsitos pares e ímpares ou um possível eclipse
          secundário sugerem revisão. O ruído e a correção de tendências em
          trechos curtos podem gerar esses alertas. Uma busca automática não
          confirma um planeta.
        </p>
        <h3>Experimento opcional</h3>
        <p>
          Apenas ao ativar a simulação, um trânsito calculado é multiplicado
          pelo fluxo da estrela selecionada. A busca tenta recuperar a injeção
          entre os cinco picos, com ao menos três eventos e sinal/ruído de 7 ou
          mais. A simulação nunca altera os arquivos originais.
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
        <h2>{p.name ?? "Órbita simulada"}</h2>
        <button className="light" onClick={() => setFront(!front)}>
          {front ? "Vista orbital" : "Ver de frente"} <ArrowUpRight />
        </button>
      </div>
      <svg
        viewBox="0 0 430 316"
        role="img"
        aria-label="Órbita esquemática sincronizada com a curva"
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
            Planeta fora do campo de visão
          </text>
        )}
      </svg>
      <div className="row mono">
        <span>
          {data.duration ? (
            <Term k="duration">Duração do trânsito</Term>
          ) : (
            "Órbita sem trânsito"
          )}
        </span>
        <strong>
          {data.duration
            ? (data.duration * 24).toFixed(2).replace(".", ",") + " h"
            : "—"}
        </strong>
      </div>
      <p>
        {p.name ? "Órbita catalogada · DR25" : "Trânsito injetado"} · escala
        visual ampliada
      </p>
    </section>
  );
}
