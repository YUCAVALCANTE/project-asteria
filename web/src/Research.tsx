import { locale, say, t as tr } from "./i18n";
import { merge, useWatch } from "./Monitor";
import { Discoveries } from "./Discoveries";
import { go, Part } from "./routes";
import { Term } from "./Help";
import { memo, useMemo, useEffect, useState, useRef } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import "./research.css";

type Info = {
  tic?: number;
  sector?: number;
  usable: number;
  read: number;
  version: string;
  TIMEDEL: number;
  url: string;
  span: number;
  raw_sha256: string;
};
type Row = {
  id: string;
  split: string;
  group: string;
  sha256: string;
  info: Info;
  label: {
    kepler_name?: string;
    name?: string;
    kepoi_name?: string;
    koi_period?: string;
    period?: number;
    koi_fpflag_ss?: string;
  };
};
type Peak = {
  odd_even?: number | null;
  period: number;
  epoch: number;
  duration: number;
  snr: number;
  events: number;
  depth: number;
  alerts: string[];
};
type Scores = {
  id: string;
  score: Record<string, number>;
  rank: number | null;
};
type Metric = {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number;
  recall: number;
  ap: number;
};
type Report = {
  version: string;
  thresholds: Record<string, number>;
  train_ids: string[];
  validation: { n: number };
  test: { n: number; BLS: Metric; RF: Metric; CNN: Metric };
  items: Scores[];
};
export type SetData = {
  rows: Row[];
  report: Report;
  peaks: Record<string, { sha256: string; peaks: Peak[] }>;
};
type Curve = {
  time: number[];
  flux: number[];
  corrected: number[];
  error: number[];
  sha256: string;
};
const groups: Record<string, string> = {
  tess: tr("TESS · Setor 1", "TESS · Sector 1"),
  watch: tr("TESS · Monitoramento", "TESS · Monitoring"),
  planet: tr("Kepler · Confirmados", "Kepler · Confirmed"),
  false: tr("Kepler · Falsos positivos", "Kepler · False positives"),
  control: tr("Kepler · Controles", "Kepler · Controls"),
};
const splits: Record<string, string> = {
  train: tr("Treino", "Training"),
  validation: tr("Validação", "Validation"),
  test: tr("Teste", "Test"),
  external: tr("Externo", "External"),
};
const fmt = (n: number, d = 3) =>
  n.toLocaleString(locale, { maximumFractionDigits: d });
const name = (r: Row) =>
  r.label.name ||
  r.label.kepler_name ||
  r.label.kepoi_name ||
  (r.group === "watch"
    ? tr("Alvo monitorado", "Monitored target")
    : tr("Controle", "Control"));
const ident = (r: Row) =>
  r.id.startsWith("TIC") ? r.id.replace("TIC", "TIC ") : "KIC " + r.id;
const views = [
  tr("Série temporal", "Time series"),
  tr("Órbita completa", "Full orbit"),
  tr("Trânsito ampliado", "Transit close-up"),
];

