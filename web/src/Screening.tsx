import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./screening.css";
type Entry = { kic: string; event: number; missing: number; scores: number[] };
type Report = {
  at: string;
  ranking: string;
  items: Entry[];
  matrix: number[][];
};
const groups = [
  "Planeta",
  "Eclipse estelar",
  "Sem padrão de trânsito",
  "Outros falsos positivos",
];
const hints = [
  "O sinal lembra exemplos de planetas confirmados. Eclipses e efeitos do instrumento também podem imitar essa forma.",
  "O padrão lembra eclipses entre estrelas. Compare as quedas alternadas e procure uma segunda queda no meio do ciclo.",
  "A curva pode refletir variação da própria estrela, ruído ou efeitos instrumentais. A IA não separa essas causas.",
  "Aqui ficam falsos positivos de outras origens, como luz de uma estrela próxima que entrou na medição.",
];
const top = (e: Entry) => e.scores.indexOf(Math.max(...e.scores));
export function Screening() {
  const [data, set] = useState<Report>(),
    [failed, fail] = useState(false),
    [value, choose] = useState(""),
    [category, filter] = useState(-1),
    [page, move] = useState(0),
    [query, search] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch("./research/screen.json", { signal: c.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d.items?.length) throw Error();
        set(d);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    function jump() {
      const [key, id] = location.hash.split("/");
      if (key === "#ia" && data) {
        choose(id || "");
        search("");
        filter(-1);
        move(0);
        document.getElementById("ia")?.scrollIntoView();
      }
    }
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, [data]);
  const e =
    data?.items.find((i) => i.kic === value) ??
    (!value ? data?.items[0] : undefined);
  const matches =
    data?.items.filter(
      (i) =>
        (category < 0 || top(i) === category) &&
        i.kic.includes(query.trim().replace(/^KIC\s*/i, "")),
    ) ?? [];
  const found = matches.slice(page * 5, page * 5 + 5);
  function group(g: number) {
    const next = g === category ? -1 : g;
    filter(next);
    move(0);
    search("");
    const first = data?.items.find((i) => next < 0 || top(i) === next);
    if (first) pick(first.kic);
  }
  function pick(id: string) {
    choose(id);
    history.replaceState(null, "", "#ia/" + id);
  }
  return (
    <section id="ia" className="multisector">
      <small>
        <i className="spectrum" />
        Etapa 11 · Kepler / DR25
      </small>
      <div className="row">
        <h2>O que a IA vê?</h2>
        <a href="./?codigo=11" target="_blank" rel="noopener">
          Método e código ↗
        </a>
      </div>
      {data ? (
        <>
          <p>
            Em {new Date(data.at).toLocaleDateString("pt-BR")}, comparamos{" "}
            {data.items.length.toLocaleString("pt-BR")} sinais do ranking com
            exemplos conhecidos. O modelo usa 18 medições do Kepler. A pontuação
            indica semelhança com cada grupo, sem confirmar a causa da queda.
          </p>
          <div className="scgroups">
            {groups.map((label, i) => (
              <button
                key={label}
                aria-pressed={category === i}
                onClick={() => group(i)}
              >
                <strong>
                  {data.items
                    .filter((v) => top(v) === i)
                    .length.toLocaleString("pt-BR")}
                </strong>
                {label}
              </button>
            ))}
          </div>
          <p>
            Escolha o grupo com maior pontuação para filtrar. Toque nele de novo
            para ver todos os sinais.
          </p>
          <div className="xfilters">
            <input
              type="search"
              aria-label="Consultar IA por KIC"
              placeholder="Buscar por KIC"
              value={query}
              onChange={(ev) => {
                search(ev.target.value);
                move(0);
              }}
              onKeyDown={(ev) => {
                if (ev.key === "Enter" && found.length) pick(found[0].kic);
              }}
            />
            {found.map((i) => (
              <button
                key={i.kic}
                aria-pressed={i.kic === e?.kic}
                onClick={() => pick(i.kic)}
              >
                {i.kic}
              </button>
            ))}
            {!found.length && <span>Nenhum resultado para esta busca.</span>}
          </div>
          {matches.length > 5 && (
            <div className="xfilters">
              <button
                disabled={!page}
                onClick={() => {
                  move(page - 1);
                  pick(matches[(page - 1) * 5].kic);
                }}
              >
                Anterior
              </button>
              {page + 1} / {Math.ceil(matches.length / 5)}
              <button
                disabled={(page + 1) * 5 >= matches.length}
                onClick={() => {
                  move(page + 1);
                  pick(matches[(page + 1) * 5].kic);
                }}
              >
                Próxima
              </button>
            </div>
          )}
          {e ? (
            <Result item={e} matrix={data.matrix} />
          ) : (
            <p>
              Este sinal não consta no ranking atual. Escolha outra estrela.
            </p>
          )}
          <div className="row">
            <a href="./research/screen.json" download>
              Baixar todas as pontuações ↓
            </a>
            <a href="#validacao">Conferir a validação →</a>
          </div>
        </>
      ) : (
        <p>
          {failed
            ? "Análise indisponível. Recarregue a página."
            : "Carregando análise…"}
        </p>
      )}
    </section>
  );
}
function Result({ item: e, matrix }: { item: Entry; matrix: number[][] }) {
  const g = top(e),
    total = matrix.reduce((s, row) => s + row[g], 0);
  return (
    <div className="scgrid" aria-live="polite">
      <div>
        <small>
          KIC {e.kic} · Evento {e.event}
        </small>
        <h3>
          <Term k="aiScore">Pontuação do modelo</Term>
        </h3>
        {groups.map((label, i) => (
          <div key={label} className="scbar">
            <div>
              {label}
              <strong>
                {(100 * e.scores[i]).toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                / 100
              </strong>
            </div>
            <div>
              <i style={{ width: 100 * e.scores[i] + "%" }} />
            </div>
          </div>
        ))}
        {e.missing > 0 && (
          <p>
            {e.missing} de 18 medidas ausentes. Usamos as medianas do treino
            para preencher esses campos.
          </p>
        )}
      </div>
      <div>
        <small>Maior pontuação</small>
        <h3>{groups[g]}</h3>
        <p>{hints[g]}</p>
        <p>
          No teste com estrelas separadas do treino, a IA escolheu esse grupo em{" "}
          {total} casos e acertou {matrix[g][g]}. O ranking reúne estrelas
          diferentes. Esse resultado não mede a chance de acerto aqui.
        </p>
        <p>
          As pontuações usam os dados do catálogo, sem incorporar as medições da
          etapa 10. Não alteram a ordem do ranking.
        </p>
      </div>
    </div>
  );
}
