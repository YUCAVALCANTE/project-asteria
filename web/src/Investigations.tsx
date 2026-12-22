import { useState, useEffect, type ComponentProps } from "react";
import { Literature, useLiterature, bibliography } from "./Literature";
import { Plot } from "./Anomalies";
import { Term } from "./Help";
import { Download, Link2 } from "lucide-react";
import "./investigations.css";

type Evidence = {
  event: ComponentProps<typeof Plot>["e"];
  product: string;
  sector: number;
  noise: number;
  time: number;
  shape: "weak" | "flare" | "rise" | "dip";
  orbitCount: number | null;
  archive: boolean;
  nearby: number[];
  url: string;
  transit: null | { period: number; inside: boolean; alerts: string[] };
};
type Review = { reason: string; source: string };
type Revision = {
  at: string;
  status: string;
  count: number;
  score: number;
  active: boolean;
  observed: number[];
  review?: Review;
};
type Case = {
  fingerprint: string;
  id: string;
  tic: number;
  direction: "up" | "down";
  status: string;
  active: boolean;
  limit: number;
  strong: number[];
  observed: number[];
  rows: Evidence[];
  history: Revision[];
  review?: Review;
};
type Report = {
  at: string;
  dataAt: string;
  cases: Record<string, Case>;
  protocol: string;
};
const states = [
  "Prioritária",
  "Promissora",
  "Em investigação",
  "Inconclusiva",
  "Detectada",
  "Explicada",
  "Descartada",
];
const colors = [
  "#cb2618",
  "#ff982a",
  "#008883",
  "#6461ba",
  "#28559a",
  "#477531",
  "#575b65",
];
const reasons = [
  "Dois ou mais setores atingiram o critério de alerta. É hora de conferir os dados originais.",
  "Um setor atingiu o critério de alerta. Falta repetir o resultado em outro setor.",
  "Há pelo menos três medições seguidas acima do limite de ruído, mas nenhum setor atingiu o critério completo.",
  "Há um ou dois pontos acima do limite de ruído. É cedo para atribuir uma causa.",
  "O índice chamou atenção, mas nenhum pico atingiu quatro vezes o ruído da curva.",
  "A revisão humana documentou uma explicação.",
  "A revisão humana descartou a hipótese investigada.",
];
const shapes = {
  flare:
    "O brilho subiu rápido e demorou mais para cair. Esse formato é compatível com uma erupção estelar.",
  rise: "O brilho aumentou por várias medições. Ainda falta distinguir atividade da estrela de interferência na medida.",
  dip: "O brilho caiu por várias medições. Um trânsito ou um eclipse pode produzir esse formato.",
  weak: "A sequência é curta. Um ponto afetado pelo instrumento pode alterar o trecho inteiro.",
};
const fmt = (n: number, d = 2) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const when = (s: string) =>
  new Date(s).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
const fromHash = () =>
  /^#(?:casos|literatura)\/([^/]+)$/.exec(location.hash)?.[1] ?? "";
const title = (c: Case) =>
  (c.tic === 441420236 ? "AU Mic · " : "") + "TIC " + c.tic;
const sense = (c: Case) => (c.direction === "up" ? "Aumento" : "Queda");

