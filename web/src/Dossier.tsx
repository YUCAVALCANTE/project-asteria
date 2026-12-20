import type { MultiCase } from "./MultiSector";
import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Term } from "./Help";
import { categories, priorities, type SignalItem } from "./triage";
import type { SetData } from "./Research";
import type { Watch } from "./Monitor";
import "./dossier.css";

type Stats = {
  total: number;
  usable: number;
  positive: number;
  median: number | null;
  withoutLargest: number | null;
};
type Series = Stats & {
  events: { points: number; time: number; depth: number | null }[];
};
type Check = {
  sector: number;
  id: string;
  url: string;
  sha256: string;
  projected: Series;
  matches: { rank: number; period: number; factor: number; delta: number }[];
};
type Analysis = {
  sha256: string;
  period: number;
  epoch: number;
  primary: Series;
  secondary: Stats;
  others: Check[];
  profile: (number | null)[];
};
type File = { version: string; items: Record<string, Analysis> };
const fmt = (n: number, d = 5) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const ppm = (n: number | null) =>
  n === null ? "Sem dados" : fmt(n, 1) + " ppm";
const title = (i: SignalItem) =>
  i.row.id.startsWith("TIC")
    ? i.row.id.split("-")[0].replace("TIC", "TIC ") +
      " · Setor " +
      (i.row.info.sector ?? 1)
    : "KIC " + i.row.id + " · Q2";
const reference = (i: SignalItem) =>
  i.row.label.name || i.row.label.kepler_name || i.row.label.kepoi_name;
