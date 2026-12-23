import { locale, say, t as tr } from "./i18n";
import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./pipeline.css";

const types = ["residual", "multiscale"] as const;
const names = {
  residual: "Residual",
  multiscale: tr("Multiescala", "Multiscale"),
};
type Curve = {
  id: string;
  tic: number;
  sector: number;
  archive: boolean;
  url: string;
  raw: string;
  standard?: { period: number; scores: Record<string, number> };
  bins: number;
  period?: number;
  scores?: Record<string, number>;
  skip?: string;
};
type Orbit = {
  at: string;
  raw: string;
  close: { id: string; arcsec: number }[];
  orbits: { type: string; days: number }[];
};
type Matches = { targets: Record<string, Orbit>; pending: string[] };
type Metric = { topAccepted: number; topFalse: number; wrongPeak: number };
type History = {
  at: string;
  run: string | null;
  tests: Record<string, Record<string, Metric>>;
};
type Report = {
  at: string;
  thresholds: Record<string, number>;
  records: Curve[];
  history: History[];
  timeline: {
    at: string;
    trigger: string;
    run: string | null;
    processed: number;
    scored: number;
    trained: boolean;
    pending: number;
  }[];
};
const base = "./research/watch/";
const zone = "America/Sao_Paulo";
const date = (at: string) =>
  new Date(at).toLocaleDateString(locale, { timeZone: zone });
