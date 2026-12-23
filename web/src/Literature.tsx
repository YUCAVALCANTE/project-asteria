import { locale, t } from "./i18n";
import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./literature.css";

type Paper = {
  doi: string;
  title: string;
  year: number | null;
  name: string;
  related: string[];
  sectors: number[];
};
type Link = { fingerprint: string; pending: number; papers: Paper[] };
type Report = {
  at: string;
  limit: number;
  names: Record<string, string[]>;
  links: Record<string, Link>;
  queries: Record<string, { at: string | null; pending: boolean }>;
};
type Focus = {
  id: string;
  tic: number;
  direction: string;
  fingerprint: string;
  active: boolean;
};
const tags: Record<string, string> = {
  flare: t("Erupções", "Flares"),
  activity: t("Atividade estelar", "Stellar activity"),
  transit: t("Trânsitos", "Transits"),
  eclipse: "Eclipses",
};
const date = (s: string) => new Date(s).toLocaleDateString(locale);
export function useLiterature() {
  const [data, set] = useState<Report>(),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("./research/watch/literature.json", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d?.protocol !== "19.1" || !d.links || !d.names) throw Error();
        set(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [attempt]);
  return {
    data,
    failed,
    reload: () => {
      fail(false);
      retry(attempt + 1);
    },
  };
}
export function bibliography(data: Report | undefined, c: Focus) {
  const link = data?.links[c.id];
  if (!link || link.fingerprint !== c.fingerprint || !data) return null;
  return {
    ...link,
    names: data.names[c.tic],
    at: data.at,
    queries: Object.entries(data.queries)
      .filter(([k]) => k.startsWith(c.tic + ":"))
      .map(([key, v]) => ({ name: key.slice(key.indexOf(":") + 1), ...v })),
  };
}
export function Literature({
  cases,
  focus,
  library,
  onPick,
}: {
  cases: Focus[];
  focus: Focus;
  library: ReturnType<typeof useLiterature>;
  onPick: (id: string) => void;
}) {
  const { data, failed, reload } = library;
  const [limit, expand] = useState(4),
    [kind, filter] = useState("");
  const info = bibliography(data, focus);
  const papers = info?.papers ?? [];
  const list = papers.filter(
    (p) => !kind || (kind === "sector" ? p.sectors.length : p.related.length),
  );
  const covered = new Set(
    cases.filter((c) => data?.links[c.id]?.papers.length).map((c) => c.tic),
  ).size;
  const cohort = cases.filter((c) => c.active);
  return (
    <section className="lit" id="literatura">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 19 · Literatura científica
          </>,
          <>
            <i className="spectrum" /> Stage 19 · Scientific literature
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("O que já foi publicado?", "What has been published?")}</h2>
        <a href="?codigo=19">{t("Código da etapa 19 ↗", "Stage 19 code ↗")}</a>
      </div>
      <p>
        {t(
          "Buscamos o identificador da estrela e seus nomes no catálogo da NASA em títulos indexados pela Crossref. Um artigo pode estudar a mesma estrela sem mencionar o pico desta investigação.",
          "We look for the star identifier and its names in the NASA catalog in titles indexed by Crossref. A paper can study the same star without mentioning the peak in this investigation.",
        )}
      </p>
      {!data ? (
        failed ? (
          <button onClick={reload}>
            {t(
              "Tentar carregar a bibliografia novamente",
              "Try to load the references again",
            )}
          </button>
        ) : (
          <p role="status">
            {t("Carregando referências…", "Loading references…")}
          </p>
        )
      ) : (
        <>
          <div className="litTop">
            <div>
              <small>
                {t("Estrelas com referências", "Stars with references")}
              </small>
              <div className="litNum">
                {covered} <span>/ {Object.keys(data.names).length}</span>
              </div>
              <div className="litBar" aria-hidden="true">
                {Object.keys(data.names).map((t) => (
                  <i
                    key={t}
                    className={
                      cohort.some(
                        (c) =>
                          String(c.tic) === t &&
                          data.links[c.id]?.papers.length,
                      )
                        ? "found"
                        : ""
                    }
                  />
                ))}
              </div>
            </div>
            <label>
              {t("Investigação selecionada", "Selected investigation")}
              <select value={focus.id} onChange={(e) => onPick(e.target.value)}>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(
                      <>
                        {data.names[c.tic]
                          ?.filter((n) => !n.startsWith("TIC "))
                          .join(" ") || ""}{" "}
                        TIC {c.tic} ·{" "}
                        {c.direction === "up" ? "Aumento" : "Queda"} ·{" "}
                        {data.links[c.id]?.papers.length ?? "—"} ref.
                      </>,
                      <>
                        {data.names[c.tic]
                          ?.filter((n) => !n.startsWith("TIC "))
                          .join(" ") || ""}{" "}
                        TIC {c.tic} ·{" "}
                        {c.direction === "up" ? "Increase" : "Drop"} ·{" "}
                        {data.links[c.id]?.papers.length ?? "—"} ref.
                      </>,
                    )}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!info ? (
            <p role="status">
              {focus.active
                ? t(
                    "A bibliografia desta versão ainda não está disponível.",
                    "The references for this version are not available yet.",
                  )
                : t(
                    "Caso arquivado sem consulta neste lote.",
                    "Archived case with no query in this batch.",
                  )}
            </p>
          ) : (
            <>
              <div className="litMeta">
                <span>{info.names.join(" · ")}</span>
                <span>
                  {t(
                    <>Consulta de {date(data.at)}</>,
                    <>Queried on {date(data.at)}</>,
                  )}
                </span>
                <a href={"#casos/" + focus.id}>
                  {t("Ver a curva ↑", "See the curve ↑")}
                </a>
              </div>
              {!!info.pending && (
                <p className="litWarn" role="status">
                  {t(
                    "Consulta incompleta. Mantivemos os resultados anteriores quando disponíveis. A próxima atualização tentará novamente.",
                    "Incomplete query. We kept the previous results when available. The next update will try again.",
                  )}
                </p>
              )}
              {papers.length > 0 ? (
                <>
                  <div className="litTabs">
                    {[
                      ["", t("Todas", "All"), papers.length],
                      [
                        "theme",
                        t("Tema relacionado", "Related topic"),
                        papers.filter((p) => p.related.length).length,
                      ],
                      [
                        "sector",
                        t("Mesmo setor", "Same sector"),
                        papers.filter((p) => p.sectors.length).length,
                      ],
                    ].map(([id, label, n]) => (
                      <button
                        key={id}
                        aria-pressed={kind === id}
                        onClick={() => {
                          filter(String(id));
                          expand(4);
                        }}
                      >
                        {label} · {n}
                      </button>
                    ))}
                  </div>
                  <ol className="litList">
                    {list.slice(0, limit).map((p) => (
                      <li key={p.doi}>
                        <span>{p.year ?? "s/d"}</span>
                        <div>
                          <a
                            href={"https://doi.org/" + p.doi}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {p.title} ↗
                          </a>
                          <div className="litDoi">{p.doi}</div>
                        </div>
                        <div className="litTags">
                          {p.sectors.length > 0 && (
                            <span>
                              {t(
                                <>
                                  Setor {p.sectors.join(", ")} · revisão manual
                                </>,
                                <>
                                  Sector {p.sectors.join(", ")} · manual review
                                </>,
                              )}
                            </span>
                          )}
                          {p.related.map((t) => (
                            <span key={t}>{tags[t]}</span>
                          ))}
                          <span>{p.name}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {!list.length && (
                    <p>
                      {t(
                        "Nenhum artigo classificado neste filtro.",
                        "No papers classified in this filter.",
                      )}
                    </p>
                  )}
                  {list.length > limit && (
                    <button onClick={() => expand(limit + 6)}>
                      {t("Mostrar mais referências", "Show more references")}
                    </button>
                  )}
                </>
              ) : (
                <p>
                  {info.pending
                    ? t(
                        "Ainda não há referências disponíveis.",
                        "No references available yet.",
                      )
                    : t(
                        "Nenhum título correspondente nesta busca. Artigos podem usar outros nomes ou citar a estrela apenas no texto.",
                        "No matching title in this search. Papers may use other names or mention the star only in the text.",
                      )}
                </p>
              )}
              <p className="litNote">
                {t(
                  <>
                    <strong>Evento específico ainda sem verificação.</strong>{" "}
                    Para identificar a mesma ocorrência, compare o horário e a
                    curva original com os dados do estudo. A bibliografia não
                    altera o status nem dispara alertas.
                  </>,
                  <>
                    <strong>This specific event is still unverified.</strong> To
                    identify the same occurrence, compare the time and the
                    original curve with the data in the study. The references do
                    not change the status or trigger alerts.
                  </>,
                )}
              </p>
              <details>
                <summary>
                  {t(
                    "Como pesquisamos e selecionamos os artigos",
                    "How we search for and select papers",
                  )}
                </summary>
                <p>
                  {t(
                    <>
                      Verificamos até {data.limit} resultados por nome na
                      Crossref. Exigimos o nome no título e agrupamos
                      referências pelo <Term k="doi19">DOI</Term>. O tema vem de
                      palavras do título. O setor é marcado apenas após leitura
                      humana. A pesquisa pode deixar estudos de fora e nomes
                      semelhantes podem gerar coincidências.
                    </>,
                    <>
                      We check up to {data.limit} results per name in Crossref.
                      We require the name in the title and group references by{" "}
                      <Term k="doi19">DOI</Term>. The topic comes from words in
                      the title. The sector is marked only after a person reads
                      the paper. The search can miss studies, and similar names
                      can produce coincidences.
                    </>,
                  )}
                </p>
                <ul>
                  {info.queries.map((q) => (
                    <li key={q.name}>
                      {q.name} ·{" "}
                      {q.at
                        ? t("último resultado em ", "last result on ") +
                          date(q.at)
                        : t("sem resposta", "no answer")}
                      {q.pending ? t(" · pendente", " · pending") : ""}
                    </li>
                  ))}
                </ul>
                <a href="./research/watch/literature.json" download>
                  {t(
                    "Baixar referências e consultas em JSON",
                    "Download references and queries as JSON",
                  )}
                </a>
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
}
