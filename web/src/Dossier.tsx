import { locale, say, t } from "./i18n";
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
  n.toLocaleString(locale, { maximumFractionDigits: d });
const ppm = (n: number | null) =>
  n === null ? t("Sem dados", "No data") : fmt(n, 1) + " ppm";
const title = (i: SignalItem) =>
  i.row.id.startsWith("TIC")
    ? i.row.id.split("-")[0].replace("TIC", "TIC ") +
      t(" · Setor ", " · Sector ") +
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
        aria-label={t(
          "Brilho corrigido ao redor da passagem. Pontos mais baixos indicam menos luz.",
          "Corrected brightness around the passage. Lower points mean less light.",
        )}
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
        {t(
          <>
            <Term k="phase">Passagens sobrepostas</Term> ·{" "}
            <Term k="ppm">Brilho em ppm</Term> · Horas em relação ao centro. A
            faixa amarela marca a duração estimada. Intervalos vazios ficam sem
            ponto.
          </>,
          <>
            <Term k="phase">Overlaid passages</Term> ·{" "}
            <Term k="ppm">Brightness in ppm</Term> · Hours from the center. The
            yellow band marks the estimated duration. Empty intervals have no
            point.
          </>,
        )}
      </p>
    </div>
  );
}
function Events({ stats, unit }: { stats: Series; unit: string }) {
  return (
    <details>
      <summary>
        {t(
          <>Conferir as {stats.total} janelas previstas</>,
          <>Check the {stats.total} predicted windows</>,
        )}
      </summary>
      <div className="caseTable">
        <div>
          <span>{t(<>Centro ({unit})</>, <>Center ({unit})</>)}</span>
          <span>{t("Medições", "Measurements")}</span>
          <span>{t("Queda local", "Local dip")}</span>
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
    return t(
      "Há menos de três passagens com cobertura suficiente. A repetição precisa de mais observações.",
      "Fewer than three passages have enough coverage. The repetition needs more observations.",
    );
  if (p.median !== null && p.median <= 0)
    return t(
      "Na passagem típica, o brilho não caiu em relação aos intervalos vizinhos.",
      "In the typical passage, the brightness did not drop compared with the neighboring intervals.",
    );
  if (p.withoutLargest !== null && p.withoutLargest <= 0)
    return t(
      "Ao retirar a maior queda, a mediana deixa de indicar perda de luz. Inspecione esse evento isoladamente.",
      "Without the largest dip, the median no longer shows a loss of light. Inspect that event on its own.",
    );
  return t(
    "A queda mediana persiste ao retirar a passagem mais profunda. Isso permite investigar a repetição, mas não identifica sua causa.",
    "The median dip remains when the deepest passage is removed. This allows the repetition to be investigated, but does not identify its cause.",
  );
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
    [
      "different",
      t("Períodos diferentes", "Different periods"),
      (i) => different.has(i.row.id),
    ],
    ["high", t("Prioridade alta", "High priority"), (i) => i.priority === 0],
    [
      "alerts",
      t("Alertas de eclipse", "Eclipse alerts"),
      (i) => !!i.p.alerts.length,
    ],
    ["all", t("Todos", "All"), () => true],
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
        {t(
          <>
            <i className="spectrum" />
            Etapa 07 · Investigação científica
          </>,
          <>
            <i className="spectrum" /> Stage 07 · Scientific investigation
          </>,
        )}
      </small>
      <h2>{t("Dossiês de sinais", "Signal dossiers")}</h2>
      <div className="casefilters">
        <select
          aria-label={t("Grupo de dossiês", "Dossier group")}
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
          aria-label={t("Dossiê do sinal", "Signal dossier")}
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
          {t(
            "Falha ao carregar dossiês. Tentar novamente",
            "Could not load the dossiers. Try again",
          )}
        </button>
      ) : !file ? (
        <p>{t("Carregando medições…", "Loading measurements…")}</p>
      ) : !item ? (
        <p>
          {t(
            "Nenhum sinal disponível nesta seleção. Confira o grupo Todos.",
            "No signal available in this selection. Check the All group.",
          )}
        </p>
      ) : !a ||
        a.sha256 !== item.row.sha256 ||
        a.period !== item.p.period ||
        a.epoch !== item.p.epoch ? (
        <p>
          {t(
            "O dossiê e a curva correspondem a versões diferentes. Reprocesse as medições.",
            "The dossier and the curve come from different versions. Reprocess the measurements.",
          )}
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
            {t("Baixar dossiê", "Download dossier")}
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
            {t("Imprimir", "Print")}
          </button>
          <button className="primary" onClick={() => review(row.id)}>
            {t("Voltar à fila", "Back to the queue")}
          </button>
        </div>
      </div>
      <div className="casesplit">
        <div>
          <small>
            {t(
              <>
                {categories[category]} · v1 · Prioridade{" "}
                {priorities[i.priority]}
              </>,
              <>
                {say(categories[category])} · v1 · {say(priorities[i.priority])}{" "}
                priority
              </>,
            )}
          </small>
          <h3>
            {t(<>{fmt(p.period, 6)} dias</>, <>{fmt(p.period, 6)} days</>)}
          </h3>
          <p>
            <Term k="period">{t("Período estimado", "Estimated period")}</Term>{" "}
            ·{" "}
            <Term k="duration">
              {t(
                <>{fmt(p.duration * 24, 2)} h por passagem</>,
                <>{fmt(p.duration * 24, 2)} h per passage</>,
              )}
            </Term>{" "}
            ·{" "}
            <Term k="snr">
              {t("S/R", "S/N")} {fmt(p.snr, 1)}
            </Term>
          </p>
          <p>{reason(a)}</p>
          <p>
            {t(
              <>
                <Term k="coverage">Cobertura</Term> em {stats.usable} de{" "}
                {stats.total} janelas.{" "}
                {stats.usable > 0 && (
                  <>
                    Em {stats.positive} delas o brilho ficou abaixo do nível
                    vizinho. A <Term k="localDepth">queda mediana</Term> foi de{" "}
                    {ppm(stats.median)}.
                  </>
                )}
              </>,
              <>
                <Term k="coverage">Coverage</Term> in {stats.usable} of{" "}
                {stats.total} windows.{" "}
                {stats.usable > 0 && (
                  <>
                    In {stats.positive} of them the brightness fell below the
                    neighboring level. The{" "}
                    <Term k="localDepth">median dip</Term> was{" "}
                    {ppm(stats.median)}.
                  </>
                )}
              </>,
            )}
          </p>
          {stats.withoutLargest !== null && (
            <p>
              {t(
                <>Sem a maior queda · {ppm(stats.withoutLargest)}</>,
                <>Without the largest dip · {ppm(stats.withoutLargest)}</>,
              )}
            </p>
          )}
          <Events stats={stats} unit={unit} />
        </div>
        <Profile values={a.profile} width={p.duration} />
      </div>
      <h4>
        {t(
          "O que aparece nas outras observações?",
          "What shows up in the other observations?",
        )}
      </h4>
      {!a.others.length && (
        <p>
          {t(
            "Há apenas uma curva desta estrela na amostra. Ainda não é possível verificar a repetição em outro período de observação.",
            "There is only one curve of this star in the sample. The repetition cannot be checked in another observing period yet.",
          )}
        </p>
      )}
      {a.others.map((o) => (
        <div className="casecheck" key={o.id}>
          <div>
            <small>
              {t(<>TESS · Setor {o.sector}</>, <>TESS · Sector {o.sector}</>)}
            </small>
            {o.matches.length ? (
              o.matches.map((m) => (
                <p key={m.rank}>
                  {t(
                    <>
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
                    </>,
                    <>
                      Peak {m.rank} · {fmt(m.period)} days ·{" "}
                      {m.factor === 1 ? (
                        "similar period"
                      ) : (
                        <Term k="harmonic">
                          {m.factor > 1
                            ? fmt(m.factor) + " times the period"
                            : "period divided by " + fmt(1 / m.factor)}
                        </Term>
                      )}{" "}
                      · difference of {fmt(100 * m.delta, 3)}%
                    </>,
                  )}
                </p>
              ))
            ) : (
              <p>
                {t(
                  "Os cinco picos não mostram um período próximo, duplo, triplo, quádruplo ou suas frações.",
                  "None of the five peaks shows a similar, double, triple or quadruple period, or their fractions.",
                )}
              </p>
            )}
            <a href={"#investigacao/" + o.id}>
              {t(
                <>Abrir dossiê do setor {o.sector} ↗</>,
                <>Open the sector {o.sector} dossier ↗</>,
              )}
            </a>
          </div>
          <div>
            <small>
              {t("Teste em horários previstos", "Test at predicted times")}
            </small>
            <p>
              {t(
                <>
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
                </>,
                <>
                  {o.projected.usable ? (
                    <>
                      The brightness dropped in {o.projected.positive} of{" "}
                      {o.projected.usable} usable windows. Median dip of{" "}
                      {ppm(o.projected.median)}.
                    </>
                  ) : (
                    "No window with enough coverage."
                  )}{" "}
                  The projection keeps the period and epoch fixed. Small errors
                  add up between sectors.
                </>,
              )}
            </p>
            <Events stats={o.projected} unit={unit} />
          </div>
        </div>
      ))}
      {follow && (
        <div className="casefollow">
          <p>
            {t(
              <>
                <strong>Teste entre setores · {follow.test.verdict}</strong>
                <br />
                Com o período ajustado de {fmt(follow.fit.fixed.period, 6)}{" "}
                dias, o brilho caiu em {follow.test.positive} de{" "}
                {follow.test.usable} janelas reservadas.
              </>,
              <>
                <strong>
                  Test across sectors · {say(follow.test.verdict)}
                </strong>{" "}
                <br /> With the period adjusted to{" "}
                {fmt(follow.fit.fixed.period, 6)} days, the brightness dropped
                in {follow.test.positive} of {follow.test.usable} reserved
                windows.
              </>,
            )}
          </p>
          <a href={"#multissetorial/" + follow.tic}>
            {t(
              "Conferir teste entre setores →",
              "See the test across sectors →",
            )}
          </a>
        </div>
      )}
      <div className="casepair">
        <div>
          <h4>
            {t(
              "Outras explicações para a queda",
              "Other explanations for the dip",
            )}
          </h4>
          <p>
            <Term k="odd">
              {t("Diferença par/ímpar", "Odd/even difference")}
            </Term>{" "}
            ·{" "}
            {p.odd_even == null
              ? t("Sem dados", "No data")
              : ppm(p.odd_even * 1e6)}{" "}
            ·{" "}
            {p.alerts.some((v) => v.includes("par/"))
              ? t("Alerta", "Alert")
              : t("Sem alerta", "No alert")}
          </p>
          <p>
            {t(
              <>
                <Term k="secondary">Eclipse secundário</Term> ·{" "}
                {p.alerts.some((v) => v.includes("secundário"))
                  ? "Alerta"
                  : "Sem alerta"}
                . A meia volta, a queda local mediana foi de{" "}
                {ppm(a.secondary.median)} em {a.secondary.usable} janelas.
              </>,
              <>
                <Term k="secondary">Secondary eclipse</Term> ·{" "}
                {p.alerts.some((v) => v.includes("secundário"))
                  ? "Alert"
                  : "No alert"}
                . Half an orbit later, the median local dip was{" "}
                {ppm(a.secondary.median)} in {a.secondary.usable} windows.
              </>,
            )}
          </p>
          <p>
            {t(
              "Uma estrela dupla, a atividade da estrela ou falhas nas medições podem imitar um trânsito. Os alertas do BLS orientam a revisão. Mesmo sem alertas, a origem continua em aberto.",
              "A double star, stellar activity or measurement faults can mimic a transit. The BLS alerts guide the review. Even without alerts, the origin remains open.",
            )}
          </p>
        </div>
        <div>
          <h4>{t("Referência e procedência", "Reference and provenance")}</h4>
          <p>
            {reference(i) ||
              t("Sem referência associada", "No matching reference")}
            {row.group === "false"
              ? t(" · Falso positivo catalogado", " · Cataloged false positive")
              : ""}
            .{" "}
            {period > 0 && (
              <>
                {t(
                  <>
                    Período de referência de {fmt(period, 6)} dias. Diferença de{" "}
                    {fmt(Math.abs(p.period / period - 1) * 100, 3)}%. O período
                    sozinho não identifica o objeto.
                  </>,
                  <>
                    Reference period of {fmt(period, 6)} days. Difference of{" "}
                    {fmt(Math.abs(p.period / period - 1) * 100, 3)}%. The period
                    alone does not identify the object.
                  </>,
                )}
              </>
            )}
          </p>
          <p>
            {t(
              <>
                <Term k="epoch">Época</Term> {fmt(p.epoch, 6)} {unit} ·{" "}
                {row.info.usable} medições ·{" "}
                <a href={row.info.url}>FITS no MAST ↗</a>
              </>,
              <>
                <Term k="epoch">Epoch</Term> {fmt(p.epoch, 6)} {unit} ·{" "}
                {row.info.usable} measurements ·{" "}
                <a href={row.info.url}>FITS at MAST ↗</a>
              </>,
            )}
          </p>
          <p>
            {t(
              <>
                Protocolo {version} ·{" "}
                <Term k="agreement">{i.votes} de 3 métodos</Term>. Análise
                exploratória, sem confirmação planetária.
              </>,
              <>
                Protocol {version} ·{" "}
                <Term k="agreement">{i.votes} of 3 methods</Term>. Exploratory
                analysis, no planet confirmation.
              </>,
            )}
          </p>
        </div>
      </div>
      <details>
        <summary>
          {t("Como ler os resultados", "How to read the results")}
        </summary>
        <p>
          {t(
            "Usamos o pico principal de cada curva. Uma janela só vale quando há ao menos duas medições e metade da cobertura esperada no centro e em cada trecho de referência. Valores positivos representam perda de luz. Uma queda pequena também pode ser ruído. A comparação entre setores aceita diferenças menores que 1% e não ajusta a fase. Os alertas vêm do BLS original. Os cálculos locais usam medianas independentes dessas pontuações.",
            "We use the main peak of each curve. A window counts only when it has at least two measurements and half of the expected coverage in the center and in each reference segment. Positive values mean a loss of light. A small dip can also be noise. The comparison across sectors accepts differences smaller than 1% and does not adjust the phase. The alerts come from the original BLS. The local calculations use medians that are independent of those scores.",
          )}
        </p>
      </details>
    </article>
  );
}
