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
  v.toLocaleString("pt-BR", { maximumFractionDigits: d });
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
        <span>{limited ? "Entrada da rede" : "Brilho observado"}</span>
        <span>Reconstrução</span>
      </div>
      <div
        className="agraph"
        role="slider"
        aria-label={
          gradient === "dawn17"
            ? "Medição da curva TESS"
            : "Medição da investigação"
        }
        aria-valuemin={1}
        aria-valuemax={e.time.length}
        aria-valuenow={point + 1}
        aria-valuetext={`${fmt((e.time[point] - e.time[0]) * 1440)} minutos, ${limited ? "entrada" : "observado"} ${fmt(observed[point])} ppm, reconstruído ${fmt(e.prediction[point])} ppm`}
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
        +{fmt((e.time[point] - e.time[0]) * 1440, 1)} min ·{" "}
        {limited ? "Entrada" : "Observado"} {fmt(observed[point], 0)} ppm · Rede{" "}
        {fmt(e.prediction[point], 0)} ppm
      </output>
      <label>
        <input
          type="checkbox"
          checked={limited}
          onChange={(ev) => show(ev.target.checked)}
        />{" "}
        Ver o que a rede recebeu
      </label>
      <p>
        Variação em <Term k="ppm">ppm</Term> em relação à mediana do trecho, na
        escala de brilho da curva.{" "}
        {e.clipped > 0
          ? e.clipped + " de 31 valores ultrapassaram o limite da rede."
          : "Todos os valores ficaram dentro do limite da rede."}{" "}
        A linha azul mostra a curva medida ou, com a opção acima marcada, a
        entrada limitada. Toque no gráfico ou use as setas para ler os pontos.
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
        <i className="spectrum" /> Etapa 17 · TESS / Detecção de anomalias
      </small>
      <div className="row">
        <h2>Fora do padrão</h2>
        <a href="./?codigo=17">Método e código ↗</a>
      </div>
      <p>
        Que mudanças de brilho são difíceis de reproduzir? Uma rede chamada{" "}
        <Term k="autoencoder">autoencoder</Term> aprendeu com outras estrelas e
        tentou reconstruir uma hora de luz por vez. Quanto maior a diferença,
        mais alto o trecho aparece na lista.
      </p>
      {!data ? (
        error ? (
          <button
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            Falha ao carregar · Tentar novamente
          </button>
        ) : (
          <p role="status">Lendo as observações…</p>
        )
      ) : (
        <>
          <div className="acount">
            {fmt(data.items.reduce((n, i) => n + i.count, 0))} janelas
            sobrepostas · {data.items.length} curvas ·{" "}
            {new Set(data.items.map((i) => i.tic)).size} estrelas ·{" "}
            {new Date(data.at).toLocaleDateString("pt-BR")}
          </div>
          <div className="afilters">
            <label>
              Maior desvio de cada curva
              <select
                value={kind}
                onChange={(ev) => {
                  filter(ev.target.value);
                  pick("");
                  choose(0);
                }}
              >
                <option value="">Todos os padrões</option>
                <option value="sequence">Três ou mais pontos seguidos</option>
                <option value="single">Um ponto isolado</option>
                <option value="other">Demais trechos</option>
              </select>
            </label>
            <label>
              Curvas em ordem de anomalia ({list.length})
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
                    Trecho {i + 1}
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
                    {r.archive ? "Histórico" : "Monitor"} · S{r.sector}
                  </small>
                  <h3>TIC {r.tic}</h3>
                  <Term k="oddity">Índice de anomalia</Term>
                  <div className="ascore">{fmt(e.score)}×</div>
                  <p>
                    O maior desvio foi{" "}
                    {e.flux[e.peak] >= 0 ? "um aumento" : "uma queda"} de{" "}
                    {fmt(Math.abs(e.flux[e.peak]), 0)} ppm em relação à mediana
                    do trecho.
                  </p>
                  <p>
                    {e.streak === 1
                      ? "Só uma medição nesse pico ultrapassou quatro vezes a escala de ruído. Vale investigar um possível artefato."
                      : e.streak > 1
                        ? e.streak +
                          " medições seguidas ultrapassaram quatro vezes a escala de ruído na mesma direção."
                        : "O desvio ficou abaixo de quatro vezes a escala de ruído."}
                  </p>
                  <p>
                    <Term k="noise17">Ruído</Term> · {fmt(r.noise, 0)} ppm
                    <br />
                    Início · {fmt(e.time[0], 6)} <Term k="btjd17">BTJD</Term>
                  </p>
                  <a href={r.url}>FITS original ↗</a> ·{" "}
                  <a href={"./research/watch/curves/" + r.id + ".npz"} download>
                    Baixar curva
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
                        Ver investigação ↓
                      </a>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p role="status">Nenhuma curva neste filtro.</p>
          )}
          <p>
            Um trecho incomum pode ser atividade da estrela, um eclipse ou uma
            falha instrumental. A pontuação serve para escolher o que revisar.
            Ela não confirma um planeta.
          </p>
          <details>
            <summary>Como interpretar os números</summary>
            <p>
              Usamos 31 medições com cadência de dois minutos, avançando cinco
              pontos por vez e sem atravessar lacunas. Selecionamos até três
              trechos sem sobreposição por curva. A lista usa o primeiro deles.
              Curvas mais longas têm mais chances de incluir extremos.
            </p>
            <p>
              A rede recebe valores limitados a 12 vezes a escala de ruído. O
              índice compara o erro de reconstrução dessa entrada com o
              percentil 99 de janelas de calibração de outras estrelas. Um
              índice acima de 1 pode ocorrer por acaso, especialmente após
              tantas comparações.
            </p>
            <p>
              Cada atualização recalcula as cinco redes de avaliação. A posição
              de uma curva pode mudar quando a amostra cresce. Curvas sem trecho
              válido nesta rodada · {data.skipped.length}.
            </p>
          </details>
          <p>
            <a href={src} download>
              Baixar trechos e pontuações
            </a>{" "}
            · <a href="#rotina">Ver rotina científica →</a>
          </p>
        </>
      )}
    </section>
  );
}
