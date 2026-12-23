import { locale, t } from "./i18n";
import { useState, useEffect } from "react";
import { Term } from "./Help";
import "./anomalies.css";
const src = "./research/watch/anomaly.json";
type Trace = {
  time: number[];
  flux: number[];
  prediction: number[];
  peak: number;
  streak: number;
  score: number;
  clipped: number;
  index: number;
};
type Item = {
  id: string;
  tic: number;
  archive: boolean;
  sector: number;
  count: number;
  noise: number;
  url: string;
  events: Trace[];
};
type Report = {
  at: string;
  items: Item[];
  skipped: { id: string; reason: string }[];
  limit: number;
};
const fmt = (v: number, d = 2) =>
  v.toLocaleString(locale, { maximumFractionDigits: d });
const pattern = (e: Trace) =>
  e.streak >= 3 ? "sequence" : e.streak === 1 ? "single" : "other";

export function Plot({
  e,
  cap,
  gradient = "dawn17",
}: {
  e: Trace;
  cap: number;
  gradient?: string;
}) {
  const [point, move] = useState(e.peak),
    [limited, show] = useState(false);
  const input = e.flux.map((v) => Math.max(-cap, Math.min(cap, v)));
  const observed = limited ? input : e.flux;
  const all = [...observed, ...e.prediction, 0],
    low = Math.min(...all),
    high = Math.max(...all);
  const x = (i: number) =>
    (100 * (e.time[i] - e.time[0])) / (e.time.at(-1)! - e.time[0]);
  const y = (v: number) => 92 - (84 * (v - low)) / (high - low || 1);
  const points = (a: number[]) => a.map((v, i) => x(i) + "," + y(v)).join(" ");
  return (
    <div className="aTrace">
      <div className="akey">
        <span>
          {limited
            ? t("Entrada da rede", "Network input")
            : t("Brilho observado", "Observed brightness")}
        </span>
        <span>{t("Reconstrução", "Reconstruction")}</span>
      </div>
      <div
        className="agraph"
        role="slider"
        aria-label={
          gradient === "dawn17"
            ? t("Medição da curva TESS", "Measurement on the TESS curve")
            : t("Medição da investigação", "Measurement in the investigation")
        }
        aria-valuemin={1}
        aria-valuemax={e.time.length}
        aria-valuenow={point + 1}
        aria-valuetext={t(
          `${fmt((e.time[point] - e.time[0]) * 1440)} minutos, ${limited ? "entrada" : "observado"} ${fmt(observed[point])} ppm, reconstruído ${fmt(e.prediction[point])} ppm`,
          `${fmt((e.time[point] - e.time[0]) * 1440)} minutes, ${limited ? "input" : "observed"} ${fmt(observed[point])} ppm, reconstructed ${fmt(e.prediction[point])} ppm`,
        )}
        tabIndex={0}
        onKeyDown={(ev) => {
          const keys: Record<string, number> = {
            ArrowRight: point + 1,
            ArrowUp: point + 1,
            ArrowLeft: point - 1,
            ArrowDown: point - 1,
            Home: 0,
            End: e.time.length - 1,
          };
          if (Object.hasOwn(keys, ev.key)) {
            ev.preventDefault();
            move(Math.max(0, Math.min(e.time.length - 1, keys[ev.key])));
          }
        }}
        onPointerMove={(ev) => {
          const rect = ev.currentTarget.getBoundingClientRect();
          move(
            Math.max(
              0,
              Math.min(
                e.time.length - 1,
                Math.round(
                  ((e.time.length - 1) * (ev.clientX - rect.left)) / rect.width,
                ),
              ),
            ),
          );
        }}
        onPointerDown={(ev) => {
          const rect = ev.currentTarget.getBoundingClientRect();
          move(
            Math.max(
              0,
              Math.min(
                e.time.length - 1,
                Math.round(
                  ((e.time.length - 1) * (ev.clientX - rect.left)) / rect.width,
                ),
              ),
            ),
          );
        }}
      >
        <span style={{ top: "8%" }}>{fmt(high, 0)}</span>
        <span style={{ top: "92%" }}>{fmt(low, 0)}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#0266d6" stopOpacity=".34" />
              <stop offset="1" stopColor="#53ddce" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <polygon
            points={"0,100 " + points(observed) + " 100,100"}
            fill={"url(#" + gradient + ")"}
          />
          <path d={`M0 ${y(0)} H100`} stroke="#8e928e" strokeDasharray="4 4" />
          <polyline
            points={points(observed)}
            fill="none"
            stroke="#065eaa"
            strokeWidth="2.5"
          />
          <polyline
            points={points(e.prediction)}
            fill="none"
            stroke="#c63616"
            strokeWidth="2"
            strokeDasharray="6 3"
          />
          <path d={`M${x(point)} 0 V100`} stroke="#121823" />
        </svg>
        <span
          className="adot"
          style={{ left: x(point) + "%", top: y(observed[point]) + "%" }}
        />
        <div className="aticks">
          <span>0 min</span>
          <span>30 min</span>
          <span>60 min</span>
        </div>
      </div>
      <output>
        {t(
          <>
            +{fmt((e.time[point] - e.time[0]) * 1440, 1)} min ·{" "}
            {limited ? "Entrada" : "Observado"} {fmt(observed[point], 0)} ppm ·
            Rede {fmt(e.prediction[point], 0)} ppm
          </>,
          <>
            +{fmt((e.time[point] - e.time[0]) * 1440, 1)} min ·{" "}
            {limited ? "Input" : "Observed"} {fmt(observed[point], 0)} ppm ·
            Network {fmt(e.prediction[point], 0)} ppm
          </>,
        )}
      </output>
      <label>
        <input
          type="checkbox"
          checked={limited}
          onChange={(ev) => show(ev.target.checked)}
        />{" "}
        {t("Ver o que a rede recebeu", "See what the network received")}
      </label>
      <p>
        {t(
          <>
            Variação em <Term k="ppm">ppm</Term> em relação à mediana do trecho,
            na escala de brilho da curva.{" "}
            {e.clipped > 0
              ? e.clipped + " de 31 valores ultrapassaram o limite da rede."
              : "Todos os valores ficaram dentro do limite da rede."}{" "}
            A linha azul mostra a curva medida ou, com a opção acima marcada, a
            entrada limitada. Toque no gráfico ou use as setas para ler os
            pontos.
          </>,
          <>
            Change in <Term k="ppm">ppm</Term> relative to the median of the
            segment, on the brightness scale of the curve.{" "}
            {e.clipped > 0
              ? e.clipped + " of 31 values exceeded the network limit."
              : "All values stayed within the network limit."}{" "}
            The blue line shows the measured curve or, with the option above
            checked, the limited input. Tap the chart or use the arrow keys to
            read the points.
          </>,
        )}
      </p>
    </div>
  );
}

