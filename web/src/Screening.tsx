import { locale, t } from "./i18n";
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
  t("Planeta", "Planet"),
  t("Eclipse estelar", "Stellar eclipse"),
  t("Sem padrão de trânsito", "No transit pattern"),
  t("Outros falsos positivos", "Other false positives"),
];
const hints = [
  t(
    "O sinal lembra exemplos de planetas confirmados. Eclipses e efeitos do instrumento também podem imitar essa forma.",
    "The signal resembles examples of confirmed planets. Eclipses and instrument effects can also mimic this shape.",
  ),
  t(
    "O padrão lembra eclipses entre estrelas. Compare as quedas alternadas e procure uma segunda queda no meio do ciclo.",
    "The pattern resembles eclipses between stars. Compare the alternating dips and look for a second dip in the middle of the cycle.",
  ),
  t(
    "A curva pode refletir variação da própria estrela, ruído ou efeitos instrumentais. A IA não separa essas causas.",
    "The curve may reflect variation of the star itself, noise or instrument effects. The AI does not separate these causes.",
  ),
  t(
    "Aqui ficam falsos positivos de outras origens, como luz de uma estrela próxima que entrou na medição.",
    "These are false positives of other origins, such as light from a nearby star that got into the measurement.",
  ),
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
        {t(
          <>
            <i className="spectrum" />
            Etapa 11 · Kepler / DR25
          </>,
          <>
            <i className="spectrum" /> Stage 11 · Kepler / DR25
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("O que a IA vê?", "What does the AI see?")}</h2>
        <a href="?codigo=11" target="_blank" rel="noopener">
          {t("Método e código ↗", "Method and code ↗")}
        </a>
      </div>
      {data ? (
        <>
          <p>
            {t(
              <>
                Em {new Date(data.at).toLocaleDateString(locale)}, comparamos{" "}
                {data.items.length.toLocaleString(locale)} sinais do ranking com
                exemplos conhecidos. O modelo usa 18 medições do Kepler. A
                pontuação indica semelhança com cada grupo, sem confirmar a
                causa da queda.
              </>,
              <>
                On {new Date(data.at).toLocaleDateString(locale)}, we compared{" "}
                {data.items.length.toLocaleString(locale)} signals from the
                ranking with known examples. The model uses 18 Kepler
                measurements. The score shows how similar the signal is to each
                group, without confirming the cause of the dip.
              </>,
            )}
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
                    .length.toLocaleString(locale)}
                </strong>
                {label}
              </button>
            ))}
          </div>
          <p>
            {t(
              "Escolha o grupo com maior pontuação para filtrar. Toque nele de novo para ver todos os sinais.",
              "Choose the top-scoring group to filter. Tap it again to see all signals.",
            )}
          </p>
          <div className="xfilters">
            <input
              type="search"
              aria-label={t("Consultar IA por KIC", "Ask the AI by KIC")}
              placeholder={t("Buscar por KIC", "Search by KIC")}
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
            {!found.length && (
              <span>
                {t(
                  "Nenhum resultado para esta busca.",
                  "No results for this search.",
                )}
              </span>
            )}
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
                {t("Anterior", "Previous")}
              </button>
              {page + 1} / {Math.ceil(matches.length / 5)}
              <button
                disabled={(page + 1) * 5 >= matches.length}
                onClick={() => {
                  move(page + 1);
                  pick(matches[(page + 1) * 5].kic);
                }}
              >
                {t("Próxima", "Next")}
              </button>
            </div>
          )}
          {e ? (
            <Result item={e} matrix={data.matrix} />
          ) : (
            <p>
              {t(
                "Este sinal não consta no ranking atual. Escolha outra estrela.",
                "This signal is not in the current ranking. Choose another star.",
              )}
            </p>
          )}
          <div className="row">
            <a href="./research/screen.json" download>
              {t("Baixar todas as pontuações ↓", "Download all scores ↓")}
            </a>
            <a href="#validacao">
              {t("Conferir a validação →", "See the validation →")}
            </a>
          </div>
        </>
      ) : (
        <p>
          {failed
            ? t(
                "Análise indisponível. Recarregue a página.",
                "Analysis unavailable. Reload the page.",
              )
            : t("Carregando análise…", "Loading analysis…")}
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
          {t(
            <>
              KIC {e.kic} · Evento {e.event}
            </>,
            <>
              KIC {e.kic} · Event {e.event}
            </>,
          )}
        </small>
        <h3>
          <Term k="aiScore">{t("Pontuação do modelo", "Model score")}</Term>
        </h3>
        {groups.map((label, i) => (
          <div key={label} className="scbar">
            <div>
              {label}
              <strong>
                {(100 * e.scores[i]).toLocaleString(locale, {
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
            {t(
              <>
                {e.missing} de 18 medidas ausentes. Usamos as medianas do treino
                para preencher esses campos.
              </>,
              <>
                {e.missing} of 18 measurements missing. We fill these fields
                with the training medians.
              </>,
            )}
          </p>
        )}
      </div>
      <div>
        <small>{t("Maior pontuação", "Highest score")}</small>
        <h3>{groups[g]}</h3>
        <p>{hints[g]}</p>
        <p>
          {t(
            <>
              No teste com estrelas separadas do treino, a IA escolheu esse
              grupo em {total} casos e acertou {matrix[g][g]}. O ranking reúne
              estrelas diferentes. Esse resultado não mede a chance de acerto
              aqui.
            </>,
            <>
              In the test on stars kept out of training, the AI chose this group
              in {total} cases and was right in {matrix[g][g]}. The ranking
              contains different stars. This result does not measure the chance
              of being right here.
            </>,
          )}
        </p>
        <p>
          {t(
            "As pontuações usam os dados do catálogo, sem incorporar as medições da etapa 10. Não alteram a ordem do ranking.",
            "The scores use catalog data, without the stage 10 measurements. They do not change the ranking order.",
          )}
        </p>
      </div>
    </div>
  );
}
