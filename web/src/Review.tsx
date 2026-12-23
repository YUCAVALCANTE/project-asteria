import { locale, say, t as tr } from "./i18n";
import { useState, useEffect } from "react";
import { Term } from "./Help";
import "./review.css";
type Stats = {
  usable: number;
  total: number;
  depth: number | null;
  sap: number | null;
  odd: number | null;
  even: number | null;
  withoutLargest: number | null;
  positive: number;
  paired: number;
};
type Quarter = {
  info: {
    quarter: number;
    usable: number;
    rejected: number;
    gaps: number;
    url: string;
  };
  match: number | null;
  comparable: boolean;
  blind: { period: number; alerts: string[] }[];
  stats: Stats;
  events: {
    cycle: number;
    time: number;
    depth: number | null;
    sap: number | null;
  }[];
};
type Star = {
  peak: {
    kic: string;
    event: number;
    period: number;
    epoch: number;
    hours: number;
  };
  stats: Stats & {
    comparable: number;
    matched: number;
    dips: number;
    quarters: number;
  };
  control: Stats;
  quarters: Quarter[];
};
type Study = { at: string; ranking: string; cases: Star[] };
const n = (x: number | null, d = 2) =>
  x === null ? "—" : x.toLocaleString(locale, { maximumFractionDigits: d });
const date = (s: string) => new Date(s).toLocaleDateString(locale);
const labels = [
  tr("Coincide", "Match"),
  tr("Coincide com alerta", "Match with alert"),
  tr("Sem coincidência", "No match"),
  tr("Fora da faixa", "Out of range"),
  tr("Sem arquivo", "No file"),
];
const tone = (q?: Quarter) =>
  !q
    ? 4
    : !q.comparable
      ? 3
      : !q.match
        ? 2
        : q.blind[q.match - 1].alerts.length
          ? 1
          : 0;
