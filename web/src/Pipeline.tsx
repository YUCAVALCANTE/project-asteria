import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./pipeline.css";

const types = ["residual", "multiscale"] as const;
const names = { residual: "Residual", multiscale: "Multiescala" };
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
  new Date(at).toLocaleDateString("pt-BR", { timeZone: zone });
function Timeline({ items }: { items: Report["timeline"] }) {
  const [all, expand] = useState(false);
  const events = items.slice().reverse();
  return (
    <div className="runlog">
      <h3>Linha do tempo</h3>
      <p>
        Início de cada análise em horário de Brasília. O treino se repete uma
        vez por mês, pelo calendário UTC.
      </p>
      <ol>
        {events.slice(0, all ? events.length : 4).map((t) => (
          <li key={t.at}>
            <time dateTime={t.at}>
              {date(t.at)} ·{" "}
              {new Date(t.at).toLocaleTimeString("pt-BR", {
                timeZone: zone,
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
            <span>
              {t.trigger === "schedule"
                ? "Agendada"
                : t.trigger === "workflow_dispatch"
                  ? "Manual"
                  : "Local"}
            </span>
            <span>
              {t.scored} de {t.processed} curvas avaliadas
              {t.pending > 0 && " · Gaia pendente em " + t.pending}
            </span>
            <span>{t.trained ? "Análise e treino" : "Só análise"}</span>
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
                Histórico ↗
              </a>
            )}
          </li>
        ))}
      </ol>
      {items.length > 4 && (
        <button aria-expanded={all} onClick={() => expand(!all)}>
          {all ? "Mostrar as últimas quatro" : "Mostrar todas as análises"}
        </button>
      )}
    </div>
  );
}
const num = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 5 });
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
        <p>Consulta pendente. {g && "Exibindo a última leitura válida."}</p>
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
                ? "Mais de uma fonte dentro de 1″. Associação incerta."
                : "Nenhuma fonte dentro de 1″."}
          </p>
          {g.close.length === 1 && !g.orbits.length && (
            <p>
              Sem órbita publicada nessa tabela. Isso não exclui uma
              companheira.
            </p>
          )}
          {g.orbits.map((o, i) => (
            <p key={i}>
              {o.type} · {num(o.days)} dias
              {period && (
                <>
                  {" "}
                  · diferença de {num(Math.abs(o.days / period - 1) * 100)}% em
                  relação ao período de referência
                </>
              )}
              . Uma coincidência não confirma a causa do sinal.
            </p>
          ))}
          <small>Consulta de {date(g.at)}</small>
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
        <i className="spectrum" /> Etapa 16.1 · Automação científica
      </small>
      <div className="row">
        <h2>O caminho de uma curva</h2>
        <a href="./?codigo=16.1">Método e código ↗</a>
      </div>
      {error ? (
        <button
          onClick={() => {
            fail(false);
            retry(refresh + 1);
          }}
        >
          Dados indisponíveis · Tentar novamente
        </button>
      ) : !data || !gaia || !row ? (
        <p role="status">Consultando a última execução…</p>
      ) : (
        <>
          <p>
            Em {date(data.at)}, a rotina examinou{" "}
            {data.records.filter((x) => !x.archive).length} curvas do monitor
            TESS e {data.records.filter((x) => x.archive).length} curvas
            históricas. As redes experimentais avaliaram{" "}
            {data.records.filter((x) => x.scores).length} delas.{" "}
            {gaia.pending.length > 0 &&
              "Consultas ao Gaia pendentes nesta rodada: " +
                gaia.pending.length +
                "."}
          </p>
          <p>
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
                  x.scores && x.scores.multiscale >= data.thresholds.multiscale,
              ).length
            }{" "}
            atingiram o da multiescala. Uma curva pode aparecer nos dois grupos.
          </p>
          {data.timeline?.length > 0 && <Timeline items={data.timeline} />}
          <label>
            Escolha uma observação
            <select value={row.id} onChange={(e) => select(e.target.value)}>
              {data.records.map((r) => (
                <option key={r.id} value={r.id}>
                  TIC {r.tic} · Setor {r.sector} ·{" "}
                  {r.archive ? "Histórica" : "Monitor"}
                </option>
              ))}
            </select>
          </label>
          <div className="routegrid" aria-live="polite">
            <article>
              <small>01 · Referência</small>
              <h3>Curva original</h3>
              {row.standard ? (
                <>
                  <div className="routevalue">
                    {num(row.standard.period)} dias
                  </div>
                  <p>
                    Período do sinal mais forte com exposições de dois minutos.
                  </p>
                  <p>
                    <Term k="trees">RF</Term> · {num(row.standard.scores.RF)}
                    <br />
                    <Term k="cnn">CNN</Term> · {num(row.standard.scores.CNN)}
                  </p>
                </>
              ) : (
                <p>Sem pico válido.</p>
              )}
              <a href={row.url}>FITS original ↗</a>
            </article>
            <article>
              <small>02 · Experimento</small>
              <h3>Novas redes</h3>
              {row.scores && row.period ? (
                <>
                  <div className="routevalue">{num(row.period)} dias</div>
                  <p>
                    Busca repetida com {row.bins} grupos de até 30 minutos, sem
                    preencher lacunas.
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
                        {row.scores![k] >= data.thresholds[k]
                          ? "Atingiu"
                          : "Abaixo do"}{" "}
                        limite · {num(data.thresholds[k])}
                      </small>
                    </div>
                  ))}
                </>
              ) : (
                <p>{row.skip}</p>
              )}
            </article>
            <article>
              <small>03 · Conferência</small>
              <h3>Gaia DR3</h3>
              <OrbitResult
                data={gaia}
                id={row.id}
                period={row.standard?.period}
              />
            </article>
          </div>
          <p>
            O agrupamento pode mudar qual sinal se destaca. As pontuações não
            são probabilidades de descoberta. A linha em cada barra marca o
            limite experimental. Esses resultados e a consulta por posição ao
            Gaia ficam fora da decisão do monitor.
          </p>
          <details>
            <summary>Revisão mensal dos cinco alvos Kepler</summary>
            <p>
              A consulta mensal repete a busca por posição da etapa 12. Exigimos
              uma única fonte a até um{" "}
              <Term k="arcsecond">segundo de arco</Term>. O estudo original
              continua disponível para comparação.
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
            <summary>Histórico mensal das redes</summary>
            <p>
              Na primeira atualização semanal bem-sucedida de cada mês,
              repetimos o treino com os mesmos exemplos revisados. As novas
              curvas sem rótulos não entram no treino. Cada linha mostra
              acertos, falsos positivos e picos errados, nessa ordem, na busca
              completa. Os modelos em uso permanecem fixos.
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
                      Execução ↗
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
            <a href="#anomalias">Examinar anomalias →</a> ·{" "}
            <a href={base + "pipeline.json"} download>
              Baixar análises e histórico
            </a>{" "}
            ·{" "}
            <a href={base + "orbits.json"} download>
              Consultas Gaia e respostas
            </a>{" "}
            · <a href="#gaia">Estudo Kepler →</a>
          </p>
        </>
      )}
    </section>
  );
}
