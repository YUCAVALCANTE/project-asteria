import { locale, t } from "./i18n";
import { SkyLink } from "./Universe";
import type { Concept } from "./concepts";
const methods: Record<string, Concept> = {
  Transit: "transit",
  "Radial Velocity": "velocity",
  Imaging: "imaging",
  Microlensing: "lens",
  Astrometry: "astrometry",
  "Disk Kinematics": "disk",
  "Orbital Brightness Modulation": "modulation",
};
import { Term } from "./Help";
import { openResearch } from "./Research";
import links from "./curve-index.json";
const research: Record<string, string> = links;
import { memo, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Activity,
} from "lucide-react";
import { targets } from "./Manifesto";
import "./catalog.css";

type Planet = {
  pl_name: string;
  hostname: string;
  tic_id: string | null;
  sy_dist: number | null;
  disc_facility: string;
  disc_year: number;
  discoverymethod: string;
  pl_refname: string;
  pl_orbper: number | null;
  pl_orbpererr1: number | null;
  pl_orbpererr2: number | null;
  pl_orbperlim: number | null;
  pl_rade: number | null;
  pl_radeerr1: number | null;
  pl_radeerr2: number | null;
  pl_radelim: number | null;
};
type Snapshot = { rows: Planet[]; count: number; collected: string };
const kics: Record<string, string> = Object.fromEntries(
  Object.entries(targets).map(([id, name]) => [name, id]),
);
const labels: Record<string, string> = {
  "Radial Velocity": t("Velocidade radial", "Radial velocity"),
  Imaging: t("Imagem direta", "Direct imaging"),
  Transit: t("Trânsito", "Transit"),
  Microlensing: t("Microlente gravitacional", "Gravitational microlensing"),
  "Eclipse Timing Variations": t(
    "Variação do instante de eclipse",
    "Eclipse timing variations",
  ),
  "Transit Timing Variations": t(
    "Variação do instante de trânsito",
    "Transit timing variations",
  ),
  Astrometry: t("Astrometria", "Astrometry"),
  "Disk Kinematics": t("Cinemática do disco", "Disk kinematics"),
  "Orbital Brightness Modulation": t(
    "Modulação do brilho orbital",
    "Orbital brightness modulation",
  ),
  "Pulsation Timing Variations": t(
    "Variação do tempo de pulsação",
    "Pulsation timing variations",
  ),
  "Pulsar Timing": t("Temporização de pulsar", "Pulsar timing"),
};
const num = (v: number) =>
  v.toLocaleString(locale, { maximumSignificantDigits: 9 });
