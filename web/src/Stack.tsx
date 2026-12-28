import { useEffect, useState } from "react";
import { locale, t } from "./i18n";
import "./deep.css";
import "./proof.css";
import "./stack.css";

type Pair = { n: number; before: number; now: number };
type Panel = { passages: number; points: [number, number][] };
type Gain = {
  sectors: number;
  example: {
    name: string;
    period: number;
    depth: number;
    hours: number;
    sectors: number;
    panels: Panel[];
  } | null;
  known: Pair & { groups: (Pair & { period: [number, number] })[] };
  simulated: Pair & {
    cells: (Pair & { size: [number, number]; period: [number, number] })[];
  };
};
type Daily = {
  batches: {
    at: string;
    able: number;
    stars: number;
    curves: number;
    signals: number;
    strong: number;
    mirror: [number, number];
    controls: [number, number];
  }[];
};

const fmt = (v: number) => v.toLocaleString(locale);
const share = (part: number, all: number) =>
  all
    ? (part / all).toLocaleString(locale, {
        style: "percent",
        maximumFractionDigits: 0,
      })
    : "–";
const range = (v: [number, number]) =>
  t(`${fmt(v[0])} a ${fmt(v[1])}`, `${fmt(v[0])} to ${fmt(v[1])}`);
const HEIGHT = 250;

/** Average light near the dip. Every panel shares the same scale. */
function Fold({ panel, hours }: { panel: Panel; hours: number }) {
  const x = (v: number) => 52 + ((v + 12) / 24) * 238;
  const y = (v: number) => 90 - (Math.max(-HEIGHT, v) / HEIGHT) * 80;
  const label =
    panel.passages === 1
      ? t("Uma passagem", "One passage")
      : t(
          `Média de ${fmt(panel.passages)} passagens`,
          `Average of ${fmt(panel.passages)} passages`,
        );
  return (
    <figure>
      <figcaption>{label}</figcaption>
      <svg viewBox="0 0 296 206" role="img" aria-label={label}>
        <rect
          className="skDip"
          x={x(-hours / 2)}
          y={10}
          width={x(hours / 2) - x(-hours / 2)}
          height={160}
        />
        {[200, 0, -200].map((v) => (
          <g key={v}>
            <line x1={52} x2={290} y1={y(v)} y2={y(v)} />
            <text x={47} y={y(v) + 4} textAnchor="end">
              {v
                ? (v / 1e4).toLocaleString(locale, { signDisplay: "always" })
                : 0}
              %
            </text>
          </g>
        ))}
        {panel.points.map(([h, v]) => (
          <circle key={h} cx={x(h)} cy={y(v)} r={2.6}>
            <title>
              {`${fmt(h)} h: ${(v / 1e4).toLocaleString(locale, { maximumFractionDigits: 4 })}%`}
            </title>
          </circle>
        ))}
        {[-10, 0, 10].map((v) => (
          <text key={v} x={x(v)} y={186} textAnchor="middle">
            {v} h
          </text>
        ))}
      </svg>
    </figure>
  );
}

