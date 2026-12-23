import { locale, say, t } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  ScanSearch,
  Download,
  RotateCcw,
  Table2,
  Telescope,
} from "lucide-react";
import { pages } from "./pages";
import { Term } from "./Help";
import { System } from "./Art";
import { Evidence, targets, type Source } from "./Manifesto";
import { useView } from "./routes";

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
  n.toLocaleString(locale, {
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
      t(
        "Não foi possível processar esta tentativa. Verifique o servidor local.",
        "Could not process this attempt. Check the local server.",
      ),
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
        aria-label={t(
          "Fluxo em partes por milhão por dia",
          "Flux in parts per million by day",
        )}
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={times.length}
        aria-valuenow={cursor + 1}
        aria-valuetext={t(
          `Dia ${fmt(times[cursor], 4)}, ${fmt(values[cursor], 1)} partes por milhão. Medição ${cursor + 1} de ${times.length}.`,
          `Day ${fmt(times[cursor], 4)}, ${fmt(values[cursor], 1)} parts per million. Measurement ${cursor + 1} of ${times.length}.`,
        )}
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
          {t(
            <>
              Dia {fmt(times[hover])} · {fmt(values[hover], 0)} ppm
            </>,
            <>
              Day {fmt(times[hover])} · {fmt(values[hover], 0)} ppm
            </>,
          )}
        </output>
      )}
    </div>
  );
}