export function Anomalies() {
  const [data, set] = useState<Report>(),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  const [id, pick] = useState(""),
    [kind, filter] = useState(""),
    [slot, choose] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(src, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d?.protocol !== "17.1" || !d?.items?.length) throw Error();
        set(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [attempt]);
  const list =
    data?.items.filter((r) => !kind || pattern(r.events[0]) === kind) ?? [];
  const r = list.find((v) => v.id === id) ?? list[0],
    e = r?.events[slot] ?? r?.events[0];
  return (
    <section className="deep anomaly" id="anomalias">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 17 · TESS / Detecção de anomalias
          </>,
          <>
            <i className="spectrum" /> Stage 17 · TESS / Anomaly detection
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("Fora do padrão", "Out of the ordinary")}</h2>
        <a href="?codigo=17">{t("Método e código ↗", "Method and code ↗")}</a>
      </div>
      <p>
        {t(
          <>
            Que mudanças de brilho são difíceis de reproduzir? Uma rede chamada{" "}
            <Term k="autoencoder">autoencoder</Term> aprendeu com outras
            estrelas e tentou reconstruir uma hora de luz por vez. Quanto maior
            a diferença, mais alto o trecho aparece na lista.
          </>,
          <>
            Which changes in brightness are hard to reproduce? A network called
            an <Term k="autoencoder">autoencoder</Term> learned from other stars
            and tried to rebuild one hour of light at a time. The larger the
            difference, the higher the segment appears on the list.
          </>,
        )}
      </p>
      {!data ? (
        error ? (
          <button
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            {t(
              "Falha ao carregar · Tentar novamente",
              "Could not load · Try again",
            )}
          </button>
        ) : (
          <p role="status">
            {t("Lendo as observações…", "Reading the observations…")}
          </p>
        )
      ) : (
        <>
          <div className="acount">
            {t(
              <>
                {fmt(data.items.reduce((n, i) => n + i.count, 0))} janelas
                sobrepostas · {data.items.length} curvas ·{" "}
                {new Set(data.items.map((i) => i.tic)).size} estrelas ·{" "}
                {new Date(data.at).toLocaleDateString(locale)}
              </>,
              <>
                {fmt(data.items.reduce((n, i) => n + i.count, 0))} overlapping
                windows · {data.items.length} curves ·{" "}
                {new Set(data.items.map((i) => i.tic)).size} stars ·{" "}
                {new Date(data.at).toLocaleDateString(locale)}
              </>,
            )}
          </div>
          <div className="afilters">
            <label>
              {t(
                "Maior desvio de cada curva",
                "Largest deviation of each curve",
              )}
              <select
                value={kind}
                onChange={(ev) => {
                  filter(ev.target.value);
                  pick("");
                  choose(0);
                }}
              >
                <option value="">
                  {t("Todos os padrões", "All patterns")}
                </option>
                <option value="sequence">
                  {t(
                    "Três ou mais pontos seguidos",
                    "Three or more points in a row",
                  )}
                </option>
                <option value="single">
                  {t("Um ponto isolado", "One isolated point")}
                </option>
                <option value="other">
                  {t("Demais trechos", "Other segments")}
                </option>
              </select>
            </label>
            <label>
              {t(
                <>Curvas em ordem de anomalia ({list.length})</>,
                <>Curves in order of anomaly ({list.length})</>,
              )}
              <select
                value={r?.id ?? ""}
                disabled={!list.length}
                onChange={(ev) => {
                  pick(ev.target.value);
                  choose(0);
                }}
              >
                {list.map((v) => (
                  <option value={v.id} key={v.id}>
                    TIC {v.tic} · S{v.sector} · {fmt(v.events[0].score)}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          {r && e ? (
            <>
              <div className="aslots">
                {r.events.map((v, i) => (
                  <button
                    key={v.index}
                    aria-pressed={e === v}
                    onClick={() => choose(i)}
                  >
                    {t(<>Trecho {i + 1}</>, <>Segment {i + 1}</>)}
                  </button>
                ))}
              </div>
              <div className="aanalysis">
                <Plot
                  key={r.id + ":" + e.index}
                  e={e}
                  cap={data.limit * r.noise}
                />
                <div className="areason">
                  <small>
                    {r.archive ? t("Histórico", "Historical") : "Monitor"} · S
                    {r.sector}
                  </small>
                  <h3>TIC {r.tic}</h3>
                  <Term k="oddity">
                    {t("Índice de anomalia", "Anomaly index")}
                  </Term>
                  <div className="ascore">{fmt(e.score)}×</div>
                  <p>
                    {t(
                      <>
                        O maior desvio foi{" "}
                        {e.flux[e.peak] >= 0 ? "um aumento" : "uma queda"} de{" "}
                        {fmt(Math.abs(e.flux[e.peak]), 0)} ppm em relação à
                        mediana do trecho.
                      </>,
                      <>
                        The largest deviation was{" "}
                        {e.flux[e.peak] >= 0 ? "an increase" : "a drop"} of{" "}
                        {fmt(Math.abs(e.flux[e.peak]), 0)} ppm relative to the
                        median of the segment.
                      </>,
                    )}
                  </p>
                  <p>
                    {e.streak === 1
                      ? t(
                          "Só uma medição nesse pico ultrapassou quatro vezes a escala de ruído. Vale investigar um possível artefato.",
                          "Only one measurement in this peak exceeded four times the noise scale. It is worth checking for a possible artifact.",
                        )
                      : e.streak > 1
                        ? e.streak +
                          t(
                            " medições seguidas ultrapassaram quatro vezes a escala de ruído na mesma direção.",
                            " measurements in a row exceeded four times the noise scale in the same direction.",
                          )
                        : t(
                            "O desvio ficou abaixo de quatro vezes a escala de ruído.",
                            "The deviation stayed below four times the noise scale.",
                          )}
                  </p>
                  <p>
                    {t(
                      <>
                        <Term k="noise17">Ruído</Term> · {fmt(r.noise, 0)} ppm
                        <br />
                        Início · {fmt(e.time[0], 6)}{" "}
                        <Term k="btjd17">BTJD</Term>
                      </>,
                      <>
                        <Term k="noise17">Noise</Term> · {fmt(r.noise, 0)} ppm{" "}
                        <br /> Start · {fmt(e.time[0], 6)}{" "}
                        <Term k="btjd17">BTJD</Term>
                      </>,
                    )}
                  </p>
                  <a href={r.url}>{t("FITS original ↗", "Original FITS ↗")}</a>{" "}
                  ·{" "}
                  <a href={"./research/watch/curves/" + r.id + ".npz"} download>
                    {t("Baixar curva", "Download curve")}
                  </a>
                  {e.score >= 1 && e.flux[e.peak] !== 0 && (
                    <>
                      {" "}
                      ·{" "}
                      <a
                        href={
                          "#casos/" +
                          r.tic +
                          (e.flux[e.peak] > 0 ? "-up" : "-down")
                        }
                      >
                        {t("Ver investigação ↓", "See investigation ↓")}
                      </a>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p role="status">
              {t("Nenhuma curva neste filtro.", "No curves in this filter.")}
            </p>
          )}
          <p>
            {t(
              "Um trecho incomum pode ser atividade da estrela, um eclipse ou uma falha instrumental. A pontuação serve para escolher o que revisar. Ela não confirma um planeta.",
              "An unusual segment can be stellar activity, an eclipse or an instrument fault. The score helps choose what to review. It does not confirm a planet.",
            )}
          </p>
          <details>
            <summary>
              {t("Como interpretar os números", "How to read the numbers")}
            </summary>
            <p>
              {t(
                "Usamos 31 medições com cadência de dois minutos, avançando cinco pontos por vez e sem atravessar lacunas. Selecionamos até três trechos sem sobreposição por curva. A lista usa o primeiro deles. Curvas mais longas têm mais chances de incluir extremos.",
                "We use 31 measurements at two-minute cadence, moving five points at a time and never crossing gaps. We select up to three non-overlapping segments per curve. The list uses the first one. Longer curves are more likely to include extremes.",
              )}
            </p>
            <p>
              {t(
                "A rede recebe valores limitados a 12 vezes a escala de ruído. O índice compara o erro de reconstrução dessa entrada com o percentil 99 de janelas de calibração de outras estrelas. Um índice acima de 1 pode ocorrer por acaso, especialmente após tantas comparações.",
                "The network receives values limited to 12 times the noise scale. The index compares the reconstruction error of that input with the 99th percentile of calibration windows from other stars. An index above 1 can happen by chance, especially after so many comparisons.",
              )}
            </p>
            <p>
              {t(
                <>
                  Cada atualização recalcula as cinco redes de avaliação. A
                  posição de uma curva pode mudar quando a amostra cresce.
                  Curvas sem trecho válido nesta rodada · {data.skipped.length}.
                </>,
                <>
                  Each update recalculates the five evaluation networks. The
                  position of a curve can change as the sample grows. Curves
                  with no valid segment in this run · {data.skipped.length}.
                </>,
              )}
            </p>
          </details>
          <p>
            <a href={src} download>
              {t("Baixar trechos e pontuações", "Download segments and scores")}
            </a>{" "}
            ·{" "}
            <a href="#rotina">
              {t("Ver rotina científica →", "See the science routine →")}
            </a>
          </p>
        </>
      )}
    </section>
  );
}
