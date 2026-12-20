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
  x === null ? "—" : x.toLocaleString("pt-BR", { maximumFractionDigits: d });
const date = (s: string) => new Date(s).toLocaleDateString("pt-BR");
const labels = [
  "Coincide",
  "Coincide com alerta",
  "Sem coincidência",
  "Fora da faixa",
  "Sem arquivo",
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
              KIC {p.kic} · Evento {p.event}
            </small>
            <h3>{n(p.period, 6)} dias</h3>
            <span>Período registrado pelo Kepler</span>
          </div>
          <div>
            <small>Busca por trimestre</small>
            <h3>
              {v.comparable
                ? v.matched + " de " + v.comparable
                : "Fora da faixa"}
            </h3>
            <span>
              {v.comparable
                ? "com período semelhante"
                : "O intervalo supera 30 dias"}
            </span>
          </div>
        </div>
        <div className="rvtrack" role="group" aria-label="Trimestres do Kepler">
          {Array.from({ length: 18 }, (_, i) => {
            const t = qs.find((t) => t.info.quarter === i),
              label = labels[tone(t)];
            return (
              <button
                key={i}
                disabled={!t}
                onClick={() => t && select(t)}
                aria-label={"Trimestre " + i + " · " + label}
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
            <Term k="blindQuarter">Busca cega</Term>
          </h3>
          <p>
            {v.comparable ? (
              <>
                O detector encontrou um período semelhante em {v.matched} dos{" "}
                {v.comparable} trimestres comparáveis.{" "}
                {warnings > 0
                  ? "Em " +
                    warnings +
                    " deles, a forma das quedas pede cautela. Duas estrelas que se eclipsam podem produzir esse padrão."
                  : "Mesmo um período que se repete pode ter outra origem."}
              </>
            ) : (
              <>
                O período registrado é longo demais para esta busca. Ainda
                podemos medir o brilho nos horários previstos, quando há dados.
              </>
            )}
          </p>
          <p>
            Selecione um <Term k="reviewQuarter">trimestre</Term> no gráfico
            para examinar as medições.
          </p>
          <div className="rvread" aria-live="polite">
            <small>
              Q{q.info.quarter} · {labels[tone(q)]}
            </small>
            <h4>
              {q.match
                ? "Período semelhante"
                : "Pico mais forte na faixa pesquisada"}
            </h4>
            <strong>{peak ? n(peak.period, 6) + " dias" : "Sem pico"}</strong>
            {q.match && peak.alerts.length > 0 && (
              <p>{peak.alerts.join(" · ")}</p>
            )}
            <p>
              {n(q.info.usable)} medições úteis · {n(q.info.rejected)}{" "}
              descartadas · {n(q.info.gaps)} lacunas
            </p>
            <a href={q.info.url}>Baixar curva original · FITS ↗</a>
          </div>
        </div>
        <div>
          <h3>Nos horários previstos</h3>
          <p>
            {v.usable ? (
              <>
                Houve queda em {n(v.positive)} de {n(v.usable)}{" "}
                <Term k="coverage">janelas úteis</Term> entre {n(v.total)}{" "}
                previstas nos arquivos. A mediana foi positiva em {v.dips} de{" "}
                {v.quarters} trimestres com medição.
              </>
            ) : (
              "Nenhuma das " +
              v.total +
              " janelas previstas tem medições suficientes. O resultado fica em aberto."
            )}
          </p>
          <p>
            Queda mediana em <Term k="ppm">partes por milhão</Term>. Valores
            negativos indicam aumento de brilho. O traço indica falta de medida.
          </p>
          <dl>
            <div>
              <dt>
                <Term k="sapPair">Fluxo corrigido</Term>
              </dt>
              <dd>{n(v.depth)}</dd>
            </div>
            <div>
              <dt>
                <Term k="sapPair">Fluxo de abertura</Term> ({n(v.paired)})
              </dt>
              <dd>{n(v.sap)}</dd>
            </div>
            <div>
              <dt>
                <Term k="resistance">Sem a maior queda</Term>
              </dt>
              <dd>{n(v.withoutLargest)}</dd>
            </div>
            <div>
              <dt>
                <Term k="odd">Pares / ímpares</Term>
              </dt>
              <dd>
                {n(v.even)} / {n(v.odd)}
              </dd>
            </div>
            <div>
              <dt>
                <Term k="secondary">Meio ciclo depois</Term>
              </dt>
              <dd>{n(s.control.depth)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <details key={q.info.quarter} className="msmethod">
        <summary>
          Ver passagens do trimestre {q.info.quarter} · {q.stats.usable} de{" "}
          {q.stats.total} úteis
        </summary>
        {q.events.length ? (
          <div className="rvtable">
            <table>
              <thead>
                <tr>
                  <th>Ciclo</th>
                  <th>Dia (BKJD)</th>
                  <th>Corrigido (ppm)</th>
                  <th>Abertura (ppm)</th>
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
          <p>Nenhuma passagem prevista neste trecho.</p>
        )}
      </details>
      <details className="msmethod">
        <summary>Como fizemos os dois testes?</summary>
        <p>
          O <Term k="bls">BLS</Term> procurou quedas repetidas sem receber o
          período do catálogo. A faixa vai de meio dia até 30 dias ou metade do
          tempo observado no trimestre, o que for menor. Entre os cinco picos
          mais fortes, exigimos diferença menor que 1%, três passagens e{" "}
          <Term k="snr">sinal sobre ruído</Term> de pelo menos 7. Alertas
          indicam diferenças entre quedas alternadas ou uma possível segunda
          queda no meio do ciclo.
        </p>
        <p>
          Também usamos a previsão do evento {p.event}, a partir do dia{" "}
          {n(p.epoch, 6)} <Term k="bjd">BKJD</Term>, com duração de{" "}
          {n(p.hours, 4)} h. Comparamos o brilho no centro com o entorno e
          excluímos trechos com lacunas. O catálogo usa estas mesmas
          observações. A precisão dos horários pode diminuir com o número de
          ciclos. Nenhum dos testes confirma um planeta.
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
        <i className="spectrum" />
        Etapa 10 · Kepler / DR25
      </small>
      <div className="row">
        <h2>O sinal se repete?</h2>
        <a href="./research/investigation.json" download>
          Baixar investigação ↓
        </a>
      </div>
      {study && active ? (
        <>
          <p>
            Voltamos às curvas de luz das cinco primeiras estrelas do ranking de{" "}
            {date(study.ranking)}. Em {date(study.at)}, analisamos{" "}
            {n(
              study.cases
                .flatMap((s) => s.quarters)
                .reduce((a, q) => a + q.info.usable, 0),
            )}{" "}
            medições em {study.cases.flatMap((s) => s.quarters).length} arquivos
            do Kepler. Cada símbolo preenchido representa um trimestre
            observado.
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
            ? "Investigação indisponível. Recarregue a página."
            : "Carregando as observações…"}
        </p>
      )}
    </section>
  );
}
