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
  flare: "Erupções",
  activity: "Atividade estelar",
  transit: "Trânsitos",
  eclipse: "Eclipses",
};
const date = (s: string) => new Date(s).toLocaleDateString("pt-BR");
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
        <i className="spectrum" /> Etapa 19 · Literatura científica
      </small>
      <div className="row">
        <h2>O que já foi publicado?</h2>
        <a href="./?codigo=19">Código da etapa 19 ↗</a>
      </div>
      <p>
        Buscamos o identificador da estrela e seus nomes no catálogo da NASA em
        títulos indexados pela Crossref. Um artigo pode estudar a mesma estrela
        sem mencionar o pico desta investigação.
      </p>
      {!data ? (
        failed ? (
          <button onClick={reload}>
            Tentar carregar a bibliografia novamente
          </button>
        ) : (
          <p role="status">Carregando referências…</p>
        )
      ) : (
        <>
          <div className="litTop">
            <div>
              <small>Estrelas com referências</small>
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
              Investigação selecionada
              <select value={focus.id} onChange={(e) => onPick(e.target.value)}>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {data.names[c.tic]
                      ?.filter((n) => !n.startsWith("TIC "))
                      .join(" ") || ""}{" "}
                    TIC {c.tic} · {c.direction === "up" ? "Aumento" : "Queda"} ·{" "}
                    {data.links[c.id]?.papers.length ?? "—"} ref.
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!info ? (
            <p role="status">
              {focus.active
                ? "A bibliografia desta versão ainda não está disponível."
                : "Caso arquivado sem consulta neste lote."}
            </p>
          ) : (
            <>
              <div className="litMeta">
                <span>{info.names.join(" · ")}</span>
                <span>Consulta de {date(data.at)}</span>
                <a href={"#casos/" + focus.id}>Ver a curva ↑</a>
              </div>
              {!!info.pending && (
                <p className="litWarn" role="status">
                  Consulta incompleta. Mantivemos os resultados anteriores
                  quando disponíveis. A próxima atualização tentará novamente.
                </p>
              )}
              {papers.length > 0 ? (
                <>
                  <div className="litTabs">
                    {[
                      ["", "Todas", papers.length],
                      [
                        "theme",
                        "Tema relacionado",
                        papers.filter((p) => p.related.length).length,
                      ],
                      [
                        "sector",
                        "Mesmo setor",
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
                              Setor {p.sectors.join(", ")} · revisão manual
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
                    <p>Nenhum artigo classificado neste filtro.</p>
                  )}
                  {list.length > limit && (
                    <button onClick={() => expand(limit + 6)}>
                      Mostrar mais referências
                    </button>
                  )}
                </>
              ) : (
                <p>
                  {info.pending
                    ? "Ainda não há referências disponíveis."
                    : "Nenhum título correspondente nesta busca. Artigos podem usar outros nomes ou citar a estrela apenas no texto."}
                </p>
              )}
              <p className="litNote">
                <strong>Evento específico ainda sem verificação.</strong> Para
                identificar a mesma ocorrência, compare o horário e a curva
                original com os dados do estudo. A bibliografia não altera o
                status nem dispara alertas.
              </p>
              <details>
                <summary>Como pesquisamos e selecionamos os artigos</summary>
                <p>
                  Verificamos até {data.limit} resultados por nome na Crossref.
                  Exigimos o nome no título e agrupamos referências pelo{" "}
                  <Term k="doi19">DOI</Term>. O tema vem de palavras do título.
                  O setor é marcado apenas após leitura humana. A pesquisa pode
                  deixar estudos de fora e nomes semelhantes podem gerar
                  coincidências.
                </p>
                <ul>
                  {info.queries.map((q) => (
                    <li key={q.name}>
                      {q.name} ·{" "}
                      {q.at
                        ? "último resultado em " + date(q.at)
                        : "sem resposta"}
                      {q.pending ? " · pendente" : ""}
                    </li>
                  ))}
                </ul>
                <a href="./research/watch/literature.json" download>
                  Baixar referências e consultas em JSON
                </a>
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
}