function Profile({
  values,
  width,
}: {
  values: Analysis["profile"];
  width: number;
}) {
  const numbers = values.filter((v): v is number => v !== null);
  const lo = Math.min(0, ...numbers),
    hi = Math.max(1, ...numbers);
  const y = (n: number) => 24 + (142 * (n - lo)) / (hi - lo);
  return (
    <div className="fold">
      <svg
        viewBox="0 0 480 205"
        role="img"
        aria-label="Brilho corrigido ao redor da passagem. Pontos mais baixos indicam menos luz."
      >
        <rect x="217" width="100" height="178" fill="#ffbd3e" opacity=".38" />
        {[hi, lo].map((v) => (
          <g key={v}>
            <line
              x1="67"
              x2="467"
              y1={y(v)}
              y2={y(v)}
              stroke="#9ea9a5"
              strokeDasharray="3 5"
            />
            <text x="62" y={y(v) + 4} textAnchor="end">
              {fmt(-v, 0)}
            </text>
          </g>
        ))}
        <path d={"M67 " + y(0) + "h400"} stroke="#72809c" />
        {values.map((v, i) =>
          v === null ? null : (
            <circle
              key={i}
              cx={67 + (i + 0.5) * 12.5}
              cy={y(v)}
              r="4.6"
              fill={i >= 12 && i < 20 ? "#dc2430" : "#034fb9"}
            >
              <title>
                {fmt((i - 15.5) * 3 * width, 2)} h · {ppm(-v)}
              </title>
            </circle>
          ),
        )}
        {[-2, -1, 0, 1, 2].map((i) => (
          <text key={i} x={67 + 100 * (i + 2)} y="196" textAnchor="middle">
            {fmt(24 * i * width, 1)}
          </text>
        ))}
      </svg>
      <p>
        <Term k="phase">Passagens sobrepostas</Term> ·{" "}
        <Term k="ppm">Brilho em ppm</Term> · Horas em relação ao centro. A faixa
        amarela marca a duração estimada. Intervalos vazios ficam sem ponto.
      </p>
    </div>
  );
}
function Events({ stats, unit }: { stats: Series; unit: string }) {
  return (
    <details>
      <summary>Conferir as {stats.total} janelas previstas</summary>
      <div className="caseTable">
        <div>
          <span>Centro ({unit})</span>
          <span>Medições</span>
          <span>Queda local</span>
        </div>
        {stats.events.map((e) => (
          <div key={e.time}>
            <span>{fmt(e.time)}</span>
            <span>{e.points}</span>
            <span>{ppm(e.depth)}</span>
          </div>
        ))}
      </div>
    </details>
  );
}
function reason(a: Analysis) {
  const p = a.primary;
  if (p.usable < 3)
    return "Há menos de três passagens com cobertura suficiente. A repetição precisa de mais observações.";
  if (p.median !== null && p.median <= 0)
    return "Na passagem típica, o brilho não caiu em relação aos intervalos vizinhos.";
  if (p.withoutLargest !== null && p.withoutLargest <= 0)
    return "Ao retirar a maior queda, a mediana deixa de indicar perda de luz. Inspecione esse evento isoladamente.";
  return "A queda mediana persiste ao retirar a passagem mais profunda. Isso permite investigar a repetição, mas não identifica sua causa.";
}
export function Dossier({
  multi,
  all,
  data,
  watch,
  review,
}: {
  multi?: MultiCase[];
  all: SignalItem[];
  data: SetData;
  watch?: Watch;
  review: (id: string) => void;
}) {
  const [file, set] = useState<File>(),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  const [scope, filter] = useState("different"),
    [id, choose] = useState("");
  const updated = watch?.reports.at(-1)?.finished;
  useEffect(() => {
    const c = new AbortController();
    fail(false);
    fetch("./research/watch/dossiers.json", {
      signal: c.signal,
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d.items || !d.version) throw Error();
        set(d);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [updated, attempt]);
  useEffect(() => {
    function navigate() {
      if (
        location.hash === "#investigacao" ||
        location.hash.startsWith("#investigacao/")
      ) {
        const code = location.hash.split("/")[1];
        if (code) {
          filter("all");
          choose(code);
        }
        document.getElementById("investigacao")?.scrollIntoView();
      }
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [!!file, !!watch]);
  const different = new Set(
    watch?.records
      .filter((i) => i.comparison.status === "Período diferente")
      .map((i) => i.row.id),
  );
  const filters: [string, string, (i: SignalItem) => boolean][] = [
    ["different", "Períodos diferentes", (i) => different.has(i.row.id)],
    ["high", "Prioridade alta", (i) => i.priority === 0],
    ["alerts", "Alertas de eclipse", (i) => !!i.p.alerts.length],
    ["all", "Todos", () => true],
  ];
  const choices = filters.find((f) => f[0] === scope)!;
  const rows = all.filter(choices[2]);
  const item = id ? rows.find((i) => i.row.id === id) : rows[0];
  const a = item ? file?.items[item.row.id] : undefined;
  function focus(uid: string) {
    history.replaceState(null, "", "#investigacao/" + uid);
    choose(uid);
  }
  return (
    <section id="investigacao" className="casebook">
      <small>
        <i className="spectrum" />
        Etapa 07 · Investigação científica
      </small>
      <h2>Dossiês de sinais</h2>
      <div className="casefilters">
        <select
          aria-label="Grupo de dossiês"
          value={scope}
          onChange={(e) => {
            filter(e.target.value);
            choose("");
            history.replaceState(null, "", "#investigacao");
          }}
        >
          {filters.map(([v, n, fn]) => (
            <option key={v} value={v}>
              {n} ({all.filter(fn).length})
            </option>
          ))}
        </select>
        <select
          aria-label="Dossiê do sinal"
          disabled={!rows.length}
          value={item?.row.id ?? ""}
          onChange={(e) => focus(e.target.value)}
        >
          {rows.map((i) => (
            <option key={i.key} value={i.row.id}>
              {title(i)} {reference(i) ? "· " + reference(i) : ""}
            </option>
          ))}
        </select>
      </div>
      {failed ? (
        <button onClick={() => retry(attempt + 1)}>
          Falha ao carregar dossiês. Tentar novamente
        </button>
      ) : !file ? (
        <p>Carregando medições…</p>
      ) : !item ? (
        <p>Nenhum sinal disponível nesta seleção. Confira o grupo Todos.</p>
      ) : !a ||
        a.sha256 !== item.row.sha256 ||
        a.period !== item.p.period ||
        a.epoch !== item.p.epoch ? (
        <p>
          O dossiê e a curva correspondem a versões diferentes. Reprocesse as
          medições.
        </p>
      ) : (
        <Report
          key={item.key}
          a={a}
          data={data}
          i={item}
          review={review}
          version={file.version}
          follow={multi?.find(
            (c) =>
              c.id === item.row.id &&
              c.products.some((r) => r.sha256 === item.row.sha256),
          )}
        />
      )}
    </section>
  );
}
function Report({
  follow,
  a,
  i,
  data,
  review,
  version,
}: {
  follow?: MultiCase;
  a: Analysis;
  i: SignalItem;
  data: SetData;
  review: (id: string) => void;
  version: string;
}) {
  const { row, p, category } = i,
    unit = row.id.startsWith("TIC") ? "BTJD" : "BKJD";
  const stats = a.primary;
  const period = Number(row.label.period || row.label.koi_period);
  const peaks = data.peaks[row.id].peaks;
  function download() {
    const doc = {
      version,
      model: data.report.version,
      row,
      peaks,
      score: i.s,
      thresholds: data.report.thresholds,
      classification: categories[category],
      priority: priorities[i.priority],
      checks: a,
      multisector: follow,
      summary: reason(a),
      units: {
        time: unit,
        period: "d",
        duration: "d",
        depth: "relative flux",
        localDepth: "ppm",
        profile: "ppm deficit",
      },
      notice: "Triagem exploratória, sem confirmação planetária.",
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
    );
    link.download = row.id + "-dossie.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <article>
      <div className="casehead">
        <h3>{title(i)}</h3>
        <div>
          <button onClick={download}>
            <Download />
            Baixar dossiê
          </button>
          <button
            onClick={() => {
              document.body.classList.add("caseprint");
              try {
                window.print();
              } finally {
                document.body.classList.remove("caseprint");
              }
            }}
          >
            <Printer />
            Imprimir
          </button>
          <button className="primary" onClick={() => review(row.id)}>
            Voltar à fila
          </button>
        </div>
      </div>
      <div className="casesplit">
        <div>
          <small>
            {categories[category]} · v1 · Prioridade {priorities[i.priority]}
          </small>
          <h3>{fmt(p.period, 6)} dias</h3>
          <p>
            <Term k="period">Período estimado</Term> ·{" "}
            <Term k="duration">{fmt(p.duration * 24, 2)} h por passagem</Term> ·{" "}
            <Term k="snr">S/R {fmt(p.snr, 1)}</Term>
          </p>
          <p>{reason(a)}</p>
          <p>
            <Term k="coverage">Cobertura</Term> em {stats.usable} de{" "}
            {stats.total} janelas.{" "}
            {stats.usable > 0 && (
              <>
                Em {stats.positive} delas o brilho ficou abaixo do nível
                vizinho. A <Term k="localDepth">queda mediana</Term> foi de{" "}
                {ppm(stats.median)}.
              </>
            )}
          </p>
          {stats.withoutLargest !== null && (
            <p>Sem a maior queda · {ppm(stats.withoutLargest)}</p>
          )}
          <Events stats={stats} unit={unit} />
        </div>
        <Profile values={a.profile} width={p.duration} />
      </div>
      <h4>O que aparece nas outras observações?</h4>
      {!a.others.length && (
        <p>
          Há apenas uma curva desta estrela na amostra. Ainda não é possível
          verificar a repetição em outro período de observação.
        </p>
      )}
      {a.others.map((o) => (
        <div className="casecheck" key={o.id}>
          <div>
            <small>TESS · Setor {o.sector}</small>
            {o.matches.length ? (
              o.matches.map((m) => (
                <p key={m.rank}>
                  Pico {m.rank} · {fmt(m.period)} dias ·{" "}
                  {m.factor === 1 ? (
                    "período próximo"
                  ) : (
                    <Term k="harmonic">
                      {m.factor > 1
                        ? fmt(m.factor) + " vezes o período"
                        : "período dividido por " + fmt(1 / m.factor)}
                    </Term>
                  )}{" "}
                  · diferença de {fmt(100 * m.delta, 3)}%
                </p>
              ))
            ) : (
              <p>
                Os cinco picos não mostram um período próximo, duplo, triplo,
                quádruplo ou suas frações.
              </p>
            )}
            <a href={"#investigacao/" + o.id}>
              Abrir dossiê do setor {o.sector} ↗
            </a>
          </div>
          <div>
            <small>Teste em horários previstos</small>
            <p>
              {o.projected.usable ? (
                <>
                  O brilho caiu em {o.projected.positive} de{" "}
                  {o.projected.usable} janelas utilizáveis. Queda mediana de{" "}
                  {ppm(o.projected.median)}.
                </>
              ) : (
                "Nenhuma janela com cobertura suficiente."
              )}{" "}
              A projeção mantém o período e a época fixos. Pequenos erros se
              acumulam entre setores.
            </p>
            <Events stats={o.projected} unit={unit} />
          </div>
        </div>
      ))}
      {follow && (
        <div className="casefollow">
          <p>
            <strong>Teste entre setores · {follow.test.verdict}</strong>
            <br />
            Com o período ajustado de {fmt(follow.fit.fixed.period, 6)} dias, o
            brilho caiu em {follow.test.positive} de {follow.test.usable}{" "}
            janelas reservadas.
          </p>
          <a href={"#multissetorial/" + follow.tic}>
            Conferir teste entre setores ↓
          </a>
        </div>
      )}
      <div className="casepair">
        <div>
          <h4>Outras explicações para a queda</h4>
          <p>
            <Term k="odd">Diferença par/ímpar</Term> ·{" "}
            {p.odd_even == null ? "Sem dados" : ppm(p.odd_even * 1e6)} ·{" "}
            {p.alerts.some((v) => v.includes("par/")) ? "Alerta" : "Sem alerta"}
          </p>
          <p>
            <Term k="secondary">Eclipse secundário</Term> ·{" "}
            {p.alerts.some((v) => v.includes("secundário"))
              ? "Alerta"
              : "Sem alerta"}
            . A meia volta, a queda local mediana foi de{" "}
            {ppm(a.secondary.median)} em {a.secondary.usable} janelas.
          </p>
          <p>
            Uma estrela dupla, a atividade da estrela ou falhas nas medições
            podem imitar um trânsito. Os alertas do BLS orientam a revisão.
            Mesmo sem alertas, a origem continua em aberto.
          </p>
        </div>
        <div>
          <h4>Referência e procedência</h4>
          <p>
            {reference(i) || "Sem referência associada"}
            {row.group === "false" ? " · Falso positivo catalogado" : ""}.{" "}
            {period > 0 && (
              <>
                Período de referência de {fmt(period, 6)} dias. Diferença de{" "}
                {fmt(Math.abs(p.period / period - 1) * 100, 3)}%. O período
                sozinho não identifica o objeto.
              </>
            )}
          </p>
          <p>
            <Term k="epoch">Época</Term> {fmt(p.epoch, 6)} {unit} ·{" "}
            {row.info.usable} medições ·{" "}
            <a href={row.info.url}>FITS no MAST ↗</a>
          </p>
          <p>
            Protocolo {version} ·{" "}
            <Term k="agreement">{i.votes} de 3 métodos</Term>. Análise
            exploratória, sem confirmação planetária.
          </p>
        </div>
      </div>
      <details>
        <summary>Como ler os resultados</summary>
        <p>
          Usamos o pico principal de cada curva. Uma janela só vale quando há ao
          menos duas medições e metade da cobertura esperada no centro e em cada
          trecho de referência. Valores positivos representam perda de luz. Uma
          queda pequena também pode ser ruído. A comparação entre setores aceita
          diferenças menores que 1% e não ajusta a fase. Os alertas vêm do BLS
          original. Os cálculos locais usam medianas independentes dessas
          pontuações.
        </p>
      </details>
    </article>
  );
}
