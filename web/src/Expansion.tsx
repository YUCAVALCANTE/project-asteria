import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./expansion.css";

type Signal = {
  kic: string;
  event: number;
  points: number;
  period: number;
  hours: number;
  count: number;
  depth: number;
  snr: number;
  impact: number | null;
  odd: number | null;
};
type Ranking = {
  stars: number;
  events: number;
  matched: number;
  unusable: number;
  invalid: number;
  at: string;
  items: Signal[];
};
type Case = {
  tic: string;
  id: string;
  sector: number;
  products: { info: { sector: number; url: string } }[];
  test: {
    verdict: string;
    rank: number | null;
    usable: number;
    positive: number;
  };
};
type Follow = {
  excluded?: {
    row: { info: { tic: number; sector: number; url: string } };
    reason: string;
  }[];
  archive: number[];
  cases: Case[];
  failures: string[];
  at: string;
};
const num = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const date = (s: string) => new Date(s).toLocaleDateString("pt-BR");
function Criteria({ item: i }: { item: Signal }) {
  const line = (
    pass: boolean,
    value: number | null,
    label: React.ReactNode,
  ) => (
    <li data-ok={pass}>
      <span>
        {pass ? "✓" : "–"} {label}
      </span>
      <strong>{value === null ? "Sem dado" : num(value)}</strong>
    </li>
  );
  return (
    <div className="xcriteria">
      <small>
        <Term k="archiveEvent">Evento {i.event}</Term> · KIC {i.kic}
      </small>
      <h3>{num(i.period)} dias</h3>
      <p>
        <Term k="period">Intervalo entre quedas</Term> · Cada passagem dura
        cerca de {num(i.hours)} h pelo modelo.
      </p>
      <ul>
        {line(i.count >= 5, i.count, <>5 ou mais passagens</>)}
        {line(
          i.snr >= 10,
          i.snr,
          <>
            <Term k="snr">Sinal sobre ruído</Term> ≥ 10
          </>,
        )}
        {line(
          i.depth <= 2000,
          i.depth,
          <>
            <Term k="depth">Queda</Term> ≤ 2.000 <Term k="ppm">ppm</Term>
          </>,
        )}
        {line(
          i.odd !== null && Math.abs(i.odd) < 3,
          i.odd,
          <>
            <Term k="odd">Pares e ímpares</Term> entre −3 e 3, sem os extremos
          </>,
        )}
        {line(
          i.impact !== null && i.impact >= 0 && i.impact < 0.9,
          i.impact,
          <>
            <Term k="transitPath">Impacto</Term> de 0 até abaixo de 0,9
          </>,
        )}
      </ul>
      <a
        href={
          "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=" +
          encodeURIComponent(
            "select * from Q1_Q17_DR25_TCE where kepid=" + i.kic,
          ) +
          "&format=csv"
        }
      >
        Consultar eventos na NASA ↗
      </a>
      <p>
        <a href={"#ia/" + i.kic}>Consultar IA para este sinal ↓</a>
      </p>
      {["10526648", "7199010", "7031714", "7869590", "8254901"].includes(
        i.kic,
      ) && (
        <p>
          <a href={"#revisao/" + i.kic}>Ver revisão dos trimestres ↓</a>
        </p>
      )}
    </div>
  );
}
function Queue({ data: d }: { data: Ranking }) {
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [selected, choose] = useState(""),
    [full, setFull] = useState(false);
  const filtered = d.items.filter(
    (i) =>
      (!full || i.points === 5) &&
      i.kic.includes(query.trim().replace(/^KIC\s*/i, "")),
  );
  const rows = filtered.slice(page * 5, page * 5 + 5),
    active = rows.find((i) => i.kic === selected) ?? rows[0];
  return (
    <>
      <div className="row">
        <h2>Ranking de sinais</h2>
        <a href="./research/expansion.json" download>
          Baixar ranking ↓
        </a>
      </div>
      <p>
        O Kepler registrou {num(d.events)} <Term k="archiveEvent">eventos</Term>{" "}
        em {num(d.stars)} estrelas. Selecionamos um sinal por estrela para
        revisar. Usamos as medições do arquivo, sem refazer a busca em cada
        curva de luz.
      </p>
      <div className="xsummary">
        {[
          [d.matched, "com registro nas listas"],
          [d.unusable, "sem dados suficientes entre as restantes"],
          [d.items.length, "na fila de revisão"],
        ].map(([v, l]) => (
          <div key={l}>
            <strong>{num(Number(v))}</strong>
            {l}
          </div>
        ))}
      </div>
      <p>
        Em {date(d.at)}, cruzamos os identificadores com três listas da NASA
        (Kepler Names, KOI cumulativa e KOI DR25). A ausência nessas listas não
        garante que a estrela seja inédita ou que tenha um planeta.
      </p>
      <div className="xfilters">
        <input
          aria-label="Buscar estrela por KIC"
          placeholder="Buscar por KIC"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <button
          aria-pressed={full}
          onClick={() => {
            setFull(!full);
            setPage(0);
          }}
        >
          Só 5 de 5
        </button>
        <span aria-live="polite">{num(filtered.length)} resultados</span>
      </div>
      {active ? (
        <div className="xgrid">
          <div>
            <div className="xcols">
              <span>#</span>
              <Term k="ids">Estrela</Term>
              <Term k="period">Dias</Term>
              <Term k="reviewPoints">Pontos</Term>
            </div>
            {rows.map((i) => (
              <button
                className="xcols"
                key={i.kic}
                aria-pressed={i === active}
                onClick={() => choose(i.kic)}
              >
                <span>{d.items.indexOf(i) + 1}</span>
                <strong>{i.kic}</strong>
                <span>
                  {i.period.toLocaleString("pt-BR", {
                    maximumFractionDigits: 3,
                  })}
                </span>
                <span>{i.points}/5</span>
              </button>
            ))}
            <div className="xfilters">
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                Voltar
              </button>
              {page + 1} / {num(Math.ceil(filtered.length / 5))}
              <button
                disabled={(page + 1) * 5 >= filtered.length}
                onClick={() => setPage(page + 1)}
              >
                Avançar
              </button>
            </div>
          </div>
          <Criteria item={active} />
        </div>
      ) : (
        <p>
          Nenhuma estrela nesta seleção. Tente outro número ou remova o filtro.
        </p>
      )}
      <p>
        Cada ✓ vale um ponto. Empates favorecem o maior sinal em relação ao
        ruído. A prioridade orienta a revisão humana. Ruído e eclipses podem
        passar por todos os filtros.
      </p>
    </>
  );
}
function Tracking({ data: d }: { data: Follow }) {
  const sorted = [...d.cases].sort(
    (a, b) => b.products.length - a.products.length,
  );
  const [tic, pick] = useState("");
  const c = sorted.find((v) => v.tic === tic) ?? sorted[0];
  return (
    <div className="xfollow">
      <div className="row">
        <h3>Acompanhamento TESS</h3>
        <a href="./research/watch/follow.json" download>
          Baixar análise ↓
        </a>
      </div>
      <p>
        Em uma amostra separada de {sorted.length} estrelas do monitor, mantemos
        o período e o horário do primeiro sinal e buscamos novas quedas em
        outros <Term k="missions">setores</Term>. Consultamos os setores{" "}
        {d.archive.join(", ")} e as novas observações do monitor. Última análise
        em {date(d.at)}.
      </p>
      {!!d.excluded?.length && (
        <details>
          <summary>Curvas históricas excluídas ({d.excluded.length})</summary>
          <ul>
            {d.excluded.map(({ row: { info }, reason }) => (
              <li key={info.url}>
                <a href={info.url}>
                  TIC {info.tic} · S{info.sector} ↗
                </a>{" "}
                · {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
      {d.failures.length > 0 && (
        <p role="alert">
          Análise parcial. Consultas pendentes em {d.failures.join(", ")}.
        </p>
      )}
      {c && (
        <>
          <label>
            Estrela observada{" "}
            <select value={c.tic} onChange={(e) => pick(e.target.value)}>
              {sorted.map((v) => (
                <option key={v.tic} value={v.tic}>
                  TIC {v.tic} · {v.products.length} adicionais
                </option>
              ))}
            </select>
          </label>
          <h3>{c.test.verdict}</h3>
          <p>
            {c.test.usable ? (
              <>
                Houve queda em {c.test.positive} de {c.test.usable}{" "}
                <Term k="coverage">janelas úteis</Term>.{" "}
              </>
            ) : (
              ""
            )}
            {c.test.rank === null ? (
              "O teste exige dois setores adicionais com dados, três janelas úteis no total e pelo menos 100 comparações válidas."
            ) : (
              <>
                A previsão superou{" "}
                {(100 * c.test.rank).toLocaleString("pt-BR", {
                  maximumFractionDigits: 1,
                })}
                % dos <Term k="offsets">horários alternativos</Term> válidos. O
                destaque exige 99% ou mais, queda mediana positiva e quedas em
                pelo menos dois terços das janelas.
              </>
            )}
          </p>
          <div className="xfilters">
            <a href={"#investigacao/" + c.id}>
              Dossiê original · S{c.sector} →
            </a>
            {c.products.map((p) => (
              <a key={p.info.sector} href={p.info.url}>
                FITS · S{p.info.sector} ↓
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function Expansion() {
  const [ranking, set] = useState<Ranking>(),
    [follow, update] = useState<Follow>(),
    [errors, fail] = useState<string[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    function load<T>(path: string, accept: (data: T) => void) {
      fetch("./research/" + path + ".json", { signal: ctrl.signal })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then(accept)
        .catch(() => {
          if (!ctrl.signal.aborted) fail((prev) => [...prev, path]);
        });
    }
    load<Ranking>("expansion", set);
    load<Follow>("watch/follow", update);
    return () => ctrl.abort();
  }, []);
  useEffect(() => {
    if (ranking && location.hash === "#expansao")
      document.getElementById("expansao")?.scrollIntoView();
  }, [ranking]);
  return (
    <section id="expansao" className="multisector">
      <small>
        <i className="spectrum" />
        Etapa 09 · Kepler / DR25
      </small>
      {ranking ? (
        <Queue data={ranking} />
      ) : (
        <p>
          {errors.includes("expansion")
            ? "Ranking indisponível."
            : "Carregando ranking…"}
        </p>
      )}
      {follow ? (
        <Tracking data={follow} />
      ) : errors.includes("watch/follow") ? (
        <p>Acompanhamento indisponível.</p>
      ) : null}
    </section>
  );
}
