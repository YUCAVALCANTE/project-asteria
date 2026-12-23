import { useEffect, useRef, useState, type ReactNode } from "react";
import { locale, t } from "./i18n";
import { Term } from "./Help";
import raw from "./story.json";
import "./story.css";

// Snapshot of 23 Dec 2026, so the story does not change with later runs.
type Sector = {
  period: number;
  epoch: number;
  snr: number;
  read: number;
  usable: number;
  points: number[][];
  fold: number[][];
};
const data = raw as unknown as Record<"108" | "109", Sector>;
const fmt = (n: number, d = 0) =>
  n.toLocaleString(locale, {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
const percent = (ppm: number) => fmt(ppm / 1e4, 1) + "%";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, set] = useState(600);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width) set(e.contentRect.width);
    });
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}
function Chart({
  label,
  x: [x0, x1],
  low,
  high,
  ticks,
  unit,
  draw,
}: {
  label: string;
  x: [number, number];
  low: number;
  high: number;
  ticks: number[];
  unit: string;
  draw: (x: (v: number) => number, y: (v: number) => number) => ReactNode;
}) {
  const [ref, width] = useWidth();
  const height = 250,
    left = 52,
    x = (v: number) => left + ((width - left - 8) * (v - x0)) / (x1 - x0),
    y = (v: number) => 12 + ((height - 52) * (high - v)) / (high - low);
  return (
    <div ref={ref} className="stChart">
      <svg width={width} height={height} role="img" aria-label={label}>
        {[0, -10000, -20000]
          .filter((v) => v >= low)
          .map((v) => (
            <g key={v}>
              <line x1={left} x2={width - 8} y1={y(v)} y2={y(v)} />
              <text x={left - 8} y={y(v) + 4} textAnchor="end">
                {percent(v)}
              </text>
            </g>
          ))}
        {draw(x, y)}
        {ticks.map((v) => (
          <text key={v} x={x(v)} y={height - 22} textAnchor="middle">
            {v}
          </text>
        ))}
        <text x={(left + width) / 2} y={height - 4} textAnchor="middle">
          {unit}
        </text>
      </svg>
    </div>
  );
}
function Light({ marked }: { marked: boolean }) {
  const s = data[109],
    start = s.points[0][0];
  const inside = (v: number) =>
    Math.abs(
      ((((v - s.epoch) % s.period) + s.period * 1.5) % s.period) - s.period / 2,
    ) <
    2.4 / 24;
  return (
    <Chart
      label={t(
        "Brilho da estrela no setor 109, hora a hora. As quedas chegam a cerca de 1% e se repetem a cada quatro dias.",
        "Brightness of the star in sector 109, hour by hour. The dips reach about 1% and repeat every four days.",
      )}
      x={[0, 27]}
      low={-22000}
      high={14000}
      ticks={[0, 5, 10, 15, 20, 25]}
      unit={t("Dias de observação", "Days of observation")}
      draw={(x, y) =>
        s.points
          .filter(([, v]) => v > -22000 && v < 14000)
          .map(([time, v]) => (
            <circle
              key={time}
              cx={x(time - start)}
              cy={y(v)}
              r={marked && inside(time) ? 3.4 : 2}
              fill={marked && inside(time) ? "#d62a16" : "#004fc1"}
              opacity={marked && !inside(time) ? 0.4 : 0.85}
            />
          ))
      }
    />
  );
}
function Fold() {
  const colors = { 108: "#0a7d74", 109: "#d62a16" };
  return (
    <>
      <div className="stKey">
        {([108, 109] as const).map((n) => (
          <span key={n}>
            <i style={{ background: colors[n] }} />
            {t("Setor", "Sector")} {n}
          </span>
        ))}
      </div>
      <Chart
        label={t(
          "Passagens sobrepostas dos setores 108 e 109. Nos dois, o brilho cai por cerca de quatro horas em torno do centro.",
          "Overlaid passages from sectors 108 and 109. In both, the brightness drops for about four hours around the center.",
        )}
        x={[-10, 10]}
        low={-15000}
        high={7000}
        ticks={[-8, -4, 0, 4, 8]}
        unit={t(
          "Horas até o centro da queda",
          "Hours from the center of the dip",
        )}
        draw={(x, y) =>
          ([108, 109] as const).map((n) => (
            <g key={n}>
              <polyline
                points={data[n].fold
                  .map(([h, v]) => x(h) + "," + y(v))
                  .join(" ")}
                fill="none"
                stroke={colors[n]}
                strokeWidth="2"
              />
              {data[n].fold.map(([h, v]) => (
                <circle key={h} cx={x(h)} cy={y(v)} r="2.6" fill={colors[n]} />
              ))}
            </g>
          ))
        }
      />
    </>
  );
}
const checks: [boolean, string][] = [
  [
    true,
    t(
      "O brilho caiu em 8 das 9 passagens que tinham medições suficientes.",
      "The brightness dropped in 8 of the 9 passages with enough measurements.",
    ),
  ],
  [
    true,
    t(
      "Não há uma segunda queda no meio da volta, que sugeriria duas estrelas.",
      "There is no second dip halfway through the orbit, which would suggest two stars.",
    ),
  ],
  [
    true,
    t(
      "A queda é rasa e curta o bastante para um planeta.",
      "The dip is shallow and short enough for a planet.",
    ),
  ],
  [
    false,
    t(
      "A nota da IA foi 0,66. A faixa dos planetas confirmados começa em 0,70.",
      "The AI score was 0.66. The range of confirmed planets starts at 0.70.",
    ),
  ],
];
const steps: { title: string; body: () => ReactNode }[] = [
  {
    title: t("Medir a luz", "Measure the light"),
    body: () => (
      <>
        <p>
          {t(
            <>
              A estrela TIC 160347548 fica a cerca de 2.700 anos-luz. Em outubro
              de 2026, o telescópio TESS mediu o brilho dela a cada dois minutos
              durante 27 dias, no <Term k="tessField">setor</Term> 109. Das{" "}
              {fmt(data[109].read)} medições, {fmt(data[109].usable)} tinham
              qualidade para a análise.
            </>,
            <>
              The star TIC 160347548 is about 2,700 light-years away. In October
              2026, the TESS telescope measured its brightness every two minutes
              for 27 days, in <Term k="tessField">sector</Term> 109. Of{" "}
              {fmt(data[109].read)} measurements, {fmt(data[109].usable)} were
              good enough to analyze.
            </>,
          )}
        </p>
        <Light marked={false} />
        <p>
          {t(
            "Cada ponto resume uma hora. Zero é o brilho habitual da estrela.",
            "Each point sums up one hour. Zero is the usual brightness of the star.",
          )}
        </p>
      </>
    ),
  },
  {
    title: t("Achar uma repetição", "Find a repetition"),
    body: () => (
      <>
        <p>
          {t(
            <>
              O Asteria testou milhares de intervalos, sem saber se alguém já
              tinha estudado a estrela. Um deles se destacou: o brilho cai cerca
              de 1% a cada <strong>{fmt(data[109].period, 3)} dias</strong>.
            </>,
            <>
              Asteria tested thousands of intervals, without knowing whether
              anyone had studied the star before. One stood out: the brightness
              drops by about 1% every{" "}
              <strong>{fmt(data[109].period, 3)} days</strong>.
            </>,
          )}
        </p>
        <Light marked />
        <p>
          {t(
            "Em vermelho, as horas em que a queda era esperada. Algumas passagens têm poucas medições, e em uma delas a queda não apareceu.",
            "In red, the hours when the dip was expected. Some passages have few measurements, and in one of them the dip did not show up.",
          )}
        </p>
      </>
    ),
  },
  {
    title: t("Conferir em outro mês", "Check another month"),
    body: () => (
      <>
        <p>
          {t(
            <>
              Uma repetição pode ser acaso. Por isso o Asteria refez a busca no
              setor 108, observado antes. O melhor intervalo ali foi de{" "}
              <strong>{fmt(data[108].period, 3)} dias</strong>. A diferença
              entre os dois é de pouco mais de um minuto.
            </>,
            <>
              A repetition can be a coincidence. So Asteria ran the search again
              on sector 108, observed earlier. The best interval there was{" "}
              <strong>{fmt(data[108].period, 3)} days</strong>. The two differ
              by just over a minute.
            </>,
          )}
        </p>
        <Fold />
        <p>
          {t(
            "Aqui juntamos todas as passagens de cada setor. A queda dura cerca de quatro horas nos dois.",
            "Here we stack all the passages in each sector. The dip lasts about four hours in both.",
          )}
        </p>
      </>
    ),
  },
  {
    title: t("Tentar derrubar o sinal", "Try to knock it down"),
    body: () => (
      <>
        <p>
          {t(
            "Duas estrelas que se eclipsam também produzem quedas regulares. O Asteria procura motivos para descartar o sinal antes de levá-lo a sério.",
            "Two stars eclipsing each other also produce regular dips. Asteria looks for reasons to discard the signal before taking it seriously.",
          )}
        </p>
        <ul className="stChecks">
          {checks.map(([ok, text]) => (
            <li key={text} data-ok={ok}>
              <span>
                {ok ? t("Passou", "Passed") : t("Não passou", "Failed")}
              </span>
              {text}
            </li>
          ))}
        </ul>
        <p>
          {t(
            "Com um teste reprovado, o caso ficou para revisão humana e não virou sinal forte.",
            "With one failed test, the case was left for human review and did not become a strong signal.",
          )}
        </p>
      </>
    ),
  },
  {
    title: t("Ver se alguém já achou", "See if anyone found it first"),
    body: () => (
      <>
        <p>
          {t(
            <>
              Só depois da busca comparamos a estrela com as listas públicas. A
              equipe do TESS já conhecia este sinal. Ele se chama{" "}
              <strong>TOI-2798.01</strong> e entrou na lista em junho de 2021,
              com observações dos setores 6, 32 e 33.
            </>,
            <>
              Only after the search do we compare the star with the public
              lists. The TESS team already knew this signal. It is called{" "}
              <strong>TOI-2798.01</strong> and joined the list in June 2021,
              from observations in sectors 6, 32 and 33.
            </>,
          )}
        </p>
        <dl className="stPair">
          <div>
            <dt>{t("O Asteria mediu", "Asteria measured")}</dt>
            <dd>
              {fmt(data[109].period, 3)} {t("dias", "days")}
            </dd>
          </div>
          <div>
            <dt>{t("A lista oficial diz", "The official list says")}</dt>
            <dd>
              {fmt(3.994474, 3)} {t("dias", "days")}
            </dd>
          </div>
        </dl>
        <p>
          {t(
            "Não foi uma descoberta nova. Mas mostra que a busca consegue chegar sozinha a um sinal que especialistas também acharam.",
            "It was not a new discovery. But it shows that the search can reach, on its own, a signal that experts also found.",
          )}
        </p>
      </>
    ),
  },
  {
    title: t("Saber o que ainda falta", "Know what is still missing"),
    body: () => (
      <>
        <p>
          {t(
            "O TOI-2798.01 ainda é um candidato. A lista oficial estima um raio de cerca de 19 Terras, maior que o de Júpiter. Pode ser um planeta gigante, mas uma estrela muito pequena também produziria uma queda parecida.",
            "TOI-2798.01 is still a candidate. The official list estimates a radius of about 19 Earths, larger than Jupiter. It could be a giant planet, but a very small star would also produce a similar dip.",
          )}
        </p>
        <ul className="stOpen">
          <li>
            {t(
              "A queda vem mesmo desta estrela, ou de uma vizinha que caiu nos mesmos pixels?",
              "Does the dip really come from this star, or from a neighbor that fell in the same pixels?",
            )}
          </li>
          <li>
            {t(
              "Qual é a massa do objeto? Só ela separa um planeta de uma estrela pequena, e isso exige outros telescópios.",
              "What is the mass of the object? Only that separates a planet from a small star, and it takes other telescopes to measure.",
            )}
          </li>
        </ul>
      </>
    ),
  },
];

