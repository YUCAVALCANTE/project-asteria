import { merge, useWatch } from "./Monitor";
import { Discoveries } from "./Discoveries";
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
  tess: "TESS · Setor 1",
  watch: "TESS · Monitoramento",
  planet: "Kepler · Confirmados",
  false: "Kepler · Falsos positivos",
  control: "Kepler · Controles",
};
const splits: Record<string, string> = {
  train: "Treino",
  validation: "Validação",
  test: "Teste",
  external: "Externo",
};
const fmt = (n: number, d = 3) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const name = (r: Row) =>
  r.label.name ||
  r.label.kepler_name ||
  r.label.kepoi_name ||
  (r.group === "watch" ? "Alvo monitorado" : "Controle");
const ident = (r: Row) =>
  r.id.startsWith("TIC") ? r.id.replace("TIC", "TIC ") : "KIC " + r.id;
const views = ["Série temporal", "Órbita completa", "Trânsito ampliado"];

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
        g.fillText("Sem cobertura nesta janela", 10, 30);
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
      aria-label={views[view] + " em partes por milhão"}
      ref={ref}
    />
  );
}
function Metrics({ report: r }: { report: Report }) {
  return (
    <details className="metrics">
      <summary>Como os modelos se saíram no teste? · Versão 1</summary>
      <p>
        Treino em {r.train_ids.length} <Term k="event">eventos</Term> e
        validação em {r.validation.n}. O teste mede a classificação de{" "}
        {r.test.n} <Term k="event">eventos</Term> associados ao catálogo por
        período e época entre os cinco picos. Os <Term k="event">eventos</Term>{" "}
        perdidos antes desta etapa ficam fora dessas métricas.
      </p>
      <table>
        <thead>
          <tr>
            <th>
              <Term k="model">Modelo</Term>
            </th>
            <th>
              <Term k="recovery">Acertos em planetas</Term>
            </th>
            <th>
              <Term k="alarm">Falsos alarmes</Term>
            </th>
            <th>
              <Term k="precision">Precisão</Term>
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
        A rede convolucional (CNN) aceitou {r.test.CNN.fp} dos{" "}
        {r.test.CNN.fp + r.test.CNN.tn} falsos positivos. A floresta aleatória
        (RF) aceitou {r.test.RF.fp}. Os escores são experimentais e não
        representam probabilidades. A avaliação usa apenas Kepler. Os controles
        sem registro KOI e as curvas TESS ficam fora do treino supervisionado e
        das métricas.
      </p>
      <p>
        No lote completo, o BLS associou 67 dos 102 planetas à época e ao
        período de referência. Em 8 dos 30 controles, o pico principal teve ao
        menos três <Term k="event">eventos</Term> e sinal/ruído ≥ 7. Ainda não
        sabemos a origem desses sinais.
      </p>
      <a href="./research/scores.json" download>
        Baixar relatório completo
      </a>
    </details>
  );
}

export function openResearch(id: string) {
  window.dispatchEvent(new CustomEvent("asteria-target", { detail: id }));
  document.getElementById("pesquisa")?.scrollIntoView();
}

