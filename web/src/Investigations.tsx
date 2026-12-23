import { locale, say, t } from "./i18n";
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
  t(
    "Dois ou mais setores atingiram o critério de alerta. É hora de conferir os dados originais.",
    "Two or more sectors met the alert criterion. It is time to check the original data.",
  ),
  t(
    "Um setor atingiu o critério de alerta. Falta repetir o resultado em outro setor.",
    "One sector met the alert criterion. The result still has to repeat in another sector.",
  ),
  t(
    "Há pelo menos três medições seguidas acima do limite de ruído, mas nenhum setor atingiu o critério completo.",
    "At least three measurements in a row are above the noise limit, but no sector met the full criterion.",
  ),
  t(
    "Há um ou dois pontos acima do limite de ruído. É cedo para atribuir uma causa.",
    "One or two points are above the noise limit. It is too early to assign a cause.",
  ),
  t(
    "O índice chamou atenção, mas nenhum pico atingiu quatro vezes o ruído da curva.",
    "The index stood out, but no peak reached four times the noise of the curve.",
  ),
  t(
    "A revisão humana documentou uma explicação.",
    "Human review documented an explanation.",
  ),
  t(
    "A revisão humana descartou a hipótese investigada.",
    "Human review ruled out the hypothesis under investigation.",
  ),
];
const shapes = {
  flare: t(
    "O brilho subiu rápido e demorou mais para cair. Esse formato é compatível com uma erupção estelar.",
    "The brightness rose fast and took longer to fall. This shape is consistent with a stellar flare.",
  ),
  rise: t(
    "O brilho aumentou por várias medições. Ainda falta distinguir atividade da estrela de interferência na medida.",
    "The brightness increased over several measurements. Stellar activity still has to be told apart from interference in the measurement.",
  ),
  dip: t(
    "O brilho caiu por várias medições. Um trânsito ou um eclipse pode produzir esse formato.",
    "The brightness dropped over several measurements. A transit or an eclipse can produce this shape.",
  ),
  weak: t(
    "A sequência é curta. Um ponto afetado pelo instrumento pode alterar o trecho inteiro.",
    "The sequence is short. One point affected by the instrument can change the whole segment.",
  ),
};
const fmt = (n: number, d = 2) =>
  n.toLocaleString(locale, { maximumFractionDigits: d });
const when = (s: string) =>
  new Date(s).toLocaleString(locale, {
    dateStyle: "short",
    timeStyle: "short",
  });
const fromHash = () =>
  /^#(?:casos|literatura)\/([^/]+)$/.exec(location.hash)?.[1] ?? "";
const title = (c: Case) =>
  (c.tic === 441420236 ? "AU Mic · " : "") + "TIC " + c.tic;
