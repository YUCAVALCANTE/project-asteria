import { pages } from "./pages";
import { Universe } from "./Universe";
import { Term } from "./Help";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Play,
  Pause,
  ScanSearch,
  Download,
  RotateCcw,
  Table2,
  Telescope,
} from "lucide-react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/inter/latin-900.css";
import { Release } from "./Release";
import { Investigations } from "./Investigations";
import { Anomalies } from "./Anomalies";
import { Pipeline } from "./Pipeline";
import { Deep } from "./Deep";
import { Guide } from "./Guide";
import { Masthead, System } from "./Art";
import { Manifesto, Evidence, targets, type Source } from "./Manifesto";
import "./style.css";
import { Validation } from "./Validation";
import { Research } from "./Research";
import { Catalog } from "./Catalog";

const initial = {
  target: "10874614",
  inject: false,
  radius: 2,
  period: 10,
  inclination: 90,
  noise: 120,
  seed: 42,
};
type Params = typeof initial;
type Mode = "base" | "raw" | "corrected";
type Data = Record<Mode, number[]> & {
  model: number[];
  time: number[];
  error: number[];
  axis: number;
  b: number;
  duration: number;
  source: Source;
};
type Peak = {
  period: number;
  depth: number;
  events: number;
  snr: number;
  alerts: string[];
  duration: number;
};
type Result = { id: string; peaks: Peak[] };
type Truth = {
  status: string;
  rank: number | null;
  observed: number;
  orbit: Params;
};
const fmt = (n: number, d = 2) =>
  n.toLocaleString("pt-BR", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
async function api<T>(route: string, params: object): Promise<T> {
  if (import.meta.env.MODE === "pages") return pages<T>(route, params);
  const r = await fetch("/api/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!r.ok)
    throw Error(
      "Não foi possível processar esta tentativa. Verifique o servidor local.",
    );
  return r.json();
}
function Plot({
  data,
  mode,
  time,
  seek,
}: {
  data: Data;
  mode: Mode;
  time: number;
  seek: (t: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(700);
  const [hover, setHover] = useState<number>();
  const times = data.time,
    values = data[mode],
    end = times[times.length - 1] + data.source.cadence;
  const left = 55,
    w = width - left - 14,
    x = (t: number) => left + (w * t) / end;
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      scale = window.devicePixelRatio;
    c.width = width * scale;
    c.height = 310 * scale;
    g.scale(scale, scale);
    let low = Math.min(-100, ...values),
      high = Math.max(100, ...values);
    const step = Math.pow(10, Math.floor(Math.log10((high - low) / 4)));
    const tick = Math.ceil((high - low) / 4 / step) * step;
    low = Math.floor(low / tick) * tick;
    high = Math.ceil(high / tick) * tick;
    const y = (v: number) => 15 + ((high - v) / (high - low)) * 258;
    g.font = '11px "IBM Plex Mono", monospace';
    g.fillStyle = "#41434a";
    for (let i = low; i <= high; i += tick) {
      g.strokeStyle = i ? "#d4d4cb" : "#8c928f";
      g.beginPath();
      g.moveTo(left, y(i));
      g.lineTo(width - 14, y(i));
      g.stroke();
      g.textAlign = "right";
      g.fillText(String(i), left - 8, y(i) + 4);
    }
    g.textAlign = "center";
    for (let t = 0; t <= end; t += width < 520 ? 20 : 10)
      g.fillText(String(t), x(t), 295);
    g.fillStyle = "#004bbac4";
    times.forEach((t, i) =>
      g.fillRect(x(t) - 0.85, y(values[i]) - 0.85, 1.7, 1.7),
    );
    if (data.source.injected && mode !== "base") {
      g.strokeStyle = "#eb3616";
      g.lineWidth = 1.6;
      g.beginPath();
      times.forEach((t, i) => {
        if (!i || t - times[i - 1] > 1.5 * data.source.cadence)
          g.moveTo(x(t), y(data.model[i]));
        else g.lineTo(x(t), y(data.model[i]));
      });
      g.stroke();
    }
  }, [width, data, mode]);
  const next = times.findIndex((t) => t > time);
  const cursor = Math.min(
    times.length - 1,
    hover ?? (next < 0 ? times.length - 1 : Math.max(0, next - 1)),
  );
  function inspect(e: React.PointerEvent) {
    const t =
      ((e.clientX - e.currentTarget.getBoundingClientRect().left - left) *
        end) /
      w;
    const idx = times.reduce(
      (k, v, i) => (Math.abs(t - v) < Math.abs(t - times[k]) ? i : k),
      0,
    );
    setHover(
      Math.abs(t - times[idx]) < Math.max(0.05, end / w) ? idx : undefined,
    );
    if (e.buttons === 1) seek(Math.max(0, Math.min(end, t)));
  }
  return (
    <div className="plot">
      <canvas
        ref={ref}
        aria-label="Fluxo em partes por milhão por dia"
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={times.length}
        aria-valuenow={cursor + 1}
        aria-valuetext={`Dia ${fmt(times[cursor], 4)}, ${fmt(values[cursor], 1)} partes por milhão. Medição ${cursor + 1} de ${times.length}.`}
        onFocus={() => {
          seek(times[cursor]);
          setHover(cursor);
        }}
        onBlur={() => setHover(undefined)}
        onKeyDown={(e) => {
          const dest: Record<string, number> = {
            Home: 0,
            End: times.length - 1,
            ArrowRight: cursor + 1,
            ArrowUp: cursor + 1,
            ArrowLeft: cursor - 1,
            ArrowDown: cursor - 1,
            PageUp: cursor + 10,
            PageDown: cursor - 10,
          };
          if (!Object.hasOwn(dest, e.key)) return;
          e.preventDefault();
          const i = Math.max(0, Math.min(times.length - 1, dest[e.key]));
          seek(times[i]);
          setHover(i);
        }}
        onPointerMove={inspect}
        onPointerDown={inspect}
        onPointerLeave={() => setHover(undefined)}
      />
      <i className="cursor" style={{ left: x(time) }} />
      {hover !== undefined && hover < times.length && (
        <output
          style={{
            left: Math.max(0, Math.min(width - 162, x(times[hover]) - 70)),
          }}
        >
          Dia {fmt(times[hover])} · {fmt(values[hover], 0)} ppm
        </output>
      )}
    </div>
  );
}

function App() {
  // Keep a direct link aligned while panels above it finish loading.
  useEffect(() => {
    const hash = location.hash,
      id = hash.slice(1).split("/")[0];
    if (
      ![
        "literatura",
        "casos",
        "anomalias",
        "rotina",
        "redes",
        "prova",
        "ampla",
        "ampliacao",
        "cobertura",
        "versao",
        "gaia",
        "ia",
        "expansao",
        "revisao",
        "multissetorial",
        "monitoramento",
        "investigacao",
        "descobertas",
        "universo",
        "validacao",
      ].includes(id)
    )
      return;
    const ctrl = new AbortController();
    const observer = new ResizeObserver(() => {
      if (location.hash === hash)
        document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    });
    observer.observe(document.body);
    const timer = window.setTimeout(stop, 15000);
    function stop() {
      observer.disconnect();
      ctrl.abort();
      clearTimeout(timer);
    }
    for (const type of [
      "wheel",
      "pointerdown",
      "touchstart",
      "keydown",
      "hashchange",
    ])
      window.addEventListener(type, stop, {
        signal: ctrl.signal,
        passive: true,
      });
    return stop;
  }, []);
  const [p, setP] = useState(initial),
    [data, setData] = useState<Data>();
  const [mode, setMode] = useState<Mode>("base"),
    [time, setTime] = useState(0);
  const [playing, play] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<Result>(),
    [truth, setTruth] = useState<Truth>();
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const end = data ? data.time[data.time.length - 1] + data.source.cadence : 90;
  useEffect(() => {
    let active = true;
    if (data?.source.target !== p.target || data?.source.injected !== p.inject)
      setData(undefined);
    setLoading(true);

    setResult(undefined);
    setTruth(undefined);
    setError("");
    setPage(0);
    const id = setTimeout(
      () =>
        api<Data>("preview", p)
          .then((d) => {
            if (active) {
              setData(d);
              setLoading(false);
            }
          })
          .catch((e) => {
            if (active) {
              setData(undefined);
              setError(e.message);
            }
          }),
      140,
    );
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [p]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTime((t) => (t + 0.025) % end), 40);
    return () => clearInterval(timer);
  }, [playing, end]);
  const seek = (t: number) => {
    play(false);
    setTime(t);
  };
  async function search() {
    setBusy(true);
    setError("");
    try {
      if (result) setTruth(await api<Truth>("truth", { id: result.id }));
      else setResult(await api<Result>("search", p));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function save() {
    const href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              params: p.inject ? p : { target: p.target, inject: false },
              curve: data,
              view: mode,
              result,
              truth,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download =
      "asteria-" + p.target + (p.inject ? "-injetado" : "-observado") + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function slider(
    key: "radius" | "period" | "inclination" | "noise",
    label: string,
    unit: string,
    min: number,
    max: number,
    step: number,
  ) {
    return (
      <div className="slider">
        <span className="row">
          <Term k={key}>{label}</Term>
          <strong>
            {fmt(p[key], step < 1 ? 1 : 0)} {unit}
          </strong>
        </span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={p[key]}
          onChange={(e) => setP({ ...p, [key]: +e.target.value })}
        />
      </div>
    );
  }
  const peak = result?.peaks[(truth?.rank ?? 1) - 1];
  const ref = data?.source.product.catalog.Q1_Q17_DR25_KOI.find((k) =>
    k.kepoi_name.endsWith(".01"),
  );
  const period = Number(ref?.koi_period);
  const catalogView =
    ref && data
      ? {
          period,
          radius: Number(ref.koi_prad),
          epoch: Number(ref.koi_time0bk) - data.source.origin_bkjd,
          name: targets[p.target] + " b",
          axis: (Number(ref.koi_sma) * 215.032) / Number(ref.koi_srad),
          b: Number(ref.koi_impact),
          duration: Number(ref.koi_duration) / 24,
        }
      : null;
  const choose = useCallback((target: string) => {
    reset(target);
    document.getElementById("observacoes")?.scrollIntoView();
  }, []);
  const reset = (target: string, inject = false) => {
    setP({ ...initial, target, inject });
    setMode(inject ? "corrected" : "base");
    seek(inject ? 2 : 0);
  };

  return (
    <>
      <a
        href="#guia"
        className="jumpGuide"
        onClick={() =>
          document.querySelector<HTMLElement>("#guia summary")?.focus()
        }
      >
        Pular para o guia
      </a>
      <Masthead />
      <main className="wrap">
        <Manifesto />
        <Guide />
        <div id="observacoes" className="row title">
          <div>
            <small>
              <i className="spectrum" /> MISSÃO KEPLER &nbsp; / &nbsp; TRIMESTRE
              02
            </small>
            <h2>
              {p.inject
                ? "Simulação em " + targets[p.target]
                : "Observações de " + targets[p.target]}
            </h2>
          </div>
          <select
            disabled={busy}
            aria-label="Alvo"
            value={p.target}
            onChange={(e) => {
              reset(e.target.value);
            }}
          >
            {Object.entries(targets).map(([id, name]) => (
              <option key={id} value={id}>
                {name} · KIC {id}
              </option>
            ))}
          </select>
        </div>
        {p.inject && (
          <p className="warning">
            {import.meta.env.MODE === "pages" &&
              loading &&
              "Carregando o simulador científico no navegador. A primeira abertura pode levar alguns minutos. "}
            Simulação ativa · Um planeta virtual foi adicionado às observações
            reais. Sinais da estrela podem interferir na recuperação.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="layout">
          <section className="chart">
            <div className="row">
              <h2>
                <Term k="curve">Curva de luz</Term>
              </h2>
              <select
                aria-label="Camada"
                value={mode}
                onChange={(e) => setMode(e.target.value as Mode)}
              >
                <option value="base">Original</option>
                {p.inject && <option value="raw">Com injeção</option>}
                <option value="corrected">
                  {p.inject ? "Injeção corrigida" : "Fluxo corrigido"}
                </option>
              </select>
            </div>
            <div className="legend">
              <span>●</span> <Term k="ppm">Fluxo (ppm)</Term>{" "}
              {p.inject && mode !== "base" && (
                <>
                  <em>━</em> Injetado
                </>
              )}
              <aside>
                <Term k="time">Tempo (dias)</Term>
              </aside>
            </div>
            {data ? (
              <Plot {...{ data, time, mode, seek }} />
            ) : (
              <div className="waiting">
                {error ? "Curva indisponível" : "Preparando curva…"}
              </div>
            )}
            <div className="row player">
              <button
                aria-label={playing ? "Pausar" : "Reproduzir"}
                onClick={() => play(!playing)}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <input
                aria-label="Tempo em dias"
                type="range"
                min="0"
                max={end}
                step=".001"
                value={time}
                onChange={(e) => seek(+e.target.value)}
              />
              <strong>Dia {fmt(time)}</strong>
            </div>
          </section>
          {data ? (
            <System
              time={time}
              data={!p.inject && catalogView ? catalogView : data}
              p={!p.inject && catalogView ? catalogView : p}
            />
          ) : (
            <section className="waiting">Calculando órbita…</section>
          )}
        </div>
        {!p.inject ? (
          <section className="observed row">
            <div>
              <h2>
                <Term k="bls">Busca de trânsitos</Term>
              </h2>
              <p>
                <Term k="flux">Fluxo observado</Term> · Sem injeção · Períodos
                de 1 a 30 dias
              </p>
            </div>
            <div className="row">
              <button disabled={busy} onClick={() => reset(p.target, true)}>
                Simular um planeta
              </button>
              <button
                className="primary"
                disabled={busy || loading || !data}
                onClick={result ? save : search}
              >
                {result ? <Download /> : <ScanSearch />}
                {busy
                  ? "Analisando…"
                  : result
                    ? "Exportar JSON"
                    : "Analisar sinal"}
              </button>
            </div>
          </section>
        ) : (
          <section className="controls">
            <div className="row">
              <h2>Criar um planeta</h2>
              <button
                className="light"
                disabled={busy}
                onClick={() => {
                  setP({ ...initial, target: p.target, inject: true });
                  seek(2);
                }}
              >
                <RotateCcw /> Restaurar
              </button>
            </div>
            <fieldset disabled={busy}>
              {slider("radius", "Raio", "R⊕", 0.5, 8, 0.1)}
              {slider("period", "Período", "d", 1, 30, 0.1)}
              {slider("inclination", "Inclinação", "°", 75, 90, 0.1)}
              <button onClick={() => reset(p.target)}>
                Voltar aos dados reais
              </button>
              <button
                className="primary"
                disabled={!data || loading}
                onClick={truth ? save : search}
              >
                {truth ? <Download /> : <ScanSearch />}
                {busy
                  ? "Processando…"
                  : truth
                    ? "Exportar JSON"
                    : result
                      ? "Revelar resposta"
                      : "Iniciar busca cega"}
              </button>
            </fieldset>
          </section>
        )}
        <div aria-live="polite">
          {result && (
            <section className="report">
              <h2>
                <Telescope />
                {truth?.status ?? "Sinal em análise"}
              </h2>
              {peak && (
                <p>
                  <Term k="period">Período estimado</Term>{" "}
                  <strong>{fmt(peak.period, 5)} d</strong> · {peak.events}{" "}
                  <Term k="event">eventos</Term> · <Term k="snr">S/R</Term>{" "}
                  {fmt(peak.snr)} ·{" "}
                  {peak.alerts.join(" · ") || "Sem alertas de binária"}
                </p>
              )}
              {!p.inject && ref && peak && (
                <p>
                  {ref.kepoi_name} · <Term k="period">Período catalogado</Term>{" "}
                  de {fmt(period, 6)} d.{" "}
                  {period < 1
                    ? "Esse período fica abaixo da faixa pesquisada. O pico detectado pode ser um harmônico."
                    : "Diferença de " +
                      fmt(Math.abs(peak.period - period), 6) +
                      " d."}{" "}
                  O resultado automático exige revisão.
                </p>
              )}
              {truth && (
                <p>
                  Injetado com período de {fmt(truth.orbit.period)} d ·{" "}
                  {truth.observed} passagens amostradas.{" "}
                  {truth.rank && peak
                    ? "Diferença de " +
                      fmt(Math.abs(peak.period - truth.orbit.period), 5) +
                      " d. "
                    : ""}
                  {truth.status === "Sinal perdido"
                    ? "Experimente aumentar o raio."
                    : truth.status === "Cobertura insuficiente"
                      ? "Reduza o período para observar mais passagens."
                      : ""}
                </p>
              )}
              <details>
                <summary>Ver picos do BLS</summary>
                {result.peaks.map((v, i) => (
                  <p key={i}>
                    {i + 1} · {fmt(v.period, 5)} d · {fmt(v.depth * 1e6, 0)} ppm
                    · {v.events} <Term k="event">eventos</Term> ·{" "}
                    <Term k="snr">S/R</Term> {fmt(v.snr)}
                  </p>
                ))}
              </details>
            </section>
          )}
        </div>
        {data && <Evidence source={data.source} />}
        {data && (
          <details className="table">
            <summary>
              <Table2 /> {data.time.length} exposições utilizáveis
            </summary>
            <table>
              <thead>
                <tr>
                  <th>
                    <Term k="time">Dia</Term>
                  </th>
                  <th>
                    <Term k="ppm">Fluxo (ppm)</Term>
                  </th>
                  <th>
                    <Term k="uncertainty">Erro (ppm)</Term>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.time.slice(page, page + 15).map((v, i) => (
                  <tr key={v}>
                    <td>{fmt(v, 5)}</td>
                    <td>{fmt(data[mode][page + i])}</td>
                    <td>{fmt(data.error[page + i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button disabled={!page} onClick={() => setPage(page - 15)}>
              Anterior
            </button>{" "}
            <button
              disabled={page + 15 >= data.time.length}
              onClick={() => setPage(page + 15)}
            >
              Próxima
            </button>
          </details>
        )}
        <Research />
        <Validation />
        <Deep />
        <Pipeline />
        <Anomalies />
        <Investigations />
        <Universe />
        <Catalog choose={choose} busy={busy} />
        <Release />
        <footer>
          <a href="https://yucavalcante.com/#project-asteria">Open source</a> ·{" "}
          <a href="https://github.com/YUCAVALCANTE/project-asteria">GitHub</a> ·
          Kepler · MAST · NASA Exoplanet Archive · BLS v1 · Uma detecção
          automática não confirma um planeta.
        </footer>
      </main>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
if (new URLSearchParams(location.search).has("codigo")) {
  import("./Book").then(({ default: Book }) => root.render(<Book />));
} else root.render(<App />);