function Timeline({ items }: { items: Report["timeline"] }) {
  const [all, expand] = useState(false);
  const events = items.slice().reverse();
  return (
    <div className="runlog">
      <h3>{tr("Linha do tempo", "Timeline")}</h3>
      <p>
        {tr(
          "Início de cada análise em horário de Brasília. O treino se repete uma vez por mês, pelo calendário UTC.",
          "Start of each analysis in Brasília time. Training repeats once a month, on the UTC calendar.",
        )}
      </p>
      <ol>
        {events.slice(0, all ? events.length : 4).map((t) => (
          <li key={t.at}>
            <time dateTime={t.at}>
              {date(t.at)} ·{" "}
              {new Date(t.at).toLocaleTimeString(locale, {
                timeZone: zone,
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
            <span>
              {t.trigger === "schedule"
                ? tr("Agendada", "Scheduled")
                : t.trigger === "workflow_dispatch"
                  ? "Manual"
                  : "Local"}
            </span>
            <span>
              {tr(
                <>
                  {t.scored} de {t.processed} curvas avaliadas
                  {t.pending > 0 && " · Gaia pendente em " + t.pending}
                </>,
                <>
                  {t.scored} of {t.processed} curves scored{" "}
                  {t.pending > 0 && " · Gaia pending for " + t.pending}
                </>,
              )}
            </span>
            <span>
              {t.trained
                ? tr("Análise e treino", "Analysis and training")
                : tr("Só análise", "Analysis only")}
            </span>
            {t.run ? (
              <a
                href={
                  "https://github.com/YUCAVALCANTE/project-asteria/actions/runs/" +
                  t.run
                }
              >
                GitHub ↗
              </a>
            ) : (
              <a href="https://github.com/YUCAVALCANTE/project-asteria/commits/main/web/public/research/watch/pipeline.json">
                {tr("Histórico ↗", "History ↗")}
              </a>
            )}
          </li>
        ))}
      </ol>
      {items.length > 4 && (
        <button aria-expanded={all} onClick={() => expand(!all)}>
          {all
            ? tr("Mostrar as últimas quatro", "Show the last four")
            : tr("Mostrar todas as análises", "Show all analyses")}
        </button>
      )}
    </div>
  );
}
const num = (n: number) =>
  n.toLocaleString(locale, { maximumFractionDigits: 5 });
function OrbitResult({
  data,
  id,
  period,
}: {
  data: Matches;
  id: string;
  period?: number;
}) {
  const g = data.targets[id];
  return (
    <>
      {data.pending.includes(id) && (
        <p>
          {tr(
            <>Consulta pendente. {g && "Exibindo a última leitura válida."}</>,
            <>Query pending. {g && "Showing the last valid reading."}</>,
          )}
        </p>
      )}
      {g && (
        <>
          <p>
            {g.close.length === 1
              ? "Gaia DR3 " +
                g.close[0].id +
                " · " +
                num(g.close[0].arcsec) +
                "″"
              : g.close.length
                ? tr(
                    "Mais de uma fonte dentro de 1″. Associação incerta.",
                    "More than one source within 1″. Uncertain match.",
                  )
                : tr("Nenhuma fonte dentro de 1″.", "No source within 1″.")}
          </p>
          {g.close.length === 1 && !g.orbits.length && (
            <p>
              {tr(
                "Sem órbita publicada nessa tabela. Isso não exclui uma companheira.",
                "No orbit published in this table. This does not rule out a companion.",
              )}
            </p>
          )}
          {g.orbits.map((o, i) => (
            <p key={i}>
              {tr(
                <>
                  {o.type} · {num(o.days)} dias
                  {period && (
                    <>
                      {" "}
                      · diferença de {num(Math.abs(o.days / period - 1) * 100)}%
                      em relação ao período de referência
                    </>
                  )}
                  . Uma coincidência não confirma a causa do sinal.
                </>,
                <>
                  {o.type} · {num(o.days)} days{" "}
                  {period && (
                    <>
                      {" "}
                      · difference of {num(Math.abs(o.days / period - 1) * 100)}
                      % from the reference period
                    </>
                  )}
                  . A coincidence does not confirm the cause of the signal.
                </>,
              )}
            </p>
          ))}
          <small>
            {tr(<>Consulta de {date(g.at)}</>, <>Queried on {date(g.at)}</>)}
          </small>
        </>
      )}
    </>
  );
}
export function Pipeline() {
  const [data, set] = useState<Report>(),
    [gaia, save] = useState<Matches>(),
    [error, fail] = useState(false),
    [refresh, retry] = useState(0),
    [pick, select] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all(
      ["pipeline", "orbits"].map(async (file) => {
        const r = await fetch(base + file + ".json", {
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        return r.json();
      }),
    )
      .then(([report, matches]) => {
        if (
          !report.records?.length ||
          !matches.targets ||
          !report.history ||
          report.records.some(
            (x: Curve) =>
              !matches.pending.includes(x.id) &&
              matches.targets[x.id]?.raw !== x.raw,
          )
        )
          throw Error();
        set(report);
        save(matches);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [refresh]);
  const row = data?.records.find((v) => v.id === pick) ?? data?.records[0];
  const history = data?.history.slice().reverse() ?? [];
  return (
    <section className="deep routine" id="rotina">
      <small>
        {tr(
          <>
            <i className="spectrum" /> Etapa 16.1 · Automação científica
          </>,
          <>
            <i className="spectrum" /> Stage 16.1 · Science automation
          </>,
        )}
      </small>
      <div className="row">
        <h2>{tr("O caminho de uma curva", "The path of a curve")}</h2>
        <a href="?codigo=16.1">
          {tr("Método e código ↗", "Method and code ↗")}
        </a>
      </div>
      {error ? (
        <button
          onClick={() => {
            fail(false);
            retry(refresh + 1);
          }}
        >
          {tr(
            "Dados indisponíveis · Tentar novamente",
            "Data unavailable · Try again",
          )}
        </button>
      ) : !data || !gaia || !row ? (
        <p role="status">
          {tr("Consultando a última execução…", "Looking up the latest run…")}
        </p>
      ) : (
        <>
          <p>
            {tr(
              <>
                Em {date(data.at)}, a rotina examinou{" "}
                {data.records.filter((x) => !x.archive).length} curvas do
                monitor TESS e {data.records.filter((x) => x.archive).length}{" "}
                curvas históricas. As redes experimentais avaliaram{" "}
                {data.records.filter((x) => x.scores).length} delas.{" "}
                {gaia.pending.length > 0 &&
                  "Consultas ao Gaia pendentes nesta rodada: " +
                    gaia.pending.length +
                    "."}
              </>,
              <>
                On {date(data.at)}, the routine examined{" "}
                {data.records.filter((x) => !x.archive).length} curves from the
                TESS monitor and {data.records.filter((x) => x.archive).length}{" "}
                historical curves. The experimental networks scored{" "}
                {data.records.filter((x) => x.scores).length} of them.{" "}
                {gaia.pending.length > 0 &&
                  "Gaia queries pending in this run: " +
                    gaia.pending.length +
                    "."}
              </>,
            )}
          </p>
          <p>
            {tr(
              <>
                Entre as curvas avaliadas,{" "}
                {
                  data.records.filter(
                    (x) =>
                      x.scores && x.scores.residual >= data.thresholds.residual,
                  ).length
                }{" "}
                atingiram o limite da rede residual e{" "}
                {
                  data.records.filter(
                    (x) =>
                      x.scores &&
                      x.scores.multiscale >= data.thresholds.multiscale,
                  ).length
                }{" "}
                atingiram o da multiescala. Uma curva pode aparecer nos dois
                grupos.
              </>,
              <>
                Among the curves scored,{" "}
                {
                  data.records.filter(
                    (x) =>
                      x.scores && x.scores.residual >= data.thresholds.residual,
                  ).length
                }{" "}
                reached the threshold of the residual network and{" "}
                {
                  data.records.filter(
                    (x) =>
                      x.scores &&
                      x.scores.multiscale >= data.thresholds.multiscale,
                  ).length
                }{" "}
                reached that of the multiscale one. A curve can be in both
                groups.
              </>,
            )}
          </p>
          {data.timeline?.length > 0 && <Timeline items={data.timeline} />}
          <label>
            {tr("Escolha uma observação", "Choose an observation")}
            <select value={row.id} onChange={(e) => select(e.target.value)}>
              {data.records.map((r) => (
                <option key={r.id} value={r.id}>
                  {tr(
                    <>
                      TIC {r.tic} · Setor {r.sector} ·{" "}
                      {r.archive ? "Histórica" : "Monitor"}
                    </>,
                    <>
                      TIC {r.tic} · Sector {r.sector} ·{" "}
                      {r.archive ? "Historical" : "Monitor"}
                    </>,
                  )}
                </option>
              ))}
            </select>
          </label>
          <div className="routegrid" aria-live="polite">
            <article>
              <small>{tr("01 · Referência", "01 · Reference")}</small>
              <h3>{tr("Curva original", "Original curve")}</h3>
              {row.standard ? (
                <>
                  <div className="routevalue">
                    {tr(
                      <>{num(row.standard.period)} dias</>,
                      <>{num(row.standard.period)} days</>,
                    )}
                  </div>
                  <p>
                    {tr(
                      "Período do sinal mais forte com exposições de dois minutos.",
                      "Period of the strongest signal with two-minute exposures.",
                    )}
                  </p>
                  <p>
                    <Term k="trees">RF</Term> · {num(row.standard.scores.RF)}
                    <br />
                    <Term k="cnn">CNN</Term> · {num(row.standard.scores.CNN)}
                  </p>
                </>
              ) : (
                <p>{tr("Sem pico válido.", "No valid peak.")}</p>
              )}
              <a href={row.url}>{tr("FITS original ↗", "Original FITS ↗")}</a>
            </article>
            <article>
              <small>{tr("02 · Experimento", "02 · Experiment")}</small>
              <h3>{tr("Novas redes", "New networks")}</h3>
              {row.scores && row.period ? (
                <>
                  <div className="routevalue">
                    {tr(
                      <>{num(row.period)} dias</>,
                      <>{num(row.period)} days</>,
                    )}
                  </div>
                  <p>
                    {tr(
                      <>
                        Busca repetida com {row.bins} grupos de até 30 minutos,
                        sem preencher lacunas.
                      </>,
                      <>
                        Search repeated with {row.bins} groups of up to 30
                        minutes, without filling gaps.
                      </>,
                    )}
                  </p>
                  {types.map((k) => (
                    <div key={k} className="routebar">
                      <Term k={k}>{names[k]}</Term> · {num(row.scores![k])}
                      <div>
                        <span style={{ width: row.scores![k] * 100 + "%" }} />
                        <mark
                          style={{ left: data.thresholds[k] * 100 + "%" }}
                        />
                      </div>
                      <small>
                        {tr(
                          <>
                            {row.scores![k] >= data.thresholds[k]
                              ? "Atingiu"
                              : "Abaixo do"}{" "}
                            limite · {num(data.thresholds[k])}
                          </>,
                          <>
                            {row.scores![k] >= data.thresholds[k]
                              ? "Reached the"
                              : "Below the"}{" "}
                            threshold · {num(data.thresholds[k])}
                          </>,
                        )}
                      </small>
                    </div>
                  ))}
                </>
              ) : (
                <p>{say(row.skip!)}</p>
              )}
            </article>
            <article>
              <small>{tr("03 · Conferência", "03 · Cross-check")}</small>
              <h3>Gaia DR3</h3>
              <OrbitResult
                data={gaia}
                id={row.id}
                period={row.standard?.period}
              />
            </article>
          </div>
          <p>
            {tr(
              "O agrupamento pode mudar qual sinal se destaca. As pontuações não são probabilidades de descoberta. A linha em cada barra marca o limite experimental. Esses resultados e a consulta por posição ao Gaia ficam fora da decisão do monitor.",
              "Grouping can change which signal stands out. The scores are not discovery probabilities. The line on each bar marks the experimental threshold. These results and the Gaia position query are left out of the monitor decision.",
            )}
          </p>
          <details>
            <summary>
              {tr(
                "Revisão mensal dos cinco alvos Kepler",
                "Monthly review of the five Kepler targets",
              )}
            </summary>
            <p>
              {tr(
                <>
                  A consulta mensal repete a busca por posição da etapa 12.
                  Exigimos uma única fonte a até um{" "}
                  <Term k="arcsecond">segundo de arco</Term>. O estudo original
                  continua disponível para comparação.
                </>,
                <>
                  The monthly query repeats the position search from stage 12.
                  We require a single source within one{" "}
                  <Term k="arcsecond">arcsecond</Term>. The original study is
                  still available for comparison.
                </>,
              )}
            </p>
            {Object.keys(gaia.targets)
              .filter((id) => id.startsWith("KIC"))
              .map((id) => (
                <article key={id}>
                  <h3>{id}</h3>
                  <OrbitResult data={gaia} id={id} />
                </article>
              ))}
          </details>
          <details>
            <summary>
              {tr(
                "Histórico mensal das redes",
                "Monthly history of the networks",
              )}
            </summary>
            <p>
              {tr(
                "Na primeira atualização semanal bem-sucedida de cada mês, repetimos o treino com os mesmos exemplos revisados. As novas curvas sem rótulos não entram no treino. Cada linha mostra acertos, falsos positivos e picos errados, nessa ordem, na busca completa. Os modelos em uso permanecem fixos.",
                "In the first successful weekly update of each month, we repeat the training with the same reviewed examples. New unlabeled curves are not used in training. Each row shows correct answers, false positives and wrong peaks, in that order, in the full search. The models in use stay fixed.",
              )}
            </p>
            {history.map((h) => (
              <div className="monthlyrow" key={h.at}>
                <div>
                  {date(h.at)}{" "}
                  {h.run && (
                    <a
                      href={
                        "https://github.com/YUCAVALCANTE/project-asteria/actions/runs/" +
                        h.run
                      }
                    >
                      {tr("Execução ↗", "Run ↗")}
                    </a>
                  )}
                </div>
                {types.map((k) => (
                  <div key={k}>
                    {names[k]}
                    {["kepler", "tess"].map((m) => {
                      const a = h.tests[m][k];
                      return (
                        <div key={m}>
                          {m === "kepler" ? "Kepler" : "TESS"} · {a.topAccepted}{" "}
                          / {a.topFalse} / {a.wrongPeak}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </details>
          <p>
            <a href="#anomalias">
              {tr("Examinar anomalias →", "Examine anomalies →")}
            </a>{" "}
            ·{" "}
            <a href={base + "pipeline.json"} download>
              {tr(
                "Baixar análises e histórico",
                "Download analyses and history",
              )}
            </a>{" "}
            ·{" "}
            <a href={base + "orbits.json"} download>
              {tr("Consultas Gaia e respostas", "Gaia queries and answers")}
            </a>{" "}
            · <a href="#gaia">{tr("Estudo Kepler →", "Kepler study →")}</a>
          </p>
        </>
      )}
    </section>
  );
}