export function Investigations() {
  const library = useLiterature();
  const [report, set] = useState<Report>(),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  const [id, pick] = useState(fromHash),
    [query, search] = useState(""),
    [filter, select] = useState(""),
    [slot, choose] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("./research/watch/investigations.json", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d.protocol !== "18.1" || !d.cases) throw Error();
        set(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [attempt]);
  useEffect(() => {
    function follow() {
      const section = location.hash.slice(1).split("/")[0];
      if (!["casos", "literatura"].includes(section)) return;
      pick(fromHash());
      select("");
      search("");
      choose(0);
      requestAnimationFrame(() =>
        document.getElementById(section)?.scrollIntoView(),
      );
    }
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const all = Object.values(report?.cases ?? {}).sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      states.indexOf(a.status) - states.indexOf(b.status) ||
      b.rows[0].event.score - a.rows[0].event.score,
  );
  const list = all.filter(
    (c) =>
      (!filter || c.status === filter) &&
      title(c).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const c = id ? list.find((x) => x.id === id) : list[0],
    r = c?.rows[slot] ?? c?.rows[0];
  function change(next = "") {
    pick(next);
    choose(0);
    history.replaceState(null, "", "#casos" + (next ? "/" + next : ""));
  }
  return (
    <section className="deep cases" id="casos">
      <small>
        <i className="spectrum" /> Etapa 18 · TESS / Revisão de evidências
      </small>
      <div className="row">
        <h2>Central de Investigações</h2>
        <a href="./?codigo=18">Método e código ↗</a>
      </div>
      <p>
        O que mudou na luz da estrela? Agrupamos aumentos e quedas em casos
        separados. A cada atualização, comparamos os trechos com o histórico
        disponível. A prioridade indica o que revisar primeiro.
      </p>
      {!report ? (
        error ? (
          <button
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            Tentar carregar investigações novamente
          </button>
        ) : (
          <p role="status">Reunindo evidências…</p>
        )
      ) : (
        <>
          <div className="caseBand">
            <div>
              <strong>{all.length}</strong> casos ·{" "}
              {new Set(all.map((x) => x.tic)).size} estrelas
              <br />
              <small>Revisão de {when(report.at)}</small>
            </div>
            <div className="cDots" aria-hidden="true">
              {all.map((x) => (
                <i
                  key={x.id}
                  style={{ background: colors[states.indexOf(x.status)] }}
                />
              ))}
            </div>
            <div className="cLegend">
              {states.map((s, i) => (
                <button
                  key={s}
                  aria-pressed={filter === s}
                  onClick={() => {
                    select(filter === s ? "" : s);
                    change();
                  }}
                >
                  <i style={{ background: colors[i] }} />
                  {s}{" "}
                  <strong>{all.filter((x) => x.status === s).length}</strong>
                </button>
              ))}
            </div>
          </div>
          <div className="caseFilters">
            <label>
              Buscar estrela
              <input
                type="search"
                placeholder="AU Mic ou número TIC"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  change();
                }}
              />
            </label>
            <label>
              Investigações ({list.length})
              <select
                disabled={!list.length}
                value={c?.id ?? ""}
                onChange={(e) => change(e.target.value)}
              >
                {!c && <option value="">Selecione um caso</option>}
                {list.map((x) => (
                  <option value={x.id} key={x.id}>
                    {title(x)} · {sense(x)} · {x.status}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                select("");
                search("");
                change();
              }}
            >
              Mostrar todos os casos
            </button>
          </div>
          {c && r ? (
            <article>
              <div className="cHead">
                <div>
                  <small>
                    <i
                      style={{ background: colors[states.indexOf(c.status)] }}
                    />
                    {c.status} · {sense(c)} de brilho
                  </small>
                  <h3>{title(c)}</h3>
                </div>
                <div>
                  {c.rows.length} {c.rows.length === 1 ? "trecho" : "trechos"} ·
                  setores analisados {c.observed.join(", ")}
                  <br />
                  <strong>{Math.min(c.strong.length, 2)} de 2</strong> setores
                  necessários para o <Term k="caseAlert">alerta</Term>
                </div>
              </div>
              <p role="status">
                {c.active
                  ? reasons[states.indexOf(c.status)]
                  : "O caso não reapareceu na análise atual. Exibimos a última evidência disponível."}
              </p>
              {c.review && (
                <p>
                  {c.review.reason}{" "}
                  <a href={c.review.source}>Fonte da revisão ↗</a>
                </p>
              )}
              <div className="cSlots">
                {c.rows.map((v, i) => (
                  <button
                    key={v.product + "-" + v.event.index}
                    aria-pressed={v === r}
                    onClick={() => choose(i)}
                  >
                    S{v.sector} · Trecho {i + 1} · {fmt(v.event.score)}×
                  </button>
                ))}
              </div>
              <div className="cEvidence">
                <div>
                  <Plot
                    gradient="dawn18"
                    key={c.id + "-" + slot}
                    e={r.event}
                    cap={c.limit * r.noise}
                  />
                  <small>
                    {r.archive ? "Arquivo" : "Monitor"} · S{r.sector} ·{" "}
                    <Term k="btjd17">BTJD</Term> {fmt(r.time, 6)} ·{" "}
                    <a href={r.url}>FITS original ↗</a>
                  </small>
                </div>
                <aside>
                  <small>
                    Leitura do trecho · {fmt(r.event.score)}×{" "}
                    <Term k="oddity">índice de anomalia</Term>
                  </small>
                  <h4>
                    {r.shape === "flare"
                      ? "Possível erupção"
                      : r.shape === "dip"
                        ? "Queda sustentada"
                        : r.shape === "rise"
                          ? "Aumento sustentado"
                          : "Evidência limitada"}
                  </h4>
                  <p>
                    {shapes[r.shape]} A sequência acima de quatro vezes o{" "}
                    <Term k="noise17">ruído</Term> inclui {r.event.streak}{" "}
                    {r.event.streak === 1 ? "medição" : "medições"}.
                  </p>
                  <p>
                    {r.nearby.length
                      ? "Outro pico próximo no tempo em TIC " +
                        r.nearby.join(", ") +
                        ". Confira interferência comum."
                      : "Nenhum outro alvo da amostra teve pico selecionado a até dois minutos neste setor. Isso não exclui falha instrumental."}
                  </p>
                  {r.transit ? (
                    <p>
                      O pico está {r.transit.inside ? "dentro" : "fora"} da
                      janela prevista para o período de{" "}
                      {fmt(r.transit.period, 5)} dias na mesma curva.{" "}
                      {r.transit.alerts.join(" · ")}{" "}
                      <a href={"#investigacao/" + r.product}>
                        Ver dossiê periódico ↗
                      </a>
                    </p>
                  ) : (
                    c.direction === "down" && (
                      <p>Sem previsão periódica associada a este produto.</p>
                    )
                  )}
                  <p>
                    {r.orbitCount === null
                      ? "Sem consulta Gaia vinculada."
                      : r.orbitCount
                        ? "Há órbita registrada no Gaia. Verifique a possibilidade de sistema binário."
                        : "Nenhuma órbita na consulta Gaia. Uma estrela companheira ainda é possível."}
                  </p>
                  <a href={"#literatura/" + c.id}>Consultar literatura ↓</a>
                </aside>
              </div>
              <div className="cLog">
                <h4>Histórico do caso</h4>
                <ol>
                  {c.history
                    .slice()
                    .reverse()
                    .map((v, i) => (
                      <li key={i}>
                        <time>{when(v.at)}</time> <strong>{v.status}</strong> ·{" "}
                        {v.count} {v.count === 1 ? "trecho" : "trechos"} · maior
                        índice {fmt(v.score)}× · setores {v.observed.join(", ")}
                        {!v.active && " · ausente no lote"}
                        {v.review && (
                          <>
                            {" "}
                            · <a href={v.review.source}>{v.review.reason}</a>
                          </>
                        )}
                      </li>
                    ))}
                </ol>
                <div className="cActions">
                  <a href={"#casos/" + c.id}>
                    <Link2 size={16} /> Link do caso
                  </a>
                  <button
                    onClick={() => {
                      const url = URL.createObjectURL(
                        new Blob(
                          [
                            JSON.stringify(
                              {
                                at: report.at,
                                dataAt: report.dataAt,
                                ...c,
                                literature: bibliography(library.data, c),
                              },
                              null,
                              2,
                            ),
                          ],
                          { type: "application/json" },
                        ),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "asteria-" + c.id + ".json";
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                  >
                    <Download size={16} /> Baixar investigação
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <p role="status">
              {id
                ? "Caso não encontrado."
                : "Nenhuma investigação neste filtro."}
            </p>
          )}
          <details>
            <summary>Como um caso muda de status?</summary>
            <p>
              Cada ponto colorido representa um caso. Entram trechos com índice
              a partir de 1 entre os três mais incomuns de cada curva. As datas
              do histórico registram revisões, não o momento do evento. Uma nova
              evidência reabre casos encerrados.
            </p>
            {states.map((s, i) => (
              <p key={s}>
                <strong>{s}</strong> · {reasons[i]}
              </p>
            ))}
          </details>
          {c && (
            <Literature
              key={c.id}
              cases={all}
              focus={c}
              library={library}
              onPick={(uid) => {
                search("");
                select("");
                pick(uid);
                choose(0);
                history.replaceState(null, "", "#literatura/" + uid);
                requestAnimationFrame(() =>
                  document
                    .getElementById("literatura")
                    ?.scrollIntoView({ behavior: "instant" }),
                );
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