const sense = (c: Case) =>
  c.direction === "up" ? t("Aumento", "Increase") : t("Queda", "Drop");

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
        {t(
          <>
            <i className="spectrum" /> Etapa 18 · TESS / Revisão de evidências
          </>,
          <>
            <i className="spectrum" /> Stage 18 · TESS / Evidence review
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("Central de Investigações", "Investigation hub")}</h2>
        <a href="?codigo=18">{t("Método e código ↗", "Method and code ↗")}</a>
      </div>
      <p>
        {t(
          "O que mudou na luz da estrela? Agrupamos aumentos e quedas em casos separados. A cada atualização, comparamos os trechos com o histórico disponível. A prioridade indica o que revisar primeiro.",
          "What changed in the light of the star? We group increases and drops into separate cases. At each update, we compare the segments with the available history. The priority shows what to review first.",
        )}
      </p>
      {!report ? (
        error ? (
          <button
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            {t(
              "Tentar carregar investigações novamente",
              "Try to load the investigations again",
            )}
          </button>
        ) : (
          <p role="status">
            {t("Reunindo evidências…", "Gathering evidence…")}
          </p>
        )
      ) : (
        <>
          <div className="caseBand">
            <div>
              {t(
                <>
                  <strong>{all.length}</strong> casos ·{" "}
                  {new Set(all.map((x) => x.tic)).size} estrelas
                  <br />
                  <small>Revisão de {when(report.at)}</small>
                </>,
                <>
                  <strong>{all.length}</strong> cases ·{" "}
                  {new Set(all.map((x) => x.tic)).size} stars <br />{" "}
                  <small>Reviewed on {when(report.at)}</small>
                </>,
              )}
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
                  {say(s)}{" "}
                  <strong>{all.filter((x) => x.status === s).length}</strong>
                </button>
              ))}
            </div>
          </div>
          <div className="caseFilters">
            <label>
              {t("Buscar estrela", "Search star")}
              <input
                type="search"
                placeholder={t("AU Mic ou número TIC", "AU Mic or TIC number")}
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  change();
                }}
              />
            </label>
            <label>
              {t(
                <>Investigações ({list.length})</>,
                <>Investigations ({list.length})</>,
              )}
              <select
                disabled={!list.length}
                value={c?.id ?? ""}
                onChange={(e) => change(e.target.value)}
              >
                {!c && (
                  <option value="">
                    {t("Selecione um caso", "Select a case")}
                  </option>
                )}
                {list.map((x) => (
                  <option value={x.id} key={x.id}>
                    {title(x)} · {sense(x)} · {say(x.status)}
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
              {t("Mostrar todos os casos", "Show all cases")}
            </button>
          </div>
          {c && r ? (
            <article>
              <div className="cHead">
                <div>
                  <small>
                    {t(
                      <>
                        <i
                          style={{
                            background: colors[states.indexOf(c.status)],
                          }}
                        />
                        {c.status} · {sense(c)} de brilho
                      </>,
                      <>
                        <i
                          style={{
                            background: colors[states.indexOf(c.status)],
                          }}
                        />{" "}
                        {say(c.status)} · {sense(c)} in brightness
                      </>,
                    )}
                  </small>
                  <h3>{title(c)}</h3>
                </div>
                <div>
                  {t(
                    <>
                      {c.rows.length}{" "}
                      {c.rows.length === 1 ? "trecho" : "trechos"} · setores
                      analisados {c.observed.join(", ")}
                      <br />
                      <strong>{Math.min(c.strong.length, 2)} de 2</strong>{" "}
                      setores necessários para o{" "}
                      <Term k="caseAlert">alerta</Term>
                    </>,
                    <>
                      {c.rows.length}{" "}
                      {c.rows.length === 1 ? "segment" : "segments"} · sectors
                      analyzed {c.observed.join(", ")} <br />{" "}
                      <strong>{Math.min(c.strong.length, 2)} of 2</strong>{" "}
                      sectors needed for the <Term k="caseAlert">alert</Term>
                    </>,
                  )}
                </div>
              </div>
              <p role="status">
                {c.active
                  ? reasons[states.indexOf(c.status)]
                  : t(
                      "O caso não reapareceu na análise atual. Exibimos a última evidência disponível.",
                      "The case did not reappear in the current analysis. We show the last evidence available.",
                    )}
              </p>
              {c.review && (
                <p>
                  {say(c.review.reason)}{" "}
                  <a href={c.review.source}>
                    {t("Fonte da revisão ↗", "Review source ↗")}
                  </a>
                </p>
              )}
              <div className="cSlots">
                {c.rows.map((v, i) => (
                  <button
                    key={v.product + "-" + v.event.index}
                    aria-pressed={v === r}
                    onClick={() => choose(i)}
                  >
                    {t(
                      <>
                        S{v.sector} · Trecho {i + 1} · {fmt(v.event.score)}×
                      </>,
                      <>
                        S{v.sector} · Segment {i + 1} · {fmt(v.event.score)}×
                      </>,
                    )}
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
                    {r.archive ? t("Arquivo", "Archive") : "Monitor"} · S
                    {r.sector} · <Term k="btjd17">BTJD</Term> {fmt(r.time, 6)} ·{" "}
                    <a href={r.url}>
                      {t("FITS original ↗", "Original FITS ↗")}
                    </a>
                  </small>
                </div>
                <aside>
                  <small>
                    {t(
                      <>
                        Leitura do trecho · {fmt(r.event.score)}×{" "}
                        <Term k="oddity">índice de anomalia</Term>
                      </>,
                      <>
                        Reading the segment · {fmt(r.event.score)}×{" "}
                        <Term k="oddity">anomaly index</Term>
                      </>,
                    )}
                  </small>
                  <h4>
                    {r.shape === "flare"
                      ? t("Possível erupção", "Possible flare")
                      : r.shape === "dip"
                        ? t("Queda sustentada", "Sustained drop")
                        : r.shape === "rise"
                          ? t("Aumento sustentado", "Sustained increase")
                          : t("Evidência limitada", "Limited evidence")}
                  </h4>
                  <p>
                    {t(
                      <>
                        {shapes[r.shape]} A sequência acima de quatro vezes o{" "}
                        <Term k="noise17">ruído</Term> inclui {r.event.streak}{" "}
                        {r.event.streak === 1 ? "medição" : "medições"}.
                      </>,
                      <>
                        {shapes[r.shape]} The sequence above four times the{" "}
                        <Term k="noise17">noise</Term> includes {r.event.streak}{" "}
                        {r.event.streak === 1 ? "measurement" : "measurements"}.
                      </>,
                    )}
                  </p>
                  <p>
                    {r.nearby.length
                      ? t(
                          "Outro pico próximo no tempo em TIC ",
                          "Another peak close in time in TIC ",
                        ) +
                        r.nearby.join(", ") +
                        t(
                          ". Confira interferência comum.",
                          ". Check for common interference.",
                        )
                      : t(
                          "Nenhum outro alvo da amostra teve pico selecionado a até dois minutos neste setor. Isso não exclui falha instrumental.",
                          "No other target in the sample had a selected peak within two minutes in this sector. This does not rule out an instrument fault.",
                        )}
                  </p>
                  {r.transit ? (
                    <p>
                      {t(
                        <>
                          O pico está {r.transit.inside ? "dentro" : "fora"} da
                          janela prevista para o período de{" "}
                          {fmt(r.transit.period, 5)} dias na mesma curva.{" "}
                          {r.transit.alerts.join(" · ")}{" "}
                          <a href={"#investigacao/" + r.product}>
                            Ver dossiê periódico ↗
                          </a>
                        </>,
                        <>
                          The peak is {r.transit.inside ? "inside" : "outside"}{" "}
                          the window predicted for the period of{" "}
                          {fmt(r.transit.period, 5)} days on the same curve.{" "}
                          {r.transit.alerts.map(say).join(" · ")}{" "}
                          <a href={"#investigacao/" + r.product}>
                            See periodic dossier ↗
                          </a>
                        </>,
                      )}
                    </p>
                  ) : (
                    c.direction === "down" && (
                      <p>
                        {t(
                          "Sem previsão periódica associada a este produto.",
                          "No periodic prediction linked to this product.",
                        )}
                      </p>
                    )
                  )}
                  <p>
                    {r.orbitCount === null
                      ? t(
                          "Sem consulta Gaia vinculada.",
                          "No linked Gaia query.",
                        )
                      : r.orbitCount
                        ? t(
                            "Há órbita registrada no Gaia. Verifique a possibilidade de sistema binário.",
                            "There is an orbit recorded in Gaia. Check for a possible binary system.",
                          )
                        : t(
                            "Nenhuma órbita na consulta Gaia. Uma estrela companheira ainda é possível.",
                            "No orbit in the Gaia query. A companion star is still possible.",
                          )}
                  </p>
                  <a href={"#literatura/" + c.id}>
                    {t("Consultar literatura ↓", "Look up the literature ↓")}
                  </a>
                </aside>
              </div>
              <div className="cLog">
                <h4>{t("Histórico do caso", "Case history")}</h4>
                <ol>
                  {c.history
                    .slice()
                    .reverse()
                    .map((v, i) => (
                      <li key={i}>
                        {t(
                          <>
                            <time>{when(v.at)}</time>{" "}
                            <strong>{v.status}</strong> · {v.count}{" "}
                            {v.count === 1 ? "trecho" : "trechos"} · maior
                            índice {fmt(v.score)}× · setores{" "}
                            {v.observed.join(", ")}
                            {!v.active && " · ausente no lote"}
                            {v.review && (
                              <>
                                {" "}
                                ·{" "}
                                <a href={v.review.source}>{v.review.reason}</a>
                              </>
                            )}
                          </>,
                          <>
                            <time>{when(v.at)}</time>{" "}
                            <strong>{say(v.status)}</strong> · {v.count}{" "}
                            {v.count === 1 ? "segment" : "segments"} · highest
                            index {fmt(v.score)}× · sectors{" "}
                            {v.observed.join(", ")}{" "}
                            {!v.active && " · missing from the batch"}{" "}
                            {v.review && (
                              <>
                                {" "}
                                ·{" "}
                                <a href={v.review.source}>
                                  {say(v.review.reason)}
                                </a>
                              </>
                            )}
                          </>,
                        )}
                      </li>
                    ))}
                </ol>
                <div className="cActions">
                  <a href={"#casos/" + c.id}>
                    <Link2 size={16} /> {t("Link do caso", "Case link")}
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
                    <Download size={16} />{" "}
                    {t("Baixar investigação", "Download investigation")}
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <p role="status">
              {id
                ? t("Caso não encontrado.", "Case not found.")
                : t(
                    "Nenhuma investigação neste filtro.",
                    "No investigations in this filter.",
                  )}
            </p>
          )}
          <details>
            <summary>
              {t(
                "Como um caso muda de status?",
                "How does a case change status?",
              )}
            </summary>
            <p>
              {t(
                "Cada ponto colorido representa um caso. Entram trechos com índice a partir de 1 entre os três mais incomuns de cada curva. As datas do histórico registram revisões, não o momento do evento. Uma nova evidência reabre casos encerrados.",
                "Each colored dot is a case. Segments with an index of 1 or more among the three most unusual of each curve are included. The dates in the history record reviews, not the time of the event. New evidence reopens closed cases.",
              )}
            </p>
            {states.map((s, i) => (
              <p key={s}>
                <strong>{say(s)}</strong> · {reasons[i]}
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