export function Stack() {
  const [gain, set] = useState<Gain>(),
    [daily, setDaily] = useState<Daily>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const load = (name: string) =>
      fetch(`./research/watch/${name}.json`, { signal: ctrl.signal }).then(
        (r) => {
          if (!r.ok) throw Error();
          return r.json();
        },
      );
    load("gain")
      .then(set)
      .catch(() => !ctrl.signal.aborted && fail(true));
    // The daily counts are an extra. The section works without them.
    load("stack")
      .then(setDaily)
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  const title = t(
    "Planetas menores, somando anos de observação",
    "Smaller planets, by adding up years of data",
  );
  if (!gain)
    return (
      <section id="soma" className="deep proof">
        <h2>{title}</h2>
        <p role="status">
          {failed
            ? t(
                "Não foi possível carregar a medida. Recarregue a página.",
                "Could not load the measurement. Reload the page.",
              )
            : t("Carregando a medida…", "Loading the measurement…")}
        </p>
      </section>
    );
  const { example, known, simulated } = gain;
  const sizes = [...new Set(simulated.cells.map((c) => c.size[0]))].reverse();
  const columns = simulated.cells.filter((c) => c.size[0] === sizes[0]);
  const runs = daily?.batches ?? [];
  const sum = (pick: (b: Daily["batches"][number]) => number) =>
    runs.reduce((all, b) => all + pick(b), 0);
  return (
    <section id="soma" className="deep proof">
      <small>
        <i className="spectrum" />{" "}
        {t("Etapa 26 · Soma de setores", "Stage 26 · Adding up sectors")}
      </small>
      <div className="row">
        <h2>{title}</h2>
        <a href="?codigo=26">{t("Código da etapa 26 ↗", "Stage 26 code ↗")}</a>
      </div>
      <p>
        {t(
          "Um planeta pequeno tira tão pouca luz da estrela que uma passagem some no ruído. Mas o TESS voltou às mesmas estrelas várias vezes desde 2018. Quando o Asteria soma todas as passagens na órbita certa, o ruído diminui e a queda aparece.",
          "A small planet takes so little light from its star that a single passage is lost in the noise. But TESS has returned to the same stars many times since 2018. When Asteria adds up every passage on the right orbit, the noise shrinks and the dip shows up.",
        )}
      </p>
      {example && (
        <>
          <div className="skPanels">
            {example.panels.map((p) => (
              <Fold key={p.passages} panel={p} hours={example.hours} />
            ))}
          </div>
          <p>
            {t(
              <>
                Estes são dados reais do planeta confirmado {example.name}, com
                uma volta a cada {fmt(example.period)} dias. A faixa marca a
                queda, de só{" "}
                {(example.depth / 1e4).toLocaleString(locale, {
                  maximumFractionDigits: 3,
                })}
                % da luz. O Asteria achou esse planeta sozinho em{" "}
                {example.sectors} setores.
              </>,
              <>
                These are real data of the confirmed planet {example.name},
                which orbits every {fmt(example.period)} days. The band marks
                the dip, only{" "}
                {(example.depth / 1e4).toLocaleString(locale, {
                  maximumFractionDigits: 3,
                })}
                % of the light. Asteria found this planet on its own in{" "}
                {example.sectors} sectors.
              </>,
            )}
          </p>
        </>
      )}
      <h3>{t("Quanto a busca melhorou", "How much the search improved")}</h3>
      <p>
        {t(
          <>
            Comparamos a busca em até três setores com a soma de todos, em
            estrelas com pelo menos oito setores. Nenhuma das duas recebe a
            resposta.
          </>,
          <>
            We compared the search in up to three sectors with the sum of all of
            them, on stars with at least eight sectors. Neither one is given the
            answer.
          </>,
        )}
      </p>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">{t("Planetas testados", "Planets tested")}</th>
              <th scope="col">
                {t("Até três setores", "Up to three sectors")}
              </th>
              <th scope="col">{t("Todos os setores", "All sectors")}</th>
            </tr>
          </thead>
          <tbody>
            {[
              ...known.groups.map(
                (g) =>
                  [
                    t(
                      `${g.n} conhecidos, órbita de ${range(g.period)} dias`,
                      `${g.n} known, orbit of ${range(g.period)} days`,
                    ),
                    g,
                  ] as const,
              ),
              [
                t(
                  `${simulated.n} simulados, de 1 a 4 Terras`,
                  `${simulated.n} simulated, 1 to 4 Earths`,
                ),
                simulated,
              ] as const,
            ].map(([label, g]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{share(g.before, g.n)}</td>
                <td>{share(g.now, g.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>
          {t(
            "Simulados por tamanho e órbita",
            "Simulated planets by size and orbit",
          )}
        </summary>
        <p>
          {t(
            "Cada quadro mostra os achados na busca em até três setores e, depois da seta, na soma de todos. O tamanho vale para uma estrela como o Sol.",
            "Each cell shows how many were found in up to three sectors and, after the arrow, in the sum of all of them. The size applies to a star like the Sun.",
          )}
        </p>
        <div className="pfScroll">
          <table className="pfTable">
            <thead>
              <tr>
                <th scope="col">{t("Tamanho (Terras)", "Size (Earths)")}</th>
                {columns.map((c) => (
                  <th scope="col" key={c.period[0]}>
                    {range(c.period)} {t("dias", "days")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizes.map((s) => {
                const row = simulated.cells.filter((c) => c.size[0] === s);
                return (
                  <tr key={s}>
                    <th scope="row">{range(row[0].size)}</th>
                    {row.map((c) => (
                      <td key={c.period[0]}>
                        {share(c.before, c.n)} → {share(c.now, c.n)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <h3>{t("A busca de todo dia", "The daily search")}</h3>
      {runs.length ? (
        <>
          <div className="pfKnown">
            <div>
              <span>{t("Estrelas examinadas", "Stars examined")}</span>
              <strong>{fmt(sum((b) => b.stars))}</strong>
              <div>
                {t(
                  <>de {fmt(runs.at(-1)!.able)} com oito setores ou mais</>,
                  <>of {fmt(runs.at(-1)!.able)} with eight sectors or more</>,
                )}
              </div>
            </div>
            <div>
              <span>{t("Somas com algum sinal", "Sums with some signal")}</span>
              <strong>{fmt(sum((b) => b.signals))}</strong>
              <div>
                {t(
                  <>{fmt(sum((b) => b.strong))} em todas as checagens</>,
                  <>{fmt(sum((b) => b.strong))} passing every check</>,
                )}
              </div>
            </div>
            <div>
              <span>
                {t("Avisos nas curvas invertidas", "Alerts in inverted curves")}
              </span>
              <strong>{fmt(sum((b) => b.mirror[0]))}</strong>
              <div>
                {t(
                  <>em {fmt(sum((b) => b.mirror[1]))} estrelas de teste</>,
                  <>in {fmt(sum((b) => b.mirror[1]))} test stars</>,
                )}
              </div>
            </div>
          </div>
          <p>
            {t(
              <>
                No mesmo período, a soma reencontrou{" "}
                {fmt(sum((b) => b.controls[0]))} de{" "}
                {fmt(sum((b) => b.controls[1]))} planetas conhecidos. O nome da
                estrela de um sinal inédito fica reservado até alguém revisar.
              </>,
              <>
                Over the same time, the sum found{" "}
                {fmt(sum((b) => b.controls[0]))} of{" "}
                {fmt(sum((b) => b.controls[1]))} known planets again. The name
                of a star with an unlisted signal is kept private until someone
                reviews it.
              </>,
            )}
          </p>
        </>
      ) : (
        <p>
          {t(
            "A primeira rodada diária ainda não terminou. Os números aparecem aqui.",
            "The first daily run has not finished yet. The numbers will show up here.",
          )}
        </p>
      )}
      <details>
        <summary>{t("Limites desta busca", "Limits of this search")}</summary>
        <p>
          {t(
            "A NASA também soma setores em suas próprias buscas, portanto muitos sinais dessas estrelas já foram vistos. Órbitas de mais de 100 dias e planetas com horários irregulares ficam de fora.",
            "NASA also adds up sectors in its own searches, so many signals of these stars have already been seen. Orbits longer than 100 days and planets with irregular timing are left out.",
          )}
        </p>
        <p>
          {t(
            "Passar em todas as checagens ainda não é descobrir um planeta. Os seis primeiros sinais que passaram foram revisados e nenhum convenceu: três vinham da variação da própria estrela, um parece uma estrela dupla, um era ruído e outro parece defeito da observação. Cada um ajudou a melhorar as checagens.",
            "Passing every check is not the same as finding a planet. The first six signals that passed were reviewed, and none held up: three came from the variation of the star itself, one looks like a double star, one was noise, and another looks like an instrument problem. Each one helped improve the checks.",
          )}
        </p>
        <a href="./research/watch/gain.json" download>
          {t("Baixar a medida", "Download the measurement")}
        </a>
      </details>
    </section>
  );
}