export const Research = memo(function Research() {
  const [base, setData] = useState<SetData>(),
    [id, select] = useState("TIC289793076"),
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
        if (!ctrl.signal.aborted) fail("Falha ao carregar o lote.");
      });
    return () => ctrl.abort();
  }, [attempt]);
  useEffect(() => {
    if (base && location.hash === "#universo")
      document.getElementById("universo")?.scrollIntoView();
    if (base && location.hash === "#validacao")
      document.getElementById("validacao")?.scrollIntoView();
  }, [base]);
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
        if (!c.signal.aborted) fail("Curva indisponível ou versão divergente.");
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
      <section id="pesquisa" className="research">
        <small>
          <i className="spectrum" /> Pesquisa &nbsp; / &nbsp; Kepler + TESS
        </small>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <h2>Observatório de sinais</h2>
          <a className="studyjump" href="#descobertas">
            Fila de sinais ↓
          </a>
          <a className="studyjump" href="#literatura">
            Literatura ↓
          </a>
          <a className="studyjump" href="#casos">
            Investigações ↓
          </a>
          <a className="studyjump" href="#anomalias">
            Anomalias ↓
          </a>
          <a className="studyjump" href="#redes">
            Comparar redes ↓
          </a>
          <a className="studyjump" href="#validacao">
            Ver validação da IA · v2.0 ↓
          </a>
        </div>
        {error && (
          <button onClick={() => retry(attempt + 1)}>
            {error} Tentar novamente
          </button>
        )}
        {!data && !error && <p>Carregando observações…</p>}
        {data && row && peak && score && (
          <>
            <p>
              {data.rows.length} curvas ·{" "}
              {fmt(
                data.rows.reduce((n, item) => n + item.info.usable, 0),
                0,
              )}{" "}
              exposições reais · Busca independente do catálogo
            </p>
            <div className="row pick">
              <select
                aria-label="Missão e grupo"
                value={row.group}
                onChange={(e) => {
                  select(data.rows.find((r) => r.group === e.target.value)!.id);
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
                aria-label="Estrela de pesquisa"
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
                    aria-label="Vista do sinal"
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
                      <Term k="corrected">Fluxo corrigido (ppm)</Term> ·{" "}
                      <Term k="phase">Horas desde o centro estimado</Term>
                    </>
                  ) : (
                    <>
                      <Term k="flux">Fluxo normalizado (ppm)</Term> · Dias desde
                      a primeira exposição válida
                    </>
                  )}
                </p>
                {curve?.sha256 === row.sha256 ? (
                  <Signal curve={curve} peak={peak} view={view} />
                ) : (
                  <div className="waiting">
                    {error ? "Sem dados" : "Preparando curva…"}
                  </div>
                )}
                <p>
                  {ident(row)} · {fmt(row.info.usable, 0)}{" "}
                  <Term k="exposure">exposições</Term> ·{" "}
                  <Term k="cadence">{fmt(row.info.TIMEDEL * 1440, 2)} min</Term>{" "}
                  · <Term k="bjd">{tess ? "BTJD" : "BKJD"}</Term>{" "}
                  {curve?.sha256 === row.sha256 ? fmt(curve.time[0], 5) : "…"}{" "}
                  no dia zero
                </p>
              </div>
              <div className="score">
                <small>
                  <Term k="peak">Pico principal</Term> · v1 ·{" "}
                  {splits[row.split]}
                </small>
                <h3>{fmt(peak.period, 6)} dias</h3>
                <p>
                  {peak.events} <Term k="event">eventos</Term> ·{" "}
                  <Term k="snr">S/R</Term> {fmt(peak.snr, 1)}
                </p>
                <p>
                  {period
                    ? "Período de referência de " + fmt(period, 6) + " dias. "
                    : tess
                      ? "Sem período de referência associado. "
                      : "Controle sem registro no KOI DR25. "}
                  {tess
                    ? "Aplicação exploratória em outra missão."
                    : score.rank
                      ? "Associação com o catálogo no pico " + score.rank + "."
                      : row.group !== "control"
                        ? "Sem associação entre os cinco picos."
                        : ""}
                </p>
                <div className="row">
                  <span>
                    <Term k="trees">Floresta aleatória</Term>
                  </span>
                  <strong>{fmt(score.score.RF)}</strong>
                </div>
                <div className="row">
                  <span>
                    <Term k="cnn">Rede convolucional</Term>
                  </span>
                  <strong>{fmt(score.score.CNN)}</strong>
                </div>
                <p>
                  Pontuações do primeiro pico, sem calibração.{" "}
                  {peak.alerts.join(" · ")}
                  {row.group === "false" && row.label.koi_fpflag_ss === "1" && (
                    <>
                      <br />
                      <Term k="dr25">Catálogo DR25</Term> ·{" "}
                      <Term k="eclipse">Indício de eclipse estelar</Term>.
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="row links">
              <a href={row.info.url}>
                FITS original · MAST <ArrowUpRight />
              </a>
              <button
                onClick={download}
                disabled={curve?.sha256 !== row.sha256}
              >
                <Download /> Baixar análise
              </button>
            </div>
            <Metrics report={data.report} />
          </>
        )}
      </section>
      <section id="descobertas" className="discoveries">
        {data ? (
          <Discoveries
            watch={watch}
            failed={failed}
            data={data}
            inspect={openResearch}
          />
        ) : error ? (
          <button onClick={() => retry(attempt + 1)}>Recarregar fila</button>
        ) : (
          "Preparando fila…"
        )}
      </section>
    </>
  );
});