function Signal({
  curve,
  peak,
  view,
}: {
  curve: Curve;
  peak: Peak;
  view: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    function draw() {
      const width = canvas.clientWidth,
        scale = devicePixelRatio;
      canvas.width = width * scale;
      canvas.height = 244 * scale;
      const g = canvas.getContext("2d")!;
      g.scale(scale, scale);
      const t = curve.time,
        values = view ? curve.corrected : curve.flux;
      const span = t[t.length - 1] - t[0],
        p = peak.period;
      const extent = view === 2 ? 2.5 * peak.duration : p / 2;
      const points = t
        .map((v, i) => {
          const delta = v - peak.epoch;
          const offset = delta - Math.round(delta / p) * p;
          return [
            view ? 0.5 + offset / (2 * extent) : (v - t[0]) / span,
            values[i],
          ];
        })
        .filter(([x]) => x >= 0 && x <= 1);
      if (!points.length) {
        g.fillText(
          tr("Sem cobertura nesta janela", "No coverage in this window"),
          10,
          30,
        );
        return;
      }
      const y = points.map((a) => a[1]),
        low = Math.min(0, ...y),
        hi = Math.max(0, ...y),
        w = width - 86;
      g.font = '11px "IBM Plex Mono",monospace';
      g.textAlign = "right";
      g.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const py = 14 + 49 * i;
        g.fillStyle = "#34343a";
        g.fillText(fmt(hi - ((hi - low) * i) / 4, 0), 58, py + 4);
        g.strokeStyle = "#cacfbe";
        g.beginPath();
        g.moveTo(64, py);
        g.lineTo(width - 22, py);
        g.stroke();
      }
      if (view) {
        g.fillStyle = "#ffce5055";
        const cover = Math.min(1, peak.duration / (2 * extent));
        g.fillRect(64 + (w * (1 - cover)) / 2, 14, w * cover, 196);
      }
      g.fillStyle = "#0645a39e";
      for (const [x, v] of points)
        g.fillRect(63 + x * w, 13 + (196 * (hi - v)) / (hi - low || 1), 2, 2);
      g.fillStyle = "#242534";
      g.textAlign = "center";
      for (let i = 0; i < 5; i++)
        g.fillText(
          fmt(view ? (i / 2 - 1) * extent * 24 : (span * i) / 4, 1),
          64 + (w * i) / 4,
          232,
        );
    }
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    draw();
    return () => ro.disconnect();
  }, [curve, peak, view]);
  return (
    <canvas
      role="img"
      aria-label={
        views[view] + tr(" em partes por milhão", " in parts per million")
      }
      ref={ref}
    />
  );
}
function Metrics({ report: r }: { report: Report }) {
  return (
    <details className="metrics">
      <summary>
        {tr(
          "Como os modelos se saíram no teste? · Versão 1",
          "How did the models do in the test? · Version 1",
        )}
      </summary>
      <p>
        {tr(
          <>
            Treino em {r.train_ids.length} <Term k="event">eventos</Term> e
            validação em {r.validation.n}. O teste mede a classificação de{" "}
            {r.test.n} <Term k="event">eventos</Term> associados ao catálogo por
            período e época entre os cinco picos. Os{" "}
            <Term k="event">eventos</Term> perdidos antes desta etapa ficam fora
            dessas métricas.
          </>,
          <>
            Training on {r.train_ids.length} <Term k="event">events</Term> and
            validation on {r.validation.n}. The test measures the classification
            of {r.test.n} <Term k="event">events</Term> matched to the catalog
            by period and epoch among the five peaks.{" "}
            <Term k="event">Events</Term> lost before this step are left out of
            these metrics.
          </>,
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>
              <Term k="model">{tr("Modelo", "Model")}</Term>
            </th>
            <th>
              <Term k="recovery">
                {tr("Acertos em planetas", "Planets identified")}
              </Term>
            </th>
            <th>
              <Term k="alarm">{tr("Falsos alarmes", "False alarms")}</Term>
            </th>
            <th>
              <Term k="precision">{tr("Precisão", "Precision")}</Term>
            </th>
          </tr>
        </thead>
        <tbody>
          {(["BLS", "RF", "CNN"] as const).map((k) => {
            const m = r.test[k];
            return (
              <tr key={k}>
                <td>{k}</td>
                <td>
                  {m.tp}/{m.tp + m.fn}
                </td>
                <td>
                  {m.fp}/{m.fp + m.tn}
                </td>
                <td>{fmt(m.precision * 100, 1)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        {tr(
          <>
            A rede convolucional (CNN) aceitou {r.test.CNN.fp} dos{" "}
            {r.test.CNN.fp + r.test.CNN.tn} falsos positivos. A floresta
            aleatória (RF) aceitou {r.test.RF.fp}. Os escores são experimentais
            e não representam probabilidades. A avaliação usa apenas Kepler. Os
            controles sem registro KOI e as curvas TESS ficam fora do treino
            supervisionado e das métricas.
          </>,
          <>
            The convolutional network (CNN) accepted {r.test.CNN.fp} of the{" "}
            {r.test.CNN.fp + r.test.CNN.tn} false positives. The random forest
            (RF) accepted {r.test.RF.fp}. The scores are experimental and are
            not probabilities. The evaluation uses Kepler only. Controls with no
            KOI record and TESS curves are left out of supervised training and
            of the metrics.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
            No lote completo, o BLS associou 67 dos 102 planetas à época e ao
            período de referência. Em 8 dos 30 controles, o pico principal teve
            ao menos três <Term k="event">eventos</Term> e sinal/ruído ≥ 7.
            Ainda não sabemos a origem desses sinais.
          </>,
          <>
            In the full batch, BLS matched 67 of the 102 planets to the
            reference epoch and period. In 8 of the 30 controls, the main peak
            had at least three <Term k="event">events</Term> and a
            signal-to-noise ratio ≥ 7. We do not know the origin of these
            signals yet.
          </>,
        )}
      </p>
      <a href="./research/scores.json" download>
        {tr("Baixar relatório completo", "Download full report")}
      </a>
    </details>
  );
}

// Keeps the choice when the panel has not been opened yet.
let asked = "TIC289793076";
export function openResearch(id: string) {
  asked = id;
  go("pesquisa");
  window.dispatchEvent(new CustomEvent("asteria-target", { detail: id }));
}

export const Research = memo(function Research() {
  const [base, setData] = useState<SetData>(),
    [id, select] = useState(() => asked),
    [curve, setCurve] = useState<Curve>(),
    [view, setView] = useState(0),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const { watch, failed } = useWatch(base);
  const data = useMemo(
    () => (base && watch ? merge(base, watch) : base),
    [base, watch],
  );
  useEffect(() => {
    function onTarget(e: Event) {
      select((e as CustomEvent<string>).detail);
      setView(0);
    }
    window.addEventListener("asteria-target", onTarget);
    return () => window.removeEventListener("asteria-target", onTarget);
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    fail("");
    Promise.all(
      ["kepler", "tess", "detections", "scores"].map((file) =>
        fetch("./research/" + file + ".json", { signal: ctrl.signal }).then(
          (r) => r.json(),
        ),
      ),
    )
      .then(([k, t, peaks, report]) => {
        setData({ rows: [...t, ...k].filter((r) => r.info), peaks, report });
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          fail(tr("Falha ao carregar o lote.", "Could not load the batch."));
      });
    return () => ctrl.abort();
  }, [attempt]);
  const row = data?.rows.find((r) => r.id === id);
  useEffect(() => {
    if (!row) return;
    const c = new AbortController();
    fail("");
    setCurve(undefined);
    fetch(
      import.meta.env.MODE === "pages"
        ? "./series/" + encodeURIComponent(id) + ".json"
        : "/api/series",
      import.meta.env.MODE === "pages"
        ? { signal: c.signal }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
            signal: c.signal,
          },
    )
      .then((r) => r.json())
      .then((v) => {
        if (v.sha256 !== row.sha256 || v.time.length !== row.info.usable)
          throw Error();
        setCurve(v);
      })
      .catch(() => {
        if (!c.signal.aborted)
          fail(
            tr(
              "Curva indisponível ou versão divergente.",
              "Curve unavailable or version mismatch.",
            ),
          );
      });
    return () => c.abort();
  }, [id, row, attempt]);
  const peak = data?.peaks[id]?.peaks[0],
    score = data?.report.items.find((x) => x.id === id);
  const tess = row?.id.startsWith("TIC");
  const period = Number(row?.label.period || row?.label.koi_period);
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify({
            row,
            curve,
            detection: data?.peaks[id],
            score,
            version: data?.report.version,
          }),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = id + "-observado.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <Part of="pesquisa">
        <section id="pesquisa" className="research">
          <small>
            {tr(
              <>
                <i className="spectrum" /> Pesquisa &nbsp; / &nbsp; Kepler +
                TESS
              </>,
              <>
                <i className="spectrum" /> Research &nbsp; / &nbsp; Kepler +
                TESS
              </>,
            )}
          </small>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <h2>{tr("Observatório de sinais", "Signal observatory")}</h2>
          </div>
          {error && (
            <button onClick={() => retry(attempt + 1)}>
              {tr(<>{error} Tentar novamente</>, <>{error} Try again</>)}
            </button>
          )}
          {!data && !error && (
            <p>{tr("Carregando observações…", "Loading observations…")}</p>
          )}
          {data && row && peak && score && (
            <>
              <p>
                {tr(
                  <>
                    {data.rows.length} curvas ·{" "}
                    {fmt(
                      data.rows.reduce((n, item) => n + item.info.usable, 0),
                      0,
                    )}{" "}
                    exposições reais · Busca independente do catálogo
                  </>,
                  <>
                    {data.rows.length} curves ·{" "}
                    {fmt(
                      data.rows.reduce((n, item) => n + item.info.usable, 0),
                      0,
                    )}{" "}
                    real exposures · Search independent of the catalog
                  </>,
                )}
              </p>
              <div className="row pick">
                <select
                  aria-label={tr("Missão e grupo", "Mission and group")}
                  value={row.group}
                  onChange={(e) => {
                    select(
                      data.rows.find((r) => r.group === e.target.value)!.id,
                    );
                    setView(0);
                  }}
                >
                  {Object.entries(groups)
                    .filter(([k]) => data.rows.some((r) => r.group === k))
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v} ({data.rows.filter((r) => r.group === k).length})
                      </option>
                    ))}
                </select>
                <select
                  aria-label={tr("Estrela de pesquisa", "Research star")}
                  value={id}
                  onChange={(e) => {
                    select(e.target.value);
                    setView(0);
                  }}
                >
                  {data.rows
                    .filter((r) => r.group === row.group)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {name(r)} · {ident(r)}
                      </option>
                    ))}
                </select>
              </div>
              <div className="analysis">
                <div className="trace">
                  <div className="row">
                    <h3>{name(row)}</h3>
                    <select
                      aria-label={tr("Vista do sinal", "Signal view")}
                      value={view}
                      onChange={(e) => setView(Number(e.target.value))}
                    >
                      {views.map((v, i) => (
                        <option value={i} key={i}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p>
                    {view ? (
                      <>
                        <Term k="corrected">
                          {tr("Fluxo corrigido (ppm)", "Corrected flux (ppm)")}
                        </Term>{" "}
                        ·{" "}
                        <Term k="phase">
                          {tr(
                            "Horas desde o centro estimado",
                            "Hours from the estimated center",
                          )}
                        </Term>
                      </>
                    ) : (
                      <>
                        {tr(
                          <>
                            <Term k="flux">Fluxo normalizado (ppm)</Term> · Dias
                            desde a primeira exposição válida
                          </>,
                          <>
                            <Term k="flux">Normalized flux (ppm)</Term> · Days
                            since the first valid exposure
                          </>,
                        )}
                      </>
                    )}
                  </p>
                  {curve?.sha256 === row.sha256 ? (
                    <Signal curve={curve} peak={peak} view={view} />
                  ) : (
                    <div className="waiting">
                      {error
                        ? tr("Sem dados", "No data")
                        : tr("Preparando curva…", "Preparing curve…")}
                    </div>
                  )}
                  <p>
                    {tr(
                      <>
                        {ident(row)} · {fmt(row.info.usable, 0)}{" "}
                        <Term k="exposure">exposições</Term> ·{" "}
                        <Term k="cadence">
                          {fmt(row.info.TIMEDEL * 1440, 2)} min
                        </Term>{" "}
                        · <Term k="bjd">{tess ? "BTJD" : "BKJD"}</Term>{" "}
                        {curve?.sha256 === row.sha256
                          ? fmt(curve.time[0], 5)
                          : "…"}{" "}
                        no dia zero
                      </>,
                      <>
                        {ident(row)} · {fmt(row.info.usable, 0)}{" "}
                        <Term k="exposure">exposures</Term> ·{" "}
                        <Term k="cadence">
                          {fmt(row.info.TIMEDEL * 1440, 2)} min
                        </Term>{" "}
                        · <Term k="bjd">{tess ? "BTJD" : "BKJD"}</Term>{" "}
                        {curve?.sha256 === row.sha256
                          ? fmt(curve.time[0], 5)
                          : "…"}{" "}
                        on day zero
                      </>,
                    )}
                  </p>
                </div>
                <div className="score">
                  <small>
                    <Term k="peak">{tr("Pico principal", "Main peak")}</Term> ·
                    v1 · {splits[row.split]}
                  </small>
                  <h3>
                    {tr(
                      <>{fmt(peak.period, 6)} dias</>,
                      <>{fmt(peak.period, 6)} days</>,
                    )}
                  </h3>
                  <p>
                    {peak.events}{" "}
                    <Term k="event">{tr("eventos", "events")}</Term> ·{" "}
                    <Term k="snr">{tr("S/R", "S/N")}</Term> {fmt(peak.snr, 1)}
                  </p>
                  <p>
                    {period
                      ? tr(
                          "Período de referência de ",
                          "Reference period of ",
                        ) +
                        fmt(period, 6) +
                        tr(" dias. ", " days. ")
                      : tess
                        ? tr(
                            "Sem período de referência associado. ",
                            "No matching reference period. ",
                          )
                        : tr(
                            "Controle sem registro no KOI DR25. ",
                            "Control with no record in KOI DR25. ",
                          )}
                    {tess
                      ? tr(
                          "Aplicação exploratória em outra missão.",
                          "Exploratory use on another mission.",
                        )
                      : score.rank
                        ? tr(
                            "Associação com o catálogo no pico ",
                            "Matched to the catalog at peak ",
                          ) +
                          score.rank +
                          "."
                        : row.group !== "control"
                          ? tr(
                              "Sem associação entre os cinco picos.",
                              "No match among the five peaks.",
                            )
                          : ""}
                  </p>
                  <div className="row">
                    <span>
                      <Term k="trees">
                        {tr("Floresta aleatória", "Random forest")}
                      </Term>
                    </span>
                    <strong>{fmt(score.score.RF)}</strong>
                  </div>
                  <div className="row">
                    <span>
                      <Term k="cnn">
                        {tr("Rede convolucional", "Convolutional network")}
                      </Term>
                    </span>
                    <strong>{fmt(score.score.CNN)}</strong>
                  </div>
                  <p>
                    {tr(
                      <>
                        Pontuações do primeiro pico, sem calibração.{" "}
                        {peak.alerts.join(" · ")}
                        {row.group === "false" &&
                          row.label.koi_fpflag_ss === "1" && (
                            <>
                              <br />
                              <Term k="dr25">Catálogo DR25</Term> ·{" "}
                              <Term k="eclipse">
                                Indício de eclipse estelar
                              </Term>
                              .
                            </>
                          )}
                      </>,
                      <>
                        Scores for the first peak, not calibrated.{" "}
                        {peak.alerts.map(say).join(" · ")}{" "}
                        {row.group === "false" &&
                          row.label.koi_fpflag_ss === "1" && (
                            <>
                              <br />
                              <Term k="dr25">DR25 catalog</Term> ·{" "}
                              <Term k="eclipse">Sign of a stellar eclipse</Term>
                              .
                            </>
                          )}
                      </>,
                    )}
                  </p>
                </div>
              </div>
              <div className="row links">
                <a href={row.info.url}>
                  {tr("FITS original · MAST", "Original FITS · MAST")}{" "}
                  <ArrowUpRight />
                </a>
                <button
                  onClick={download}
                  disabled={curve?.sha256 !== row.sha256}
                >
                  <Download /> {tr("Baixar análise", "Download analysis")}
                </button>
              </div>
              <Metrics report={data.report} />
            </>
          )}
        </section>
      </Part>
      {data ? (
        <Discoveries
          watch={watch}
          failed={failed}
          data={data}
          inspect={openResearch}
        />
      ) : (
        <section className="discoveries">
          {error ? (
            <button onClick={() => retry(attempt + 1)}>
              {tr("Recarregar fila", "Reload queue")}
            </button>
          ) : (
            tr("Preparando fila…", "Preparing queue…")
          )}
        </section>
      )}
    </>
  );
});
