import { locale, say, t } from "./i18n";
import { MultiSector, useMulti } from "./MultiSector";
import { Dossier } from "./Dossier";
import { Growth } from "./Growth";
import { Coverage } from "./Coverage";
import { Monitor, type Watch } from "./Monitor";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Download,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { SetData } from "./Research";
import {
  triage,
  readLog,
  storeKey,
  stages,
  methods,
  priorities,
  categories,
  type SignalItem,
  type Entry,
  type Stage,
} from "./triage";
import { go, Part } from "./routes";
import { Term } from "./Help";
import "./discoveries.css";

const fmt = (n: number, d = 3) =>
  n.toLocaleString(locale, { maximumFractionDigits: d });
const splits: Record<string, string> = {
  train: t("Treino", "Training"),
  validation: t("Validação", "Validation"),
  test: t("Teste", "Test"),
  external: t("Externo", "External"),
};
const ident = (i: SignalItem) =>
  i.row.id.startsWith("TIC")
    ? i.row.id.replace("TIC", "TIC ").replace(/-S(\d+)-\d+$/, " · S$1")
    : "KIC " + i.row.id;
const mission = (i: SignalItem) =>
  i.row.id.startsWith("TIC") ? "TESS" : "Kepler";
const clean = (s: string) => s.toLowerCase().replace(/[\s-]/g, "");
const reference: Record<string, string> = {
  planet: t("Planeta catalogado", "Cataloged planet"),
  false: t("Falso positivo", "False positive"),
  control: t("Controle", "Control"),
  tess: t("Referência TESS", "TESS reference"),
  watch: t("Monitoramento", "Monitoring"),
};
const size = 6;
function load() {
  try {
    return readLog();
  } catch {
    return null;
  }
}

