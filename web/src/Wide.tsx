import { locale, t } from "./i18n";
import { useEffect, useState } from "react";
import "./deep.css";
import "./proof.css";

type Levels = Record<"review" | "strong" | "slow" | "lone", number>;
type Counts = Levels & Record<"stars" | "curves", number>;
type Source = "short" | "faint";
export type Report = {
  protocol: string;
  at: string;
  totals: Record<
    Source,
    Counts & {
      sectors: number;
      fresh?: number;
      mirror: Levels;
      controls: [number, number];
      pixels?: Record<"star" | "other" | "unsure", number>;
    }
  >;
  batches: {
    at: string;
    source: Source;
    sector: number;
    pass: number;
    minutes: number;
    magnitude: number;
    counts: Counts;
  }[];
};

const fmt = (v: number) => v.toLocaleString(locale);
const names: Record<Source, string> = {
  short: t("Curvas de 2 minutos", "2-minute curves"),
  faint: t("Estrelas mais fracas", "Fainter stars"),
};
const steps = [
  [
    "review",
    t(
      "Queda repetida em dois setores, ainda com dúvida",
      "Dip repeated in two sectors, still in doubt",
    ),
  ],
  [
    "slow",
    t(
      "Período longo, unindo setores vizinhos",
      "Long period, joining nearby sectors",
    ),
  ],
  ["lone", t("Uma única queda isolada", "A single isolated dip")],
  [
    "strong",
    t(
      "Sinal forte, em todas as checagens",
      "Strong signal, passing every check",
    ),
  ],
] as const;