export function Story() {
  const [step, go] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const { title, body } = steps[step];
  function move(i: number) {
    go(i);
    panel.current?.focus({ preventScroll: true });
    if (panel.current!.getBoundingClientRect().top < 0)
      panel.current!.scrollIntoView();
  }
  return (
    <section id="exemplo" className="story">
      <h2>{t("A história de um sinal real", "The story of a real signal")}</h2>
      <p>
        {t(
          "Acompanhe como o Asteria encontrou o candidato TOI-2798.01, do primeiro ponto de luz até o que ainda não sabemos.",
          "Follow how Asteria found the candidate TOI-2798.01, from the first point of light to what we still do not know.",
        )}
      </p>
      <div className="stGrid">
        <ol className="stSteps">
          {steps.map((s, i) => (
            <li key={s.title}>
              <button
                aria-current={i === step ? "step" : undefined}
                aria-label={i + 1 + ". " + s.title}
                onClick={() => go(i)}
              >
                <strong>{i + 1}</strong>
                <span>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="stPanel" ref={panel} tabIndex={-1} aria-live="polite">
          <h3>
            {step + 1}. {title}
          </h3>
          {body()}
          <div className="stMove">
            <button disabled={!step} onClick={() => move(step - 1)}>
              {t("Voltar", "Back")}
            </button>
            {step < steps.length - 1 && (
              <button className="primary" onClick={() => move(step + 1)}>
                {t("Próximo passo", "Next step")}
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="stNote">
        {t(
          <>
            Retrato de 23/12/2026. Dados do TESS no MAST e da{" "}
            <a href="https://exofop.ipac.caltech.edu/tess/target.php?id=160347548">
              ficha do ExoFOP
            </a>
            . As medidas atuais estão no{" "}
            <a href="#investigacao/TIC160347548-S109-0311">
              dossiê desta estrela
            </a>
            .
          </>,
          <>
            Snapshot of December 23, 2026. Data from TESS at MAST and the{" "}
            <a href="https://exofop.ipac.caltech.edu/tess/target.php?id=160347548">
              ExoFOP page
            </a>
            . Current measurements are in the{" "}
            <a href="#investigacao/TIC160347548-S109-0311">
              dossier for this star
            </a>
            .
          </>,
        )}
      </p>
    </section>
  );
}
