import { locale, say, t } from "./i18n";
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
  n.toLocaleString(locale, { maximumFractionDigits: 6 });
const date = (s: string) => new Date(s).toLocaleDateString(locale);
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
      <strong>{value === null ? t("Sem dado", "No data") : num(value)}</strong>
    </li>
  );
  return (
    <div className="xcriteria">
      <small>
        {t(
          <>
            <Term k="archiveEvent">Evento {i.event}</Term> · KIC {i.kic}
          </>,
          <>
            <Term k="archiveEvent">Event {i.event}</Term> · KIC {i.kic}
          </>,
        )}
      </small>
      <h3>{t(<>{num(i.period)} dias</>, <>{num(i.period)} days</>)}</h3>
      <p>
        {t(
          <>
            <Term k="period">Intervalo entre quedas</Term> · Cada passagem dura
            cerca de {num(i.hours)} h pelo modelo.
          </>,
          <>
            <Term k="period">Interval between dips</Term> · Each passage lasts
            about {num(i.hours)} h according to the model.
          </>,
        )}
      </p>
      <ul>
        {line(
          i.count >= 5,
          i.count,
          <>{t("5 ou mais passagens", "5 or more passages")}</>,
        )}
        {line(
          i.snr >= 10,
          i.snr,
          <>
            <Term k="snr">{t("Sinal sobre ruído", "Signal-to-noise")}</Term> ≥
            10
          </>,
        )}
        {line(
          i.depth <= 2000,
          i.depth,
          <>
            <Term k="depth">{t("Queda", "Dip")}</Term> ≤ 2.000{" "}
            <Term k="ppm">ppm</Term>
          </>,
        )}
        {line(
          i.odd !== null && Math.abs(i.odd) < 3,
          i.odd,
          <>
            {t(
              <>
                <Term k="odd">Pares e ímpares</Term> entre −3 e 3, sem os
                extremos
              </>,
              <>
                <Term k="odd">Odd and even</Term> between −3 and 3, endpoints
                excluded
              </>,
            )}
          </>,
        )}
        {line(
          i.impact !== null && i.impact >= 0 && i.impact < 0.9,
          i.impact,
          <>
            {t(
              <>
                <Term k="transitPath">Impacto</Term> de 0 até abaixo de 0,9
              </>,
              <>
                <Term k="transitPath">Impact</Term> from 0 to below 0.9
              </>,
            )}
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
        {t("Consultar eventos na NASA ↗", "Look up events at NASA ↗")}
      </a>
      <p>
        <a href={"#ia/" + i.kic}>
          {t(
            "Consultar IA para este sinal ↓",
            "Ask the AI about this signal ↓",
          )}
        </a>
      </p>
      {["10526648", "7199010", "7031714", "7869590", "8254901"].includes(
        i.kic,
      ) && (
        <p>
          <a href={"#revisao/" + i.kic}>
            {t("Ver revisão dos trimestres ↓", "See the review by quarter ↓")}
          </a>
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
        <h2>{t("Ranking de sinais", "Signal ranking")}</h2>
        <a href="./research/expansion.json" download>
          {t("Baixar ranking ↓", "Download ranking ↓")}
        </a>
      </div>
      <p>
        {t(
          <>
            O Kepler registrou {num(d.events)}{" "}
            <Term k="archiveEvent">eventos</Term> em {num(d.stars)} estrelas.
            Selecionamos um sinal por estrela para revisar. Usamos as medições
            do arquivo, sem refazer a busca em cada curva de luz.
          </>,
          <>
            Kepler recorded {num(d.events)} <Term k="archiveEvent">events</Term>{" "}
            in {num(d.stars)} stars. We selected one signal per star for review.
            We use the measurements in the archive, without repeating the search
            on each light curve.
          </>,
        )}
      </p>
      <div className="xsummary">
        {[
          [
            d.matched,
            t("com registro nas listas", "with a record in the lists"),
          ],
          [
            d.unusable,
            t(
              "sem dados suficientes entre as restantes",
              "without enough data among the rest",
            ),
          ],
          [d.items.length, t("na fila de revisão", "in the review queue")],
        ].map(([v, l]) => (
          <div key={l}>
            <strong>{num(Number(v))}</strong>
            {l}
          </div>
        ))}
      </div>
      <p>
        {t(
          <>
            Em {date(d.at)}, cruzamos os identificadores com três listas da NASA
            (Kepler Names, KOI cumulativa e KOI DR25). A ausência nessas listas
            não garante que a estrela seja inédita ou que tenha um planeta.
          </>,
          <>
            On {date(d.at)}, we matched the identifiers against three NASA lists
            (Kepler Names, cumulative KOI and KOI DR25). Not being on these
            lists does not guarantee that the star is new or that it has a
            planet.
          </>,
        )}
      </p>
      <div className="xfilters">
        <input
          aria-label={t("Buscar estrela por KIC", "Search star by KIC")}
          placeholder={t("Buscar por KIC", "Search by KIC")}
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
          {t("Só 5 de 5", "Only 5 of 5")}
        </button>
        <span aria-live="polite">
          {t(
            <>{num(filtered.length)} resultados</>,
            <>{num(filtered.length)} results</>,
          )}
        </span>
      </div>
      {active ? (
        <div className="xgrid">
          <div>
            <div className="xcols">
              <span>#</span>
              <Term k="ids">{t("Estrela", "Star")}</Term>
              <Term k="period">{t("Dias", "Days")}</Term>
              <Term k="reviewPoints">{t("Pontos", "Points")}</Term>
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
                  {i.period.toLocaleString(locale, {
                    maximumFractionDigits: 3,
                  })}
                </span>
                <span>{i.points}/5</span>
              </button>
            ))}
            <div className="xfilters">
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                {t("Voltar", "Back")}
              </button>
              {page + 1} / {num(Math.ceil(filtered.length / 5))}
              <button
                disabled={(page + 1) * 5 >= filtered.length}
                onClick={() => setPage(page + 1)}
              >
                {t("Avançar", "Next")}
              </button>
            </div>
          </div>
          <Criteria item={active} />
        </div>
      ) : (
        <p>
          {t(
            "Nenhuma estrela nesta seleção. Tente outro número ou remova o filtro.",
            "No star in this selection. Try another number or remove the filter.",
          )}
        </p>
      )}
      <p>
        {t(
          "Cada ✓ vale um ponto. Empates favorecem o maior sinal em relação ao ruído. A prioridade orienta a revisão humana. Ruído e eclipses podem passar por todos os filtros.",
          "Each ✓ is worth one point. Ties favor the higher signal-to-noise ratio. The priority guides human review. Noise and eclipses can pass every filter.",
        )}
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
        <h3>{t("Acompanhamento TESS", "TESS follow-up")}</h3>
        <a href="./research/watch/follow.json" download>
          {t("Baixar análise ↓", "Download analysis ↓")}
        </a>
      </div>
      <p>
        {t(
          <>
            Em uma amostra separada de {sorted.length} estrelas do monitor,
            mantemos o período e o horário do primeiro sinal e buscamos novas
            quedas em outros <Term k="missions">setores</Term>. Consultamos os
            setores {d.archive.join(", ")} e as novas observações do monitor.
            Última análise em {date(d.at)}.
          </>,
          <>
            In a separate sample of {sorted.length} monitor stars, we keep the
            period and time of the first signal and look for new dips in other{" "}
            <Term k="missions">sectors</Term>. We checked sectors{" "}
            {d.archive.join(", ")} and the new monitor observations. Last
            analysis on {date(d.at)}.
          </>,
        )}
      </p>
      {!!d.excluded?.length && (
        <details>
          <summary>
            {t(
              <>Curvas históricas excluídas ({d.excluded.length})</>,
              <>Excluded historical curves ({d.excluded.length})</>,
            )}
          </summary>
          <ul>
            {d.excluded.map(({ row: { info }, reason }) => (
              <li key={info.url}>
                <a href={info.url}>
                  TIC {info.tic} · S{info.sector} ↗
                </a>{" "}
                · {say(reason)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {d.failures.length > 0 && (
        <p role="alert">
          {t(
            <>
              Análise parcial. Consultas pendentes em {d.failures.join(", ")}.
            </>,
            <>Partial analysis. Pending queries in {d.failures.join(", ")}.</>,
          )}
        </p>
      )}
      {c && (
        <>
          <label>
            {t("Estrela observada", "Observed star")}{" "}
            <select value={c.tic} onChange={(e) => pick(e.target.value)}>
              {sorted.map((v) => (
                <option key={v.tic} value={v.tic}>
                  {t(
                    <>
                      TIC {v.tic} · {v.products.length} adicionais
                    </>,
                    <>
                      TIC {v.tic} · {v.products.length} additional
                    </>,
                  )}
                </option>
              ))}
            </select>
          </label>
          <h3>{say(c.test.verdict)}</h3>
          <p>
            {c.test.usable ? (
              <>
                {t(
                  <>
                    Houve queda em {c.test.positive} de {c.test.usable}{" "}
                    <Term k="coverage">janelas úteis</Term>.
                  </>,
                  <>
                    There was a dip in {c.test.positive} of {c.test.usable}{" "}
                    <Term k="coverage">usable windows</Term>.
                  </>,
                )}{" "}
              </>
            ) : (
              ""
            )}
            {c.test.rank === null ? (
              t(
                "O teste exige dois setores adicionais com dados, três janelas úteis no total e pelo menos 100 comparações válidas.",
                "The test requires two additional sectors with data, three usable windows in total and at least 100 valid comparisons.",
              )
            ) : (
              <>
                {t(
                  <>
                    A previsão superou{" "}
                    {(100 * c.test.rank).toLocaleString(locale, {
                      maximumFractionDigits: 1,
                    })}
                    % dos <Term k="offsets">horários alternativos</Term>{" "}
                    válidos. O destaque exige 99% ou mais, queda mediana
                    positiva e quedas em pelo menos dois terços das janelas.
                  </>,
                  <>
                    The prediction beat{" "}
                    {(100 * c.test.rank).toLocaleString(locale, {
                      maximumFractionDigits: 1,
                    })}
                    % of the valid <Term k="offsets">alternative times</Term>.
                    To stand out, it needs 99% or more, a positive median dip
                    and dips in at least two thirds of the windows.
                  </>,
                )}
              </>
            )}
          </p>
          <div className="xfilters">
            <a href={"#investigacao/" + c.id}>
              {t(
                <>Dossiê original · S{c.sector} →</>,
                <>Original dossier · S{c.sector} →</>,
              )}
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
        {t(
          <>
            <i className="spectrum" />
            Etapa 09 · Kepler / DR25
          </>,
          <>
            <i className="spectrum" /> Stage 09 · Kepler / DR25
          </>,
        )}
      </small>
      {ranking ? (
        <Queue data={ranking} />
      ) : (
        <p>
          {errors.includes("expansion")
            ? t("Ranking indisponível.", "Ranking unavailable.")
            : t("Carregando ranking…", "Loading ranking…")}
        </p>
      )}
      {follow ? (
        <Tracking data={follow} />
      ) : errors.includes("watch/follow") ? (
        <p>{t("Acompanhamento indisponível.", "Follow-up unavailable.")}</p>
      ) : null}
    </section>
  );
}
