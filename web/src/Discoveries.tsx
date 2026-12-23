import { CrossCheck } from "./CrossCheck";
import { Screening } from "./Screening";
import { Review as KeplerReview } from "./Review";
import { Expansion } from "./Expansion";
import { MultiSector, useMulti } from "./MultiSector";
import { Dossier } from "./Dossier";
import { Growth } from "./Growth";
import { Proof } from "./Proof";
import { Wide } from "./Wide";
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
import { Term } from "./Help";
import "./discoveries.css";

const fmt = (n: number, d = 3) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const splits: Record<string, string> = {
  train: "Treino",
  validation: "Validação",
  test: "Teste",
  external: "Externo",
};
const ident = (i: SignalItem) =>
  i.row.id.startsWith("TIC")
    ? i.row.id.replace("TIC", "TIC ").replace(/-S(\d+)-\d+$/, " · S$1")
    : "KIC " + i.row.id;
const mission = (i: SignalItem) =>
  i.row.id.startsWith("TIC") ? "TESS" : "Kepler";
const clean = (s: string) => s.toLowerCase().replace(/[\s-]/g, "");
const reference: Record<string, string> = {
  planet: "Planeta catalogado",
  false: "Falso positivo",
  control: "Controle",
  tess: "Referência TESS",
  watch: "Monitoramento",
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
    history.replaceState(null, "", "#descobertas");
    clear();
    switchBatch(id.includes("-S"));
    search(id);
    document.getElementById("descobertas")?.scrollIntoView();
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
      notify(ident(i) + " · " + next + " · Revisão salva neste navegador.");
    } catch {
      warn(
        "Não foi possível salvar. Verifique o armazenamento do navegador. A nota continua no formulário.",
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
          <option key={v}>{v}</option>
        ))}
      </select>
    );
  }
  return (
    <>
      <small>
        <i className="spectrum" /> Etapa 05 · Observações reais
      </small>
      <div className="row">
        <h2>Central de descobertas</h2>
        <button
          onClick={download}
          disabled={!watch || !log || all.length !== data.rows.length}
        >
          <Download />
          {!watch
            ? failed
              ? "Monitor indisponível"
              : "Carregando fila completa…"
            : "Exportar fila e histórico"}
        </button>
      </div>
      <p>
        <Term k="queue">Fila de sinais</Term> · {items.length} curvas · Um{" "}
        <Term k="peak">pico principal</Term> por curva. A classificação
        automática é experimental. Nenhum sinal desta fila constitui uma nova
        confirmação.
      </p>
      {all.length !== data.rows.length && (
        <p role="alert">
          {data.rows.length - all.length} registros sem correspondência entre
          curva, pico e pontuações foram omitidos.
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
          Lote inicial
        </button>
        <button
          disabled={!watch}
          aria-pressed={monitoring}
          onClick={() => {
            switchBatch(true);
            clear();
          }}
        >
          Coletas TESS
        </button>
        <a className="studyjump" href="#prova">
          O que a busca acha ↓
        </a>
        <a className="studyjump" href="#ampla">
          Busca em milhares de estrelas ↓
        </a>
        <a className="studyjump" href="#ampliacao">
          Mapa de cobertura ↓
        </a>
        <a className="studyjump" href="#cobertura">
          Cobertura TESS ↓
        </a>
        <a className="studyjump" href="#monitoramento">
          Monitoramento ↓
        </a>
        <a className="studyjump" href="#investigacao">
          Dossiês ↓
        </a>
        <a className="studyjump" href="#gaia">
          Comparação com Gaia ↓
        </a>
        <a className="studyjump" href="#ia">
          Análise da IA ↓
        </a>
        <a className="studyjump" href="#revisao">
          Revisão Kepler ↓
        </a>
        <a className="studyjump" href="#expansao">
          Ranking de sinais ↓
        </a>
        <a className="studyjump" href="#multissetorial">
          Teste entre setores ↓
        </a>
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
            <span>{v || "Todos"}</span>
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
          placeholder="Nome, KIC ou TIC"
          aria-label="Buscar sinal"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            reset();
          }}
        />
        {select("Missão", scope, filter, ["Kepler", "TESS"])}
        {select("Amostra", split, group, Object.values(splits))}
        {select("Referência", source, refine, Object.values(reference))}
        {select("Prioridade", priority, rank, priorities)}
        {select("Classificação", kind, classify, categories)}
        <button onClick={clear}>Redefinir filtros</button>
      </div>
      <details>
        <summary>Como ordenamos os sinais?</summary>
        <p>
          O BLS, a floresta aleatória e a rede convolucional usam os limites da
          validação v1. A prioridade alta exige três ou mais passagens, três
          resultados acima ou iguais aos limites e nenhum alerta. A média exige
          pelo menos três passagens e dois resultados favoráveis nos demais
          casos. Os outros sinais recebem prioridade baixa.
        </p>
        <p>
          Primeiro verificamos se faltam passagens. Depois procuramos alertas de
          eclipse. Sem alertas, separamos sinais com três, dois ou menos
          resultados favoráveis. Desempatamos por concordância, sinal sobre
          ruído e identificador. Catálogo e revisão humana ficam fora do
          cálculo.
        </p>
        <p>
          O lote inclui estrelas já conhecidas. Use Amostra para separar treino,
          validação, teste e TESS externo. Os controles mantêm a divisão do lote
          e ficaram fora do treino supervisionado. A aplicação no TESS é
          exploratória. A versão 2 tem avaliação separada.
        </p>
      </details>
      {log === null && (
        <p role="alert">
          Histórico local inacessível. A gravação está bloqueada para preservar
          os registros.
        </p>
      )}
      {warning && <p role="alert">{warning}</p>}
      <div role="status">{saved}</div>
      {active ? (
        <div className="queuegrid">
          <div>
            <div className="qrow qlabels">
              <Term k="ids">Identificador</Term>
              <Term k="period">Período</Term>
              <Term k="priority">Prioridade</Term>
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
                  {fmt(i.p.period)} d<small>{i.p.events} passagens</small>
                </span>
                <span>
                  <i className={"qdot p" + i.priority} />
                  {priorities[i.priority]}
                  <small>{log ? state(i) : "—"}</small>
                </span>
              </button>
            ))}
            <div className="qpager mono">
              <span>
                {first + 1}–{first + rows.length} de {matches.length}
              </span>
              <button
                aria-label="Sinais anteriores"
                disabled={!first}
                onClick={() => {
                  page(first - size);
                  choose("");
                }}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Próximos sinais"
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
          Nenhum sinal corresponde a esses filtros.{" "}
          <button onClick={clear}>Ver todos os sinais</button>
        </p>
      )}
      <Monitor watch={watch} failed={failed} open={open} />
      {watch && <Coverage watch={watch} open={open} />}
      {watch?.growth && (
        <Growth watch={watch} growth={watch.growth} open={open} />
      )}
      <Proof />
      <Wide />
      <Dossier
        all={all}
        data={data}
        watch={watch}
        review={open}
        multi={multi.snapshot?.cases}
      />
      <MultiSector {...multi} />
      <Expansion />
      <KeplerReview />
      <Screening />
      <CrossCheck />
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
      <h3>{categories[category]}</h3>
      <p>
        <Term k="catalog">Referência do alvo</Term> · {reference[row.group]}{" "}
        {label ? "· " + label : ""}
      </p>
      <p>
        <Term k="agreement">Concordância</Term> de {votes} em 3 ·{" "}
        <Term k="event">{p.events} passagens</Term> ·{" "}
        <Term k="depth">{fmt(p.depth * 1e6, 1)} ppm</Term>
      </p>
      {p.alerts.map((a) => (
        <p key={a}>
          <Term k={a.includes("par/") ? "odd" : "secondary"}>{a}</Term>
        </p>
      ))}
      <details>
        <summary>Evidências e referência · v1</summary>
        {methods.map((k, i) => (
          <p key={k}>
            <Term k={i === 0 ? "bls" : i === 1 ? "trees" : "cnn"}>{k}</Term>{" "}
            {fmt(s[k], 5)} · <Term k="threshold">limiar</Term>{" "}
            {fmt(thresholds[k], 5)} ·{" "}
            {s[k] >= thresholds[k] ? "atingido" : "abaixo"}
          </p>
        ))}
        <p>
          <Term k="epoch">Época</Term> {fmt(p.epoch, 6)}{" "}
          <Term k="bjd">{mission(item) === "TESS" ? "BTJD" : "BKJD"}</Term> ·{" "}
          <Term k="duration">Duração</Term> {fmt(p.duration * 24)} h
        </p>
        <p>
          A referência pode corresponder a outro pico. Consulte a associação na
          curva.
        </p>
        <a href={row.info.url}>Fonte original · MAST</a>
      </details>
      <div className="caseactions">
        <a href={"#investigacao/" + row.id}>Abrir dossiê</a>
        <button onClick={() => inspect(row.id)}>
          Examinar curva <ArrowUpRight />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(next);
        }}
      >
        <Term k="review">Revisão humana</Term>
        <textarea
          aria-label="Nota de revisão"
          maxLength={1500}
          placeholder="Registre o que observou…"
          value={draft}
          onChange={(e) => change(e.target.value)}
        />
        <div className="row">
          <select
            aria-label="Decisão de revisão"
            value={next}
            onChange={(e) => set(e.target.value as Stage)}
          >
            {stages.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            className="primary"
            disabled={
              !history ||
              (!draft.trim() && next === (history[0]?.status ?? stages[0]))
            }
          >
            Salvar revisão
          </button>
        </div>
      </form>
      <details>
        <summary>Histórico deste sinal ({history?.length ?? "—"})</summary>
        {history?.length ? (
          history.map((e) => (
            <p key={e.at}>
              {new Date(e.at).toLocaleString("pt-BR")} · {e.status}
              <br />
              {e.note}
            </p>
          ))
        ) : (
          <p>Nenhuma revisão registrada.</p>
        )}
      </details>
      <p>
        {draft ? "Nota ainda não salva." : "Histórico local neste navegador."}{" "}
        Exporte para manter uma cópia.
      </p>
    </>
  );
}