function Detail({ star: s }: { star: Star }) {
  const { peak: p, stats: v, quarters: qs } = s;
  const [q, select] = useState(
    qs.find((t) => t.match) || qs.find((t) => t.stats.usable) || qs[0],
  );
  const warnings = qs.filter((t) => tone(t) === 1).length;
  const peak = q.blind[(q.match || 1) - 1];
  return (
    <>
      <div className="rvpanel">
        <div className="rvhead">
          <div>
            <small>
              {tr(
                <>
                  KIC {p.kic} · Evento {p.event}
                </>,
                <>
                  KIC {p.kic} · Event {p.event}
                </>,
              )}
            </small>
            <h3>
              {tr(<>{n(p.period, 6)} dias</>, <>{n(p.period, 6)} days</>)}
            </h3>
            <span>
              {tr(
                "Período registrado pelo Kepler",
                "Period recorded by Kepler",
              )}
            </span>
          </div>
          <div>
            <small>{tr("Busca por trimestre", "Search by quarter")}</small>
            <h3>
              {v.comparable
                ? v.matched + tr(" de ", " of ") + v.comparable
                : tr("Fora da faixa", "Out of range")}
            </h3>
            <span>
              {v.comparable
                ? tr("com período semelhante", "with a similar period")
                : tr(
                    "O intervalo supera 30 dias",
                    "The interval is longer than 30 days",
                  )}
            </span>
          </div>
        </div>
        <div
          className="rvtrack"
          role="group"
          aria-label={tr("Trimestres do Kepler", "Kepler quarters")}
        >
          {Array.from({ length: 18 }, (_, i) => {
            const t = qs.find((t) => t.info.quarter === i),
              label = labels[tone(t)];
            return (
              <button
                key={i}
                disabled={!t}
                onClick={() => t && select(t)}
                aria-label={tr("Trimestre ", "Quarter ") + i + " · " + label}
                aria-pressed={q === t}
                title={label}
                data-tone={tone(t)}
              >
                <i />
                {i}
              </button>
            );
          })}
        </div>
        <div className="rvkey">
          {labels.map((label, i) => (
            <span key={label} data-tone={i}>
              <i />
              {label}
            </span>
          ))}
        </div>
      </div>
      <div className="rvpair">
        <div>
          <h3>
            <Term k="blindQuarter">{tr("Busca cega", "Blind search")}</Term>
          </h3>
          <p>
            {v.comparable ? (
              <>
                {tr(
                  <>
                    O detector encontrou um período semelhante em {v.matched}{" "}
                    dos {v.comparable} trimestres comparáveis.{" "}
                    {warnings > 0
                      ? "Em " +
                        warnings +
                        " deles, a forma das quedas pede cautela. Duas estrelas que se eclipsam podem produzir esse padrão."
                      : "Mesmo um período que se repete pode ter outra origem."}
                  </>,
                  <>
                    The detector found a similar period in {v.matched} of the{" "}
                    {v.comparable} comparable quarters.{" "}
                    {warnings > 0
                      ? "In " +
                        warnings +
                        " of them, the shape of the dips calls for caution. Two stars eclipsing each other can produce this pattern."
                      : "Even a repeating period can have another origin."}
                  </>,
                )}
              </>
            ) : (
              <>
                {tr(
                  "O período registrado é longo demais para esta busca. Ainda podemos medir o brilho nos horários previstos, quando há dados.",
                  "The recorded period is too long for this search. We can still measure the brightness at the predicted times, when there is data.",
                )}
              </>
            )}
          </p>
          <p>
            {tr(
              <>
                Selecione um <Term k="reviewQuarter">trimestre</Term> no gráfico
                para examinar as medições.
              </>,
              <>
                Select a <Term k="reviewQuarter">quarter</Term> on the chart to
                examine the measurements.
              </>,
            )}
          </p>
          <div className="rvread" aria-live="polite">
            <small>
              Q{q.info.quarter} · {labels[tone(q)]}
            </small>
            <h4>
              {q.match
                ? tr("Período semelhante", "Similar period")
                : tr(
                    "Pico mais forte na faixa pesquisada",
                    "Strongest peak in the range searched",
                  )}
            </h4>
            <strong>
              {peak
                ? n(peak.period, 6) + tr(" dias", " days")
                : tr("Sem pico", "No peak")}
            </strong>
            {q.match && peak.alerts.length > 0 && (
              <p>{peak.alerts.map(say).join(" · ")}</p>
            )}
            <p>
              {tr(
                <>
                  {n(q.info.usable)} medições úteis · {n(q.info.rejected)}{" "}
                  descartadas · {n(q.info.gaps)} lacunas
                </>,
                <>
                  {n(q.info.usable)} usable measurements · {n(q.info.rejected)}{" "}
                  discarded · {n(q.info.gaps)} gaps
                </>,
              )}
            </p>
            <a href={q.info.url}>
              {tr(
                "Baixar curva original · FITS ↗",
                "Download original curve · FITS ↗",
              )}
            </a>
          </div>
        </div>
        <div>
          <h3>{tr("Nos horários previstos", "At the predicted times")}</h3>
          <p>
            {v.usable ? (
              <>
                {tr(
                  <>
                    Houve queda em {n(v.positive)} de {n(v.usable)}{" "}
                    <Term k="coverage">janelas úteis</Term> entre {n(v.total)}{" "}
                    previstas nos arquivos. A mediana foi positiva em {v.dips}{" "}
                    de {v.quarters} trimestres com medição.
                  </>,
                  <>
                    There was a dip in {n(v.positive)} of {n(v.usable)}{" "}
                    <Term k="coverage">usable windows</Term>, out of{" "}
                    {n(v.total)} predicted in the files. The median was positive
                    in {v.dips} of {v.quarters} quarters with measurements.
                  </>,
                )}
              </>
            ) : (
              tr("Nenhuma das ", "None of the ") +
              v.total +
              tr(
                " janelas previstas tem medições suficientes. O resultado fica em aberto.",
                " predicted windows has enough measurements. The result remains open.",
              )
            )}
          </p>
          <p>
            {tr(
              <>
                Queda mediana em <Term k="ppm">partes por milhão</Term>. Valores
                negativos indicam aumento de brilho. O traço indica falta de
                medida.
              </>,
              <>
                Median dip in <Term k="ppm">parts per million</Term>. Negative
                values mean an increase in brightness. A dash means there is no
                measurement.
              </>,
            )}
          </p>
          <dl>
            <div>
              <dt>
                <Term k="sapPair">
                  {tr("Fluxo corrigido", "Corrected flux")}
                </Term>
              </dt>
              <dd>{n(v.depth)}</dd>
            </div>
            <div>
              <dt>
                <Term k="sapPair">
                  {tr("Fluxo de abertura", "Aperture flux")}
                </Term>{" "}
                ({n(v.paired)})
              </dt>
              <dd>{n(v.sap)}</dd>
            </div>
            <div>
              <dt>
                <Term k="resistance">
                  {tr("Sem a maior queda", "Without the largest dip")}
                </Term>
              </dt>
              <dd>{n(v.withoutLargest)}</dd>
            </div>
            <div>
              <dt>
                <Term k="odd">{tr("Pares / ímpares", "Even / odd")}</Term>
              </dt>
              <dd>
                {n(v.even)} / {n(v.odd)}
              </dd>
            </div>
            <div>
              <dt>
                <Term k="secondary">
                  {tr("Meio ciclo depois", "Half a cycle later")}
                </Term>
              </dt>
              <dd>{n(s.control.depth)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <details key={q.info.quarter} className="msmethod">
        <summary>
          {tr(
            <>
              Ver passagens do trimestre {q.info.quarter} · {q.stats.usable} de{" "}
              {q.stats.total} úteis
            </>,
            <>
              See passages in quarter {q.info.quarter} · {q.stats.usable} of{" "}
              {q.stats.total} usable
            </>,
          )}
        </summary>
        {q.events.length ? (
          <div className="rvtable">
            <table>
              <thead>
                <tr>
                  <th>{tr("Ciclo", "Cycle")}</th>
                  <th>{tr("Dia (BKJD)", "Day (BKJD)")}</th>
                  <th>{tr("Corrigido (ppm)", "Corrected (ppm)")}</th>
                  <th>{tr("Abertura (ppm)", "Aperture (ppm)")}</th>
                </tr>
              </thead>
              <tbody>
                {q.events.map((e) => (
                  <tr key={e.cycle}>
                    <td>{e.cycle}</td>
                    <td>{n(e.time, 6)}</td>
                    <td>{n(e.depth)}</td>
                    <td>{n(e.sap)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {tr(
              "Nenhuma passagem prevista neste trecho.",
              "No passage predicted in this segment.",
            )}
          </p>
        )}
      </details>
      <details className="msmethod">
        <summary>
          {tr("Como fizemos os dois testes?", "How did we run the two tests?")}
        </summary>
        <p>
          {tr(
            <>
              O <Term k="bls">BLS</Term> procurou quedas repetidas sem receber o
              período do catálogo. A faixa vai de meio dia até 30 dias ou metade
              do tempo observado no trimestre, o que for menor. Entre os cinco
              picos mais fortes, exigimos diferença menor que 1%, três passagens
              e <Term k="snr">sinal sobre ruído</Term> de pelo menos 7. Alertas
              indicam diferenças entre quedas alternadas ou uma possível segunda
              queda no meio do ciclo.
            </>,
            <>
              <Term k="bls">BLS</Term> looked for repeating dips without being
              given the catalog period. The range goes from half a day to 30
              days or half the time observed in the quarter, whichever is
              shorter. Among the five strongest peaks, we require a difference
              smaller than 1%, three passages and a{" "}
              <Term k="snr">signal-to-noise ratio</Term> of at least 7. Alerts
              point to differences between alternating dips or a possible second
              dip in the middle of the cycle.
            </>,
          )}
        </p>
        <p>
          {tr(
            <>
              Também usamos a previsão do evento {p.event}, a partir do dia{" "}
              {n(p.epoch, 6)} <Term k="bjd">BKJD</Term>, com duração de{" "}
              {n(p.hours, 4)} h. Comparamos o brilho no centro com o entorno e
              excluímos trechos com lacunas. O catálogo usa estas mesmas
              observações. A precisão dos horários pode diminuir com o número de
              ciclos. Nenhum dos testes confirma um planeta.
            </>,
            <>
              We also used the prediction for event {p.event}, starting on day{" "}
              {n(p.epoch, 6)} <Term k="bjd">BKJD</Term>, with a duration of{" "}
              {n(p.hours, 4)} h. We compared the brightness in the center with
              its surroundings and excluded segments with gaps. The catalog uses
              these same observations. The timing precision can decrease with
              the number of cycles. Neither test confirms a planet.
            </>,
          )}
        </p>
      </details>
    </>
  );
}
export function Review() {
  const [study, set] = useState<Study>(),
    [failed, fail] = useState(false),
    [id, pick] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch("./research/investigation.json", { signal: c.signal })
      .then((r) => r.json())
      .then((s) => {
        if (!s.cases?.length) throw Error();
        set(s);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    function jump() {
      const [key, kic] = location.hash.split("/");
      if (key === "#revisao" && study) {
        pick(kic || "");
        document.getElementById("revisao")?.scrollIntoView();
      }
    }
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, [study]);
  const active = study?.cases.find((s) => s.peak.kic === id) || study?.cases[0];
  return (
    <section id="revisao" className="multisector">
      <small>
        {tr(
          <>
            <i className="spectrum" />
            Etapa 10 · Kepler / DR25
          </>,
          <>
            <i className="spectrum" /> Stage 10 · Kepler / DR25
          </>,
        )}
      </small>
      <div className="row">
        <h2>{tr("O sinal se repete?", "Does the signal repeat?")}</h2>
        <a href="./research/investigation.json" download>
          {tr("Baixar investigação ↓", "Download investigation ↓")}
        </a>
      </div>
      {study && active ? (
        <>
          <p>
            {tr(
              <>
                Voltamos às curvas de luz das cinco primeiras estrelas do
                ranking de {date(study.ranking)}. Em {date(study.at)},
                analisamos{" "}
                {n(
                  study.cases
                    .flatMap((s) => s.quarters)
                    .reduce((a, q) => a + q.info.usable, 0),
                )}{" "}
                medições em {study.cases.flatMap((s) => s.quarters).length}{" "}
                arquivos do Kepler. Cada símbolo preenchido representa um
                trimestre observado.
              </>,
              <>
                We went back to the light curves of the top five stars in the
                ranking of {date(study.ranking)}. On {date(study.at)}, we
                analyzed{" "}
                {n(
                  study.cases
                    .flatMap((s) => s.quarters)
                    .reduce((a, q) => a + q.info.usable, 0),
                )}{" "}
                measurements in {study.cases.flatMap((s) => s.quarters).length}{" "}
                Kepler files. Each filled symbol is an observed quarter.
              </>,
            )}
          </p>
          <div className="rvchoices">
            {study.cases.map((s, i) => (
              <button
                key={s.peak.kic}
                aria-pressed={s === active}
                onClick={() => {
                  pick(s.peak.kic);
                  history.replaceState(null, "", "#revisao/" + s.peak.kic);
                }}
              >
                <small>0{i + 1} / KIC</small>
                {s.peak.kic}
              </button>
            ))}
          </div>
          <Detail key={active.peak.kic} star={active} />
        </>
      ) : (
        <p>
          {failed
            ? tr(
                "Investigação indisponível. Recarregue a página.",
                "Investigation unavailable. Reload the page.",
              )
            : tr("Carregando as observações…", "Loading the observations…")}
        </p>
      )}
    </section>
  );
}