export function Wide() {
  const [data, set] = useState<Report>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("./research/watch/wide.json", { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(set)
      .catch(() => !ctrl.signal.aborted && fail(true));
    return () => ctrl.abort();
  }, []);
  if (!data)
    return (
      <section id="ampla" className="deep proof">
        <h2>
          {t(
            "A busca em milhares de estrelas",
            "The search across thousands of stars",
          )}
        </h2>
        <p role="status">
          {failed
            ? t(
                "Não foi possível carregar a busca. Recarregue a página.",
                "Could not load the search. Reload the page.",
              )
            : t("Carregando a busca…", "Loading the search…")}
        </p>
      </section>
    );
  if (!data.batches.length)
    return (
      <section id="ampla" className="deep proof">
        <h2>
          {t(
            "A busca em milhares de estrelas",
            "The search across thousands of stars",
          )}
        </h2>
        <p>
          {t(
            "A primeira rodada está em andamento. Os números aparecem aqui assim que ela terminar.",
            "The first run is in progress. The numbers will show up here as soon as it ends.",
          )}
        </p>
      </section>
    );
  const { short, faint } = data.totals;
  const sum = (key: keyof Counts) => short[key] + faint[key];
  const mirror = (key: keyof Levels) => short.mirror[key] + faint.mirror[key];
  const [hits, tests] = [0, 1].map(
    (i) => short.controls[i] + faint.controls[i],
  );
  return (
    <section id="ampla" className="deep proof">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 23 · Busca ampla
          </>,
          <>
            <i className="spectrum" /> Stage 23 · Wide search
          </>,
        )}
      </small>
      <div className="row">
        <h2>
          {t(
            "A busca em milhares de estrelas",
            "The search across thousands of stars",
          )}
        </h2>
        <a href="?codigo=23">{t("Código da etapa 23 ↗", "Stage 23 code ↗")}</a>
      </div>
      <p>
        {t(
          "Todo dia, o Asteria sorteia até 20.000 estrelas de cinco setores do TESS que ainda não estão em nenhuma lista de candidatos. Um setor novo passa na frente, e depois vêm as estrelas que o TESS só registrou nas imagens gerais, que pouca gente examinou. A busca procura quedas que se repetem, períodos longos e quedas únicas.",
          "Every day, Asteria draws up to 20,000 stars from five TESS sectors that are not on any candidate list. A new sector goes first, followed by stars that TESS recorded only in its wide images, which few people have examined. The search looks for repeating dips, long periods and single dips.",
        )}
      </p>
      <div className="pfKnown">
        <div>
          <span>{t("Estrelas examinadas", "Stars examined")}</span>
          <strong>{fmt(sum("stars"))}</strong>
          <div>
            {t(
              <>{fmt(sum("curves"))} curvas de luz</>,
              <>{fmt(sum("curves"))} light curves</>,
            )}
          </div>
          {!!faint.fresh && (
            <div>
              {t(
                <>{fmt(faint.fresh)} sem observação dedicada antes</>,
                <>{fmt(faint.fresh)} with no dedicated observation before</>,
              )}
            </div>
          )}
        </div>
        <div>
          <span>{t("Sinais fortes", "Strong signals")}</span>
          <strong>{fmt(sum("strong"))}</strong>
          <div>
            {t(
              "Reservados até a revisão humana",
              "Kept private until human review",
            )}
          </div>
        </div>
        <div>
          <span>
            {t(
              "Planetas conhecidos reencontrados",
              "Known planets found again",
            )}
          </span>
          <strong>
            {t(
              <>
                {fmt(hits)} de {fmt(tests)}
              </>,
              <>
                {fmt(hits)} of {fmt(tests)}
              </>,
            )}
          </strong>
          <div>
            {t(
              "Um teste sem dar a resposta à busca",
              "A test in which the search is not given the answer",
            )}
          </div>
        </div>
      </div>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">
                {t("O que a busca achou", "What the search found")}
              </th>
              <th scope="col">{names.short}</th>
              <th scope="col">{names.faint}</th>
              <th scope="col">{t("Curvas invertidas", "Inverted curves")}</th>
            </tr>
          </thead>
          <tbody>
            {steps.map(([key, label]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{fmt(short[key])}</td>
                <td>{fmt(faint[key])}</td>
                <td>{fmt(mirror(key))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          "Na última coluna, repetimos a busca com as mesmas curvas de cabeça para baixo, onde nenhum planeta pode aparecer. Ela mostra quantos avisos surgem por acaso. Se os números forem parecidos, a maioria dos sinais daquela linha deve ser falsa.",
          "In the last column, we repeat the search with the same curves upside down, where no planet can appear. It shows how many alerts come up by chance. If the numbers are similar, most signals in that row are probably false.",
        )}
      </p>
      <p>
        {t(
          "O site mostra só as contagens. O nome da estrela de um sinal inédito fica reservado até alguém revisar.",
          "The site shows only the counts. The name of a star with an unlisted signal is kept private until someone reviews it.",
        )}
      </p>
      <details>
        <summary>
          {t("Setores já examinados", "Sectors already examined")}
        </summary>
        <div className="pfScroll">
          <table className="pfTable">
            <thead>
              <tr>
                <th scope="col">{t("Setor", "Sector")}</th>
                <th scope="col">{t("Dados", "Data")}</th>
                <th scope="col">{t("Estrelas", "Stars")}</th>
                <th scope="col">
                  {t("Magnitude típica", "Typical magnitude")}
                </th>
                <th scope="col">{t("Minutos", "Minutes")}</th>
              </tr>
            </thead>
            <tbody>
              {[...data.batches]
                .filter((b) => b.counts.stars)
                .reverse()
                .map((b) => (
                  <tr key={b.at}>
                    <th scope="row">{b.sector}</th>
                    <td>{names[b.source]}</td>
                    <td>{fmt(b.counts.stars)}</td>
                    <td>{fmt(b.magnitude)}</td>
                    <td>{fmt(b.minutes)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>{t("Limites desta busca", "Limits of this search")}</summary>
        <p>
          {t(
            "O sorteio usa só estrelas observadas em pelo menos dois setores, porque uma queda precisa se repetir para ser confirmada. A etapa seguinte olha os pixels para ver se a queda vem de uma estrela vizinha.",
            "The draw uses only stars observed in at least two sectors, because a dip has to repeat to be confirmed. The next stage looks at the pixels to see whether the dip comes from a neighboring star.",
          )}
        </p>
        <p>
          {t(
            "O tamanho do objeto depende do raio da estrela no catálogo do TESS. Quando ele falta em um trânsito raro, o Asteria o estima pela cor, pelo brilho e pela distância medidos pelo Gaia. Objetos com mais de 22 vezes o raio da Terra saem da conta, porque costumam ser estrelas.",
            "The size of the object depends on the radius of the star in the TESS catalog. When it is missing for a rare transit, Asteria estimates it from the color, brightness and distance measured by Gaia. Objects larger than 22 Earth radii are left out, because they are usually stars.",
          )}
        </p>
        <a href="./research/watch/wide.json" download>
          {t("Baixar as contagens", "Download the counts")}
        </a>
      </details>
    </section>
  );
}
