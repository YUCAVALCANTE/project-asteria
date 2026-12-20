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
  "Radial Velocity": "Velocidade radial",
  Imaging: "Imagem direta",
  Transit: "Trânsito",
  Microlensing: "Microlente gravitacional",
  "Eclipse Timing Variations": "Variação do instante de eclipse",
  "Transit Timing Variations": "Variação do instante de trânsito",
  Astrometry: "Astrometria",
  "Disk Kinematics": "Cinemática do disco",
  "Orbital Brightness Modulation": "Modulação do brilho orbital",
  "Pulsation Timing Variations": "Variação do tempo de pulsação",
  "Pulsar Timing": "Temporização de pulsar",
};
const num = (v: number) =>
  v.toLocaleString("pt-BR", { maximumSignificantDigits: 9 });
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
        <i className="spectrum" /> Catalogado · NASA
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
            <Term k="period">Período orbital</Term>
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
            <Term k="radius">Raio</Term>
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
            <Term k="distance">Distância</Term>
          </dt>
          <dd>{p.sy_dist === null ? "—" : num(p.sy_dist) + " pc"}</dd>
        </div>
        <div>
          <dt>
            <Term k="discovery">Descoberta</Term>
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
        <Term k="solution">Solução padrão</Term> ·{" "}
        {p.pl_refname || "Referência não informada"}
      </p>
      <a
        target="_blank"
        rel="noreferrer"
        href={
          "https://exoplanetarchive.ipac.caltech.edu/overview/" +
          encodeURIComponent(p.pl_name)
        }
      >
        Ficha na NASA <ArrowUpRight size={15} />
      </a>
      {kic ? (
        <button disabled={busy} className="primary" onClick={() => choose(kic)}>
          <Activity /> Abrir curva de {p.hostname}
        </button>
      ) : refId ? (
        <button className="primary" onClick={() => openResearch(refId)}>
          Abrir na pesquisa
        </button>
      ) : (
        <p>Sem curva local para esta estrela.</p>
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
      <h2>Catálogo de exoplanetas</h2>
      {error ? (
        <button onClick={() => retry(attempt + 1)}>
          Catálogo indisponível · tentar novamente
        </button>
      ) : !catalog ? (
        <p>Carregando catálogo…</p>
      ) : (
        <>
          <p>
            {num(catalog.count)} planetas · {Object.keys(targets).length}{" "}
            estrelas no laboratório · {Object.keys(research).length} ligações
            com a pesquisa · Coleta em{" "}
            {new Date(catalog.collected).toLocaleDateString("pt-BR")}
          </p>
          <div className="filters">
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label="Pesquisar no catálogo"
                placeholder="Planeta, estrela, TIC ou KIC local"
                value={term}
                onChange={(e) => {
                  search(e.target.value);
                  select(0);
                }}
              />
            </label>
            <select
              aria-label="Método de descoberta"
              value={method}
              onChange={(e) => {
                filter(e.target.value);
                select(0);
              }}
            >
              <option value="">Todos os métodos</option>
              {methods.map((m) => (
                <option key={m} value={m}>
                  {labels[m] ?? m}
                </option>
              ))}
            </select>
            <select
              aria-label="Ordenar catálogo"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                select(0);
              }}
            >
              <option value="local">Curvas locais primeiro</option>
              <option value="only">Só com curva local</option>
              <option value="near">Mais próximos</option>
              <option value="year">Mais recentes</option>
              <option value="name">Ordem alfabética</option>
            </select>
          </div>
          {rows.length ? (
            <div className="browser">
              <div>
                <div className="row headings">
                  <span>
                    <Term k="planet">Planeta</Term>
                  </span>
                  <span>
                    <Term k="distance">Distância (pc)</Term>
                  </span>
                  <span>
                    <Term k="discovery">Ano</Term>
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
                        <Activity aria-label="Curva disponível" />
                      )}
                    </span>
                    <span>{p.sy_dist === null ? "—" : num(p.sy_dist)}</span>
                    <span>{p.disc_year}</span>
                  </button>
                ))}
                <div className="pager">
                  <span aria-live="polite">
                    {first + 1}–{Math.min(first + size, rows.length)} de{" "}
                    {num(rows.length)}
                  </span>
                  <button
                    aria-label="Página anterior"
                    disabled={!first}
                    onClick={() => select(first - size)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Próxima página"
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
                Nenhum planeta encontrado. A busca por KIC cobre apenas as
                estrelas locais.
              </p>
              <button
                onClick={() => {
                  search("");
                  filter("");
                  order("local");
                  select(0);
                }}
              >
                Limpar filtros
              </button>
            </div>
          )}
          <p>
            Os valores vêm da tabela PS. Campos sem medição aparecem com um
            traço. A órbita no laboratório segue o catálogo KOI DR25, que pode
            usar outra solução.
          </p>
        </>
      )}
    </section>
  );
});