const clean = (v: string) => v.toLowerCase().replace(/[\s-]/g, "");
function measure(
  value: number | null,
  hi: number | null,
  lo: number | null,
  lim: number | null,
  unit: string,
) {
  if (value === null) return <Term k="missing">—</Term>;
  const prefix = lim === 1 ? "< " : lim === -1 ? "> " : "";
  return (
    <>
      {prefix && <Term k="missing">{prefix}</Term>}
      {num(value)} {unit}
      {!lim && hi !== null && lo !== null && (
        <small>
          <Term k="uncertainty">
            {hi === -lo ? "± " + num(hi) : "+" + num(hi) + " / " + num(lo)}{" "}
            {unit}
          </Term>
        </small>
      )}
    </>
  );
}
function Card({
  planet: p,
  choose,
  busy,
}: {
  planet: Planet;
  choose: (id: string) => void;
  busy: boolean;
}) {
  const kic = kics[p.hostname];
  const refId = research[p.pl_name];
  return (
    <aside className="planet">
      <small>
        {t(
          <>
            <i className="spectrum" /> Catalogado · NASA
          </>,
          <>
            <i className="spectrum" /> Cataloged · NASA
          </>,
        )}
      </small>
      <h3>{p.pl_name}</h3>
      <p>
        {p.hostname}
        {kic ? " · KIC " + kic : ""}
        {p.tic_id ? " · " + p.tic_id : ""}
      </p>
      <dl>
        <div>
          <dt>
            <Term k="period">{t("Período orbital", "Orbital period")}</Term>
          </dt>
          <dd>
            {measure(
              p.pl_orbper,
              p.pl_orbpererr1,
              p.pl_orbpererr2,
              p.pl_orbperlim,
              "d",
            )}
          </dd>
        </div>
        <div>
          <dt>
            <Term k="radius">{t("Raio", "Radius")}</Term>
          </dt>
          <dd>
            {measure(
              p.pl_rade,
              p.pl_radeerr1,
              p.pl_radeerr2,
              p.pl_radelim,
              "R⊕",
            )}
          </dd>
        </div>
        <div>
          <dt>
            <Term k="distance">{t("Distância", "Distance")}</Term>
          </dt>
          <dd>{p.sy_dist === null ? "—" : num(p.sy_dist) + " pc"}</dd>
        </div>
        <div>
          <dt>
            <Term k="discovery">{t("Descoberta", "Discovery")}</Term>
          </dt>
          <dd>
            {p.disc_year} ·{" "}
            <Term k={methods[p.discoverymethod] ?? "timing"}>
              {labels[p.discoverymethod] ?? p.discoverymethod}
            </Term>
            <small>{p.disc_facility}</small>
          </dd>
        </div>
      </dl>
      <p>
        <Term k="solution">{t("Solução padrão", "Default solution")}</Term> ·{" "}
        {p.pl_refname || t("Referência não informada", "Reference not given")}
      </p>
      <a
        target="_blank"
        rel="noreferrer"
        href={
          "https://exoplanetarchive.ipac.caltech.edu/overview/" +
          encodeURIComponent(p.pl_name)
        }
      >
        {t("Ficha na NASA", "NASA page")} <ArrowUpRight size={15} />
      </a>
      {kic ? (
        <button disabled={busy} className="primary" onClick={() => choose(kic)}>
          <Activity />{" "}
          {t(
            <>Abrir curva de {p.hostname}</>,
            <>Open the curve of {p.hostname}</>,
          )}
        </button>
      ) : refId ? (
        <button className="primary" onClick={() => openResearch(refId)}>
          {t("Abrir na pesquisa", "Open in research")}
        </button>
      ) : (
        <p>
          {t(
            "Sem curva local para esta estrela.",
            "No local curve for this star.",
          )}
        </p>
      )}
      <SkyLink name={p.pl_name} />
    </aside>
  );
}
const size = 7;
export const Catalog = memo(function Catalog({
  choose,
  busy,
}: {
  choose: (id: string) => void;
  busy: boolean;
}) {
  const [catalog, set] = useState<Snapshot>(),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  const [term, search] = useState(""),
    [method, filter] = useState(""),
    [sort, order] = useState("local"),
    [index, select] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    fail(false);
    fetch("./catalog.json", { signal: c.signal })
      .then((r) => r.json())
      .then((v) => {
        if (!v.count || v.rows.length !== v.count) throw Error();
        set(v);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [attempt]);
  const methods = useMemo(
    () =>
      Array.from(new Set(catalog?.rows.map((p) => p.discoverymethod))).sort(),
    [catalog],
  );
  const rows = useMemo(() => {
    const query = clean(term);
    const list = (catalog?.rows ?? []).filter((p) => {
      const kic = kics[p.hostname];
      const refId = research[p.pl_name];
      return (
        (!method || method === p.discoverymethod) &&
        (sort !== "only" || kic || refId) &&
        (!query ||
          [
            p.pl_name,
            p.hostname,
            p.tic_id,
            refId && !refId.startsWith("TIC") ? "KIC " + refId : "",
            kic ? "KIC " + kic : "",
          ].some((text) => text && clean(text).includes(query)))
      );
    });
    return list.sort((a, b) => {
      if (sort === "near")
        return (a.sy_dist ?? Infinity) - (b.sy_dist ?? Infinity);
      if (sort === "year") return b.disc_year - a.disc_year;
      if (sort === "local")
        return (
          Number(!!(kics[b.hostname] || research[b.pl_name])) -
          Number(!!(kics[a.hostname] || research[a.pl_name]))
        );
      return 0;
    });
  }, [catalog, term, method, sort]);
  const first = Math.floor(index / size) * size;
  return (
    <section id="catalogo" className="catalog">
      <small>
        <i className="spectrum" /> NASA Exoplanet Archive
      </small>
      <h2>{t("Catálogo de exoplanetas", "Exoplanet catalog")}</h2>
      {error ? (
        <button onClick={() => retry(attempt + 1)}>
          {t(
            "Catálogo indisponível · tentar novamente",
            "Catalog unavailable · try again",
          )}
        </button>
      ) : !catalog ? (
        <p>{t("Carregando catálogo…", "Loading catalog…")}</p>
      ) : (
        <>
          <p>
            {t(
              <>
                {num(catalog.count)} planetas · {Object.keys(targets).length}{" "}
                estrelas no laboratório · {Object.keys(research).length}{" "}
                ligações com a pesquisa · Coleta em{" "}
                {new Date(catalog.collected).toLocaleDateString(locale)}
              </>,
              <>
                {num(catalog.count)} planets · {Object.keys(targets).length}{" "}
                stars in the lab · {Object.keys(research).length} links to the
                research · Collected on{" "}
                {new Date(catalog.collected).toLocaleDateString(locale)}
              </>,
            )}
          </p>
          <div className="filters">
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label={t("Pesquisar no catálogo", "Search the catalog")}
                placeholder={t(
                  "Planeta, estrela, TIC ou KIC local",
                  "Planet, star, TIC or local KIC",
                )}
                value={term}
                onChange={(e) => {
                  search(e.target.value);
                  select(0);
                }}
              />
            </label>
            <select
              aria-label={t("Método de descoberta", "Discovery method")}
              value={method}
              onChange={(e) => {
                filter(e.target.value);
                select(0);
              }}
            >
              <option value="">{t("Todos os métodos", "All methods")}</option>
              {methods.map((m) => (
                <option key={m} value={m}>
                  {labels[m] ?? m}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Ordenar catálogo", "Sort catalog")}
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                select(0);
              }}
            >
              <option value="local">
                {t("Curvas locais primeiro", "Local curves first")}
              </option>
              <option value="only">
                {t("Só com curva local", "Only with a local curve")}
              </option>
              <option value="near">{t("Mais próximos", "Nearest")}</option>
              <option value="year">{t("Mais recentes", "Most recent")}</option>
              <option value="name">
                {t("Ordem alfabética", "Alphabetical order")}
              </option>
            </select>
          </div>
          {rows.length ? (
            <div className="browser">
              <div>
                <div className="row headings">
                  <span>
                    <Term k="planet">{t("Planeta", "Planet")}</Term>
                  </span>
                  <span>
                    <Term k="distance">
                      {t("Distância (pc)", "Distance (pc)")}
                    </Term>
                  </span>
                  <span>
                    <Term k="discovery">{t("Ano", "Year")}</Term>
                  </span>
                </div>
                {rows.slice(first, first + size).map((p, i) => (
                  <button
                    className="entry"
                    key={p.pl_name}
                    onClick={() => select(first + i)}
                    aria-pressed={index === first + i}
                  >
                    <span>
                      {p.pl_name}
                      {(kics[p.hostname] || research[p.pl_name]) && (
                        <Activity
                          aria-label={t("Curva disponível", "Curve available")}
                        />
                      )}
                    </span>
                    <span>{p.sy_dist === null ? "—" : num(p.sy_dist)}</span>
                    <span>{p.disc_year}</span>
                  </button>
                ))}
                <div className="pager">
                  <span aria-live="polite">
                    {t(
                      <>
                        {first + 1}–{Math.min(first + size, rows.length)} de{" "}
                        {num(rows.length)}
                      </>,
                      <>
                        {first + 1}–{Math.min(first + size, rows.length)} of{" "}
                        {num(rows.length)}
                      </>,
                    )}
                  </span>
                  <button
                    aria-label={t("Página anterior", "Previous page")}
                    disabled={!first}
                    onClick={() => select(first - size)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label={t("Próxima página", "Next page")}
                    disabled={first + size >= rows.length}
                    onClick={() => select(first + size)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <Card planet={rows[index]} choose={choose} busy={busy} />
            </div>
          ) : (
            <div role="status">
              <p>
                {t(
                  "Nenhum planeta encontrado. A busca por KIC cobre apenas as estrelas locais.",
                  "No planet found. The KIC search covers only the local stars.",
                )}
              </p>
              <button
                onClick={() => {
                  search("");
                  filter("");
                  order("local");
                  select(0);
                }}
              >
                {t("Limpar filtros", "Clear filters")}
              </button>
            </div>
          )}
          <p>
            {t(
              "Os valores vêm da tabela PS. Campos sem medição aparecem com um traço. A órbita no laboratório segue o catálogo KOI DR25, que pode usar outra solução.",
              "The values come from the PS table. Fields with no measurement show a dash. The orbit in the lab follows the KOI DR25 catalog, which may use another solution.",
            )}
          </p>
        </>
      )}
    </section>
  );
});