export const Discoveries = memo(function Discoveries({
  data,
  watch,
  failed,
  inspect,
}: {
  data: SetData;
  watch?: Watch;
  failed: boolean;
  inspect: (id: string) => void;
}) {
  const multi = useMulti();
  const [monitoring, switchBatch] = useState(false);
  const all = useMemo(() => triage(data), [data]);
  const items = all.filter((i) => (i.row.group === "watch") === monitoring);
  function open(id: string) {
    clear();
    switchBatch(id.includes("-S"));
    search(id);
    go("descobertas");
  }
  const [log, update] = useState<Entry[] | null>(load),
    [warning, warn] = useState(""),
    [saved, notify] = useState("");
  const [query, search] = useState(""),
    [source, refine] = useState(""),
    [scope, filter] = useState(""),
    [status, show] = useState(""),
    [priority, rank] = useState(""),
    [kind, classify] = useState(""),
    [split, group] = useState("");
  const [index, page] = useState(0),
    [selected, choose] = useState("");
  const [drafts, edit] = useState<Record<string, string>>({});
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash === "#descobertas")
      document.getElementById("descobertas")?.scrollIntoView();
    function refresh(e: StorageEvent) {
      if (!e.key || e.key === storeKey) update(load());
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const latest = useMemo(
    () => new Map(log?.map((e) => [e.key, e.status])),
    [log],
  );
  const state = (i: SignalItem) => latest.get(i.key) ?? stages[0];
  const matches = items.filter((i) => {
    const l = i.row.label;
    return (
      (!source || reference[i.row.group] === source) &&
      (!scope || mission(i) === scope) &&
      (!status || state(i) === status) &&
      (!split || splits[i.row.split] === split) &&
      (!priority || priorities[i.priority] === priority) &&
      (!kind || categories[i.category] === kind) &&
      [i.row.id, ident(i), l.name, l.kepler_name, l.kepoi_name].some(
        (n) =>
          n &&
          (query.includes("-S")
            ? n === query
            : clean(n).includes(clean(query))),
      )
    );
  });
  const first = Math.min(
    index,
    Math.max(0, Math.floor((matches.length - 1) / size) * size),
  );
  const rows = matches.slice(first, first + size);
  const active = rows.find((i) => i.key === selected) ?? rows[0];
  function reset() {
    page(0);
    choose("");
    notify("");
  }
  function clear() {
    search("");
    refine("");
    filter("");
    show("");
    rank("");
    classify("");
    group("");
    reset();
  }
  function save(i: SignalItem, next: Stage) {
    const note = drafts[i.key]?.trim() ?? "";
    const entry = {
      key: i.key,
      status: next,
      note,
      at: new Date().toISOString(),
    };
    try {
      const entries = [...readLog(), entry];
      localStorage.setItem(storeKey, JSON.stringify(entries));
      update(entries);
      warn("");
      edit({ ...drafts, [i.key]: "" });
      notify(
        ident(i) +
          " · " +
          next +
          t(
            " · Revisão salva neste navegador.",
            " · Review saved in this browser.",
          ),
      );
    } catch {
      warn(
        t(
          "Não foi possível salvar. Verifique o armazenamento do navegador. A nota continua no formulário.",
          "Could not save. Check the browser storage. The note is still in the form.",
        ),
      );
    }
  }
  function download() {
    const records = all.map((i) => ({
      ...i,
      priority: priorities[i.priority],
      classification: categories[i.category],
      status: state(i),
    }));
    const doc = {
      version: data.report.version,
      thresholds: data.report.thresholds,
      exported: new Date().toISOString(),
      records,
      history: log,
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
    );
    link.download = "asteria-revisoes.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  function select(
    label: string,
    value: string,
    set: (v: string) => void,
    values: string[],
  ) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          reset();
        }}
      >
        <option value="">{label}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {say(v)}
          </option>
        ))}
      </select>
    );
  }
  return (
    <>
      <Part of="descobertas">
        <section id="descobertas" className="discoveries">
          <small>
            {t(
              <>
                <i className="spectrum" /> Etapa 05 · Observações reais
              </>,
              <>
                <i className="spectrum" /> Stage 05 · Real observations
              </>,
            )}
          </small>
          <div className="row">
            <h2>{t("Central de descobertas", "Discovery hub")}</h2>
            <button
              onClick={download}
              disabled={!watch || !log || all.length !== data.rows.length}
            >
              <Download />
              {!watch
                ? failed
                  ? t("Monitor indisponível", "Monitor unavailable")
                  : t("Carregando fila completa…", "Loading full queue…")
                : t("Exportar fila e histórico", "Export queue and history")}
            </button>
          </div>
          <p>
            {t(
              <>
                <Term k="queue">Fila de sinais</Term> · {items.length} curvas ·
                Um <Term k="peak">pico principal</Term> por curva. A
                classificação automática é experimental. Nenhum sinal desta fila
                constitui uma nova confirmação.
              </>,
              <>
                <Term k="queue">Signal queue</Term> · {items.length} curves ·
                One <Term k="peak">main peak</Term> per curve. The automatic
                classification is experimental. No signal in this queue is a new
                confirmation.
              </>,
            )}
          </p>
          {all.length !== data.rows.length && (
            <p role="alert">
              {t(
                <>
                  {data.rows.length - all.length} registros sem correspondência
                  entre curva, pico e pontuações foram omitidos.
                </>,
                <>
                  {data.rows.length - all.length} records with no match between
                  curve, peak and scores were left out.
                </>,
              )}
            </p>
          )}
          <div className="switches batches">
            <button
              aria-pressed={!monitoring}
              onClick={() => {
                switchBatch(false);
                clear();
              }}
            >
              {t("Lote inicial", "Initial batch")}
            </button>
            <button
              disabled={!watch}
              aria-pressed={monitoring}
              onClick={() => {
                switchBatch(true);
                clear();
              }}
            >
              {t("Coletas TESS", "TESS collections")}
            </button>
          </div>
          <div className="counts">
            {["", ...stages].map((v) => (
              <button
                key={v}
                aria-pressed={status === v}
                onClick={() => {
                  show(v);
                  reset();
                }}
              >
                <span>{v ? say(v) : t("Todos", "All")}</span>
                <strong>
                  {v
                    ? log
                      ? items.filter((i) => state(i) === v).length
                      : "—"
                    : items.length}
                </strong>
              </button>
            ))}
          </div>
          <div className="qfilters">
            <input
              type="search"
              placeholder={t("Nome, KIC ou TIC", "Name, KIC or TIC")}
              aria-label={t("Buscar sinal", "Search signal")}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                reset();
              }}
            />
            {select(t("Missão", "Mission"), scope, filter, ["Kepler", "TESS"])}
            {select(
              t("Amostra", "Sample"),
              split,
              group,
              Object.values(splits),
            )}
            {select(
              t("Referência", "Reference"),
              source,
              refine,
              Object.values(reference),
            )}
            {select(t("Prioridade", "Priority"), priority, rank, priorities)}
            {select(
              t("Classificação", "Classification"),
              kind,
              classify,
              categories,
            )}
            <button onClick={clear}>
              {t("Redefinir filtros", "Reset filters")}
            </button>
          </div>
          <details>
            <summary>
              {t("Como ordenamos os sinais?", "How do we sort the signals?")}
            </summary>
            <p>
              {t(
                "O BLS, a floresta aleatória e a rede convolucional usam os limites da validação v1. A prioridade alta exige três ou mais passagens, três resultados acima ou iguais aos limites e nenhum alerta. A média exige pelo menos três passagens e dois resultados favoráveis nos demais casos. Os outros sinais recebem prioridade baixa.",
                "BLS, the random forest and the convolutional network use the v1 validation thresholds. High priority requires three or more passages, three results at or above the thresholds and no alerts. Medium requires at least three passages and two favorable results in the remaining cases. All other signals get low priority.",
              )}
            </p>
            <p>
              {t(
                "Primeiro verificamos se faltam passagens. Depois procuramos alertas de eclipse. Sem alertas, separamos sinais com três, dois ou menos resultados favoráveis. Desempatamos por concordância, sinal sobre ruído e identificador. Catálogo e revisão humana ficam fora do cálculo.",
                "First we check whether passages are missing. Then we look for eclipse alerts. Without alerts, we separate signals with three, two or fewer favorable results. We break ties by agreement, signal-to-noise and identifier. The catalog and human review are left out of the calculation.",
              )}
            </p>
            <p>
              {t(
                "O lote inclui estrelas já conhecidas. Use Amostra para separar treino, validação, teste e TESS externo. Os controles mantêm a divisão do lote e ficaram fora do treino supervisionado. A aplicação no TESS é exploratória. A versão 2 tem avaliação separada.",
                "The batch includes known stars. Use Sample to separate training, validation, test and external TESS. Controls keep the batch split and were left out of supervised training. Use on TESS is exploratory. Version 2 has a separate evaluation.",
              )}
            </p>
          </details>
          {log === null && (
            <p role="alert">
              {t(
                "Histórico local inacessível. A gravação está bloqueada para preservar os registros.",
                "Local history unavailable. Saving is blocked to protect the records.",
              )}
            </p>
          )}
          {warning && <p role="alert">{warning}</p>}
          <div role="status">{saved}</div>
          {active ? (
            <div className="queuegrid">
              <div>
                <div className="qrow qlabels">
                  <Term k="ids">{t("Identificador", "Identifier")}</Term>
                  <Term k="period">{t("Período", "Period")}</Term>
                  <Term k="priority">{t("Prioridade", "Priority")}</Term>
                </div>
                {rows.map((i) => (
                  <button
                    className="qrow"
                    key={i.key}
                    aria-pressed={i === active}
                    onClick={() => {
                      choose(i.key);
                      notify("");
                      if (innerWidth < 850) panel.current?.scrollIntoView();
                    }}
                  >
                    <span>
                      {ident(i)}
                      <small>
                        {mission(i)} · {splits[i.row.split]}
                      </small>
                    </span>
                    <span>
                      {fmt(i.p.period)} d
                      <small>
                        {t(
                          <>{i.p.events} passagens</>,
                          <>{i.p.events} passages</>,
                        )}
                      </small>
                    </span>
                    <span>
                      <i className={"qdot p" + i.priority} />
                      {say(priorities[i.priority])}
                      <small>{log ? say(state(i)) : "—"}</small>
                    </span>
                  </button>
                ))}
                <div className="qpager mono">
                  <span>
                    {t(
                      <>
                        {first + 1}–{first + rows.length} de {matches.length}
                      </>,
                      <>
                        {first + 1}–{first + rows.length} of {matches.length}
                      </>,
                    )}
                  </span>
                  <button
                    aria-label={t("Sinais anteriores", "Previous signals")}
                    disabled={!first}
                    onClick={() => {
                      page(first - size);
                      choose("");
                    }}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label={t("Próximos sinais", "Next signals")}
                    disabled={first + size >= matches.length}
                    onClick={() => {
                      page(first + size);
                      choose("");
                    }}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <div ref={panel} className="qpanel">
                <Review
                  key={active.key}
                  item={active}
                  history={log?.filter((e) => e.key === active.key).reverse()}
                  thresholds={data.report.thresholds}
                  inspect={inspect}
                  draft={drafts[active.key] ?? ""}
                  change={(v) => edit({ ...drafts, [active.key]: v })}
                  save={(v) => save(active, v)}
                />
              </div>
            </div>
          ) : (
            <p>
              {t(
                "Nenhum sinal corresponde a esses filtros.",
                "No signal matches these filters.",
              )}{" "}
              <button onClick={clear}>
                {t("Ver todos os sinais", "See all signals")}
              </button>
            </p>
          )}
        </section>
        <div className="discoveries nested">
          <Dossier
            all={all}
            data={data}
            watch={watch}
            review={open}
            multi={multi.snapshot?.cases}
          />
        </div>
      </Part>
      <Part of="monitoramento">
        <div className="discoveries nested">
          <Monitor watch={watch} failed={failed} open={open} />
          {watch && <Coverage watch={watch} open={open} />}
          {watch?.growth && (
            <Growth watch={watch} growth={watch.growth} open={open} />
          )}
          <MultiSector {...multi} />
        </div>
      </Part>
    </>
  );
});