export type Request = { target: string };
export function Lab({
  request,
  busy,
  setBusy,
}: {
  request?: Request;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const [p, setP] = useState(initial),
    [data, setData] = useState<Data>();
  const [mode, setMode] = useState<Mode>("base"),
    [time, setTime] = useState(0);
  const [playing, play] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [error, setError] = useState(""),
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
  const visible = useView().sections.includes("observacoes");
  useEffect(() => {
    if (!playing || !visible) return;
    const timer = setInterval(() => setTime((t) => (t + 0.025) % end), 40);
    return () => clearInterval(timer);
  }, [playing, end, visible]);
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
  useEffect(() => {
    if (request) reset(request.target);
  }, [request]);
  const reset = (target: string, inject = false) => {
    setP({ ...initial, target, inject });
    setMode(inject ? "corrected" : "base");
    seek(inject ? 2 : 0);
  };

  return (
    <>
      <div id="observacoes" className="row title">
        <div>
          <small>
            {t(
              <>
                <i className="spectrum" /> MISSÃO KEPLER &nbsp; / &nbsp;
                TRIMESTRE 02
              </>,
              <>
                <i className="spectrum" /> KEPLER MISSION &nbsp; / &nbsp;
                QUARTER 02
              </>,
            )}
          </small>
          <h2>
            {p.inject
              ? t("Simulação em ", "Simulation on ") + targets[p.target]
              : t("Observações de ", "Observations of ") + targets[p.target]}
          </h2>
        </div>
        <select
          disabled={busy}
          aria-label={t("Alvo", "Target")}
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
          {t(
            <>
              {import.meta.env.MODE === "pages" &&
                loading &&
                "Carregando o simulador científico no navegador. A primeira abertura pode levar alguns minutos. "}
              Simulação ativa · Um planeta virtual foi adicionado às observações
              reais. Sinais da estrela podem interferir na recuperação.
            </>,
            <>
              {import.meta.env.MODE === "pages" &&
                loading &&
                "Loading the scientific simulator in your browser. The first time can take a few minutes. "}{" "}
              Simulation on · A virtual planet was added to the real
              observations. Signals from the star can interfere with the
              recovery.
            </>,
          )}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="layout">
        <section className="chart">
          <div className="row">
            <h2>
              <Term k="curve">{t("Curva de luz", "Light curve")}</Term>
            </h2>
            <select
              aria-label={t("Camada", "Layer")}
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              <option value="base">{t("Original", "Original")}</option>
              {p.inject && (
                <option value="raw">
                  {t("Com injeção", "With injection")}
                </option>
              )}
              <option value="corrected">
                {p.inject
                  ? t("Injeção corrigida", "Corrected injection")
                  : t("Fluxo corrigido", "Corrected flux")}
              </option>
            </select>
          </div>
          <div className="legend">
            <span>●</span> <Term k="ppm">{t("Fluxo (ppm)", "Flux (ppm)")}</Term>{" "}
            {p.inject && mode !== "base" && (
              <>
                {t(
                  <>
                    <em>━</em> Injetado
                  </>,
                  <>
                    <em>━</em> Injected
                  </>,
                )}
              </>
            )}
            <aside>
              <Term k="time">{t("Tempo (dias)", "Time (days)")}</Term>
            </aside>
          </div>
          {data ? (
            <Plot {...{ data, time, mode, seek }} />
          ) : (
            <div className="waiting">
              {error
                ? t("Curva indisponível", "Curve unavailable")
                : t("Preparando curva…", "Preparing curve…")}
            </div>
          )}
          <div className="row player">
            <button
              aria-label={
                playing ? t("Pausar", "Pause") : t("Reproduzir", "Play")
              }
              onClick={() => play(!playing)}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <input
              aria-label={t("Tempo em dias", "Time in days")}
              type="range"
              min="0"
              max={end}
              step=".001"
              value={time}
              onChange={(e) => seek(+e.target.value)}
            />
            <strong>{t(<>Dia {fmt(time)}</>, <>Day {fmt(time)}</>)}</strong>
          </div>
        </section>
        {data ? (
          <System
            time={time}
            data={!p.inject && catalogView ? catalogView : data}
            p={!p.inject && catalogView ? catalogView : p}
          />
        ) : (
          <section className="waiting">
            {t("Calculando órbita…", "Calculating orbit…")}
          </section>
        )}
      </div>
      {!p.inject ? (
        <section className="observed row">
          <div>
            <h2>
              <Term k="bls">{t("Busca de trânsitos", "Transit search")}</Term>
            </h2>
            <p>
              {t(
                <>
                  <Term k="flux">Fluxo observado</Term> · Sem injeção · Períodos
                  de 1 a 30 dias
                </>,
                <>
                  <Term k="flux">Observed flux</Term> · No injection · Periods
                  from 1 to 30 days
                </>,
              )}
            </p>
          </div>
          <div className="row">
            <button disabled={busy} onClick={() => reset(p.target, true)}>
              {t("Simular um planeta", "Simulate a planet")}
            </button>
            <button
              className="primary"
              disabled={busy || loading || !data}
              onClick={result ? save : search}
            >
              {result ? <Download /> : <ScanSearch />}
              {busy
                ? t("Analisando…", "Analyzing…")
                : result
                  ? t("Exportar JSON", "Export JSON")
                  : t("Analisar sinal", "Analyze signal")}
            </button>
          </div>
        </section>
      ) : (
        <section className="controls">
          <div className="row">
            <h2>{t("Criar um planeta", "Create a planet")}</h2>
            <button
              className="light"
              disabled={busy}
              onClick={() => {
                setP({ ...initial, target: p.target, inject: true });
                seek(2);
              }}
            >
              <RotateCcw /> {t("Restaurar", "Reset")}
            </button>
          </div>
          <fieldset disabled={busy}>
            {slider("radius", t("Raio", "Radius"), "R⊕", 0.5, 8, 0.1)}
            {slider("period", t("Período", "Period"), "d", 1, 30, 0.1)}
            {slider(
              "inclination",
              t("Inclinação", "Inclination"),
              "°",
              75,
              90,
              0.1,
            )}
            <button onClick={() => reset(p.target)}>
              {t("Voltar aos dados reais", "Back to the real data")}
            </button>
            <button
              className="primary"
              disabled={!data || loading}
              onClick={truth ? save : search}
            >
              {truth ? <Download /> : <ScanSearch />}
              {busy
                ? t("Processando…", "Processing…")
                : truth
                  ? t("Exportar JSON", "Export JSON")
                  : result
                    ? t("Revelar resposta", "Reveal answer")
                    : t("Iniciar busca cega", "Start blind search")}
            </button>
          </fieldset>
        </section>
      )}
      <div aria-live="polite">
        {result && (
          <section className="report">
            <h2>
              <Telescope />
              {truth
                ? say(truth.status)
                : t("Sinal em análise", "Signal under analysis")}
            </h2>
            {peak && (
              <p>
                <Term k="period">
                  {t("Período estimado", "Estimated period")}
                </Term>{" "}
                <strong>{fmt(peak.period, 5)} d</strong> · {peak.events}{" "}
                <Term k="event">{t("eventos", "events")}</Term> ·{" "}
                <Term k="snr">{t("S/R", "S/N")}</Term> {fmt(peak.snr)} ·{" "}
                {peak.alerts.map(say).join(" · ") ||
                  t("Sem alertas de binária", "No binary-star alerts")}
              </p>
            )}
            {!p.inject && ref && peak && (
              <p>
                {t(
                  <>
                    {ref.kepoi_name} ·{" "}
                    <Term k="period">Período catalogado</Term> de{" "}
                    {fmt(period, 6)} d.{" "}
                    {period < 1
                      ? "Esse período fica abaixo da faixa pesquisada. O pico detectado pode ser um harmônico."
                      : "Diferença de " +
                        fmt(Math.abs(peak.period - period), 6) +
                        " d."}{" "}
                    O resultado automático exige revisão.
                  </>,
                  <>
                    {ref.kepoi_name} · <Term k="period">Cataloged period</Term>{" "}
                    of {fmt(period, 6)} d.{" "}
                    {period < 1
                      ? "This period is below the range we searched. The detected peak may be a harmonic."
                      : "Difference of " +
                        fmt(Math.abs(peak.period - period), 6) +
                        " d."}{" "}
                    The automatic result needs review.
                  </>,
                )}
              </p>
            )}
            {truth && (
              <p>
                {t(
                  <>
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
                  </>,
                  <>
                    Injected with a period of {fmt(truth.orbit.period)} d ·{" "}
                    {truth.observed} sampled passages.{" "}
                    {truth.rank && peak
                      ? "Difference of " +
                        fmt(Math.abs(peak.period - truth.orbit.period), 5) +
                        " d. "
                      : ""}
                    {truth.status === "Sinal perdido"
                      ? "Try a larger radius."
                      : truth.status === "Cobertura insuficiente"
                        ? "Reduce the period to observe more passages."
                        : ""}
                  </>,
                )}
              </p>
            )}
            <details>
              <summary>{t("Ver picos do BLS", "See BLS peaks")}</summary>
              {result.peaks.map((v, i) => (
                <p key={i}>
                  {t(
                    <>
                      {i + 1} · {fmt(v.period, 5)} d · {fmt(v.depth * 1e6, 0)}{" "}
                      ppm · {v.events} <Term k="event">eventos</Term> ·{" "}
                      <Term k="snr">{t("S/R", "S/N")}</Term> {fmt(v.snr)}
                    </>,
                    <>
                      {i + 1} · {fmt(v.period, 5)} d · {fmt(v.depth * 1e6, 0)}{" "}
                      ppm · {v.events} <Term k="event">events</Term> ·{" "}
                      <Term k="snr">S/N</Term> {fmt(v.snr)}
                    </>,
                  )}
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
            <Table2 />{" "}
            {t(
              <>{data.time.length} exposições utilizáveis</>,
              <>{data.time.length} usable exposures</>,
            )}
          </summary>
          <table>
            <thead>
              <tr>
                <th>
                  <Term k="time">{t("Dia", "Day")}</Term>
                </th>
                <th>
                  <Term k="ppm">{t("Fluxo (ppm)", "Flux (ppm)")}</Term>
                </th>
                <th>
                  <Term k="uncertainty">{t("Erro (ppm)", "Error (ppm)")}</Term>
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
            {t("Anterior", "Previous")}
          </button>{" "}
          <button
            disabled={page + 15 >= data.time.length}
            onClick={() => setPage(page + 15)}
          >
            {t("Próxima", "Next")}
          </button>
        </details>
      )}
    </>
  );
}