function Review({
  item,
  history,
  thresholds,
  inspect,
  draft,
  change,
  save,
}: {
  item: SignalItem;
  history: Entry[] | undefined;
  thresholds: Record<string, number>;
  inspect: (id: string) => void;
  draft: string;
  change: (v: string) => void;
  save: (v: Stage) => void;
}) {
  const { row, p, s, votes, category } = item;
  const [next, set] = useState<Stage>(history?.[0]?.status ?? stages[0]);
  useEffect(() => set(history?.[0]?.status ?? stages[0]), [history?.[0]?.at]);
  const label = row.label.name || row.label.kepler_name || row.label.kepoi_name;
  return (
    <>
      <small>
        {ident(item)} · {mission(item)} · {splits[row.split]}
      </small>
      <h3>{say(categories[category])}</h3>
      <p>
        <Term k="catalog">{t("Referência do alvo", "Target reference")}</Term> ·{" "}
        {reference[row.group]} {label ? "· " + label : ""}
      </p>
      <p>
        {t(
          <>
            <Term k="agreement">Concordância</Term> de {votes} em 3 ·{" "}
            <Term k="event">{p.events} passagens</Term> ·{" "}
            <Term k="depth">{fmt(p.depth * 1e6, 1)} ppm</Term>
          </>,
          <>
            <Term k="agreement">Agreement</Term> of {votes} out of 3 ·{" "}
            <Term k="event">{p.events} passages</Term> ·{" "}
            <Term k="depth">{fmt(p.depth * 1e6, 1)} ppm</Term>
          </>,
        )}
      </p>
      {p.alerts.map((a) => (
        <p key={a}>
          <Term k={a.includes("par/") ? "odd" : "secondary"}>{say(a)}</Term>
        </p>
      ))}
      <details>
        <summary>
          {t("Evidências e referência · v1", "Evidence and reference · v1")}
        </summary>
        {methods.map((k, i) => (
          <p key={k}>
            <Term k={i === 0 ? "bls" : i === 1 ? "trees" : "cnn"}>{k}</Term>{" "}
            {fmt(s[k], 5)} ·{" "}
            <Term k="threshold">{t("limiar", "threshold")}</Term>{" "}
            {fmt(thresholds[k], 5)} ·{" "}
            {s[k] >= thresholds[k] ? "atingido" : "abaixo"}
          </p>
        ))}
        <p>
          <Term k="epoch">{t("Época", "Epoch")}</Term> {fmt(p.epoch, 6)}{" "}
          <Term k="bjd">{mission(item) === "TESS" ? "BTJD" : "BKJD"}</Term> ·{" "}
          <Term k="duration">{t("Duração", "Duration")}</Term>{" "}
          {fmt(p.duration * 24)} h
        </p>
        <p>
          {t(
            "A referência pode corresponder a outro pico. Consulte a associação na curva.",
            "The reference may correspond to another peak. Check the match on the curve.",
          )}
        </p>
        <a href={row.info.url}>
          {t("Fonte original · MAST", "Original source · MAST")}
        </a>
      </details>
      <div className="caseactions">
        <a href={"#investigacao/" + row.id}>
          {t("Abrir dossiê", "Open dossier")}
        </a>
        <button onClick={() => inspect(row.id)}>
          {t("Examinar curva", "Examine curve")} <ArrowUpRight />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(next);
        }}
      >
        <Term k="review">{t("Revisão humana", "Human review")}</Term>
        <textarea
          aria-label={t("Nota de revisão", "Review note")}
          maxLength={1500}
          placeholder={t(
            "Registre o que observou…",
            "Write down what you saw…",
          )}
          value={draft}
          onChange={(e) => change(e.target.value)}
        />
        <div className="row">
          <select
            aria-label={t("Decisão de revisão", "Review decision")}
            value={next}
            onChange={(e) => set(e.target.value as Stage)}
          >
            {stages.map((v) => (
              <option key={v} value={v}>
                {say(v)}
              </option>
            ))}
          </select>
          <button
            className="primary"
            disabled={
              !history ||
              (!draft.trim() && next === (history[0]?.status ?? stages[0]))
            }
          >
            {t("Salvar revisão", "Save review")}
          </button>
        </div>
      </form>
      <details>
        <summary>
          {t(
            <>Histórico deste sinal ({history?.length ?? "—"})</>,
            <>History of this signal ({history?.length ?? "—"})</>,
          )}
        </summary>
        {history?.length ? (
          history.map((e) => (
            <p key={e.at}>
              {new Date(e.at).toLocaleString(locale)} · {say(e.status)}
              <br />
              {e.note}
            </p>
          ))
        ) : (
          <p>{t("Nenhuma revisão registrada.", "No reviews recorded.")}</p>
        )}
      </details>
      <p>
        {t(
          <>
            {draft
              ? "Nota ainda não salva."
              : "Histórico local neste navegador."}{" "}
            Exporte para manter uma cópia.
          </>,
          <>
            {draft ? "Note not saved yet." : "Local history in this browser."}{" "}
            Export to keep a copy.
          </>,
        )}
      </p>
    </>
  );
}
