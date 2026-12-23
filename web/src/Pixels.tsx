import { useEffect, useState } from "react";
import { locale, t } from "./i18n";
import type { Report } from "./Wide";
import "./deep.css";
import "./proof.css";
import "./pixels.css";

type Place = "star" | "other" | "unsure";
type Group = "planet" | "false";
type Example = {
  group: Group;
  name: string;
  sector: number;
  offset: number;
  outside: number[][];
  lost: number[][];
  star: [number, number];
  dip: [number, number];
};
type Trials = {
  groups: Record<Group, Record<Place | "stars", number>>;
  size: { stars: number; low: number; middle: number; high: number } | null;
  odds: Record<Group, { stars: number; valid: number; likely: number }>;
  examples: Example[];
};

const fmt = (v: number) => v.toLocaleString(locale);
const share = (part: number, all: number) =>
  all
    ? (part / all).toLocaleString(locale, {
        style: "percent",
        maximumFractionDigits: 0,
      })
    : "–";
const places: [Place, string][] = [
  [
    "star",
    t("A luz some na própria estrela", "The light is lost on the star itself"),
  ],
  ["other", t("A luz some em uma vizinha", "The light is lost on a neighbor")],
  ["unsure", t("Os pixels não decidem", "The pixels cannot tell")],
];
const titles: Record<Group, string> = {
  planet: t("Planeta confirmado", "Confirmed planet"),
  false: t("Alarme falso", "False alarm"),
};

/** One camera cut-out. Darker squares have more light. */
function Cut({
  image,
  star,
  dip,
  label,
}: {
  image: number[][];
  star: [number, number];
  dip?: [number, number];
  label: string;
}) {
  const rows = image.length,
    cols = image[0].length;
  // The first row of the camera is at the bottom.
  const y = (v: number) => rows - 0.5 - v;
  return (
    <figure>
      <svg viewBox={`0 0 ${cols} ${rows}`} role="img" aria-label={label}>
        {image.flatMap((line, i) =>
          line.map((v, j) => (
            <rect
              key={i + "-" + j}
              x={j + 0.02}
              y={rows - 1 - i + 0.02}
              width={0.96}
              height={0.96}
              fill="var(--ink)"
              opacity={0.05 + 0.9 * Math.sqrt(v)}
            />
          )),
        )}
        <circle className="pxStar" cx={star[0] + 0.5} cy={y(star[1])} r={0.7} />
        {dip && (
          <path
            className="pxDip"
            d={`M${dip[0] + 0.1} ${y(dip[1]) - 0.4}l.8 .8m0-.8l-.8 .8`}
          />
        )}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function Pixels() {
  const [data, set] = useState<Trials>(),
    [wide, setWide] = useState<Report>(),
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
    load("trials")
      .then(set)
      .catch(() => !ctrl.signal.aborted && fail(true));
    // The daily counts are an extra. The section works without them.
    load("wide")
      .then(setWide)
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  const title = t(
    "A queda vem mesmo desta estrela?",
    "Does the dip really come from this star?",
  );
  if (!data)
    return (
      <section id="pixels" className="deep proof">
        <h2>{title}</h2>
        <p role="status">
          {failed
            ? t(
                "Não foi possível carregar os testes. Recarregue a página.",
                "Could not load the tests. Reload the page.",
              )
            : t("Carregando os testes…", "Loading the tests…")}
        </p>
      </section>
    );
  const { groups, size, odds, examples } = data;
  const daily = (key: Place) =>
    wide
      ? (wide.totals.short.pixels?.[key] ?? 0) +
        (wide.totals.faint.pixels?.[key] ?? 0)
      : 0;
  const examined = daily("star") + daily("other") + daily("unsure");
  return (
    <section id="pixels" className="deep proof">
      <small>
        <i className="spectrum" />{" "}
        {t("Etapa 24 · Checagem nos pixels", "Stage 24 · Pixel check")}
      </small>
      <div className="row">
        <h2>{title}</h2>
        <a href="?codigo=24">{t("Código da etapa 24 ↗", "Stage 24 code ↗")}</a>
      </div>
      <p>
        {t(
          "Um pixel do TESS cobre uma área grande do céu, e várias estrelas podem cair nele. Se uma vizinha perde brilho, a queda aparece na estrela errada. Por isso comparamos a imagem de antes e depois com a imagem durante a queda. O que sobra é só a luz que sumiu, e o lugar dela mostra a origem.",
          "One TESS pixel covers a large area of the sky, and several stars can fall in it. If a neighbor loses brightness, the dip shows up on the wrong star. So we compare the image before and after with the image during the dip. What remains is only the light that was lost, and its place shows the origin.",
        )}
      </p>
      <div className="pxPairs">
        {examples.map((e) => (
          <div key={e.group}>
            <h3>{titles[e.group]}</h3>
            <p>
              {e.name} · {t("setor", "sector")} {e.sector}
            </p>
            <div>
              <Cut
                image={e.outside}
                star={e.star}
                label={t("Fora da queda", "Outside the dip")}
              />
              <Cut
                image={e.lost}
                star={e.star}
                dip={e.dip}
                label={t("Luz que sumiu", "Light that was lost")}
              />
            </div>
          </div>
        ))}
      </div>
      <p>
        {t(
          "O círculo marca a estrela e o X marca o centro da luz que sumiu. No planeta, os dois coincidem. No alarme falso, a luz some em outro lugar.",
          "The circle marks the star and the X marks the center of the lost light. For the planet, they match. For the false alarm, the light is lost somewhere else.",
        )}
      </p>
      <h3>
        {t("Quanto essa checagem acerta", "How often this check is right")}
      </h3>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">{t("Resultado", "Result")}</th>
              <th scope="col">
                {t("Planetas confirmados", "Confirmed planets")}
              </th>
              <th scope="col">{t("Alarmes falsos", "False alarms")}</th>
            </tr>
          </thead>
          <tbody>
            {places.map(([key, label]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                {(["planet", "false"] as const).map((g) => (
                  <td key={g}>
                    {fmt(groups[g][key])} (
                    {share(groups[g][key], groups[g].stars)})
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          "Muitos alarmes falsos passam, porque a queda sai mesmo da estrela, mas quem a causa é outra estrela girando em volta dela. É para esses casos que existem as próximas checagens.",
          "Many false alarms pass, because the dip does come from the star, but what causes it is another star orbiting it. The next checks exist for those cases.",
        )}
      </p>
      <div className="pfKnown">
        {size && (
          <div>
            <span>{t("Tamanho do objeto", "Size of the object")}</span>
            <strong>
              {fmt(size.low)}–{fmt(size.high)}×
            </strong>
            <div>
              {t(
                `do tamanho publicado, em 90% de ${fmt(size.stars)} planetas confirmados`,
                `the published size, in 90% of ${fmt(size.stars)} confirmed planets`,
              )}
            </div>
          </div>
        )}
        {(["planet", "false"] as const).map((g) => (
          <div key={g}>
            <span>
              {g === "planet"
                ? t(
                    "Planetas com chance baixa de engano",
                    "Planets with a low chance of a mistake",
                  )
                : t(
                    "Alarmes falsos com chance baixa de engano",
                    "False alarms with a low chance of a mistake",
                  )}
            </span>
            <strong>
              {t(
                `${fmt(odds[g].likely)} de ${fmt(odds[g].stars)}`,
                `${fmt(odds[g].likely)} of ${fmt(odds[g].stars)}`,
              )}
            </strong>
            <div>
              {t(
                `Abaixo de 50% no TRICERATOPS. Abaixo de 1,5%: ${fmt(odds[g].valid)}`,
                `Below 50% in TRICERATOPS. Below 1.5%: ${fmt(odds[g].valid)}`,
              )}
            </div>
          </div>
        ))}
      </div>
      <p>
        {examined
          ? t(
              `Na busca diária, ${fmt(examined)} sinais já passaram pelos pixels. A luz sumiu na própria estrela em ${fmt(daily("star"))}, em uma vizinha em ${fmt(daily("other"))}, e ${fmt(daily("unsure"))} ficaram sem resposta.`,
              `In the daily search, ${fmt(examined)} signals have gone through the pixels. The light was lost on the star itself in ${fmt(daily("star"))}, on a neighbor in ${fmt(daily("other"))}, and ${fmt(daily("unsure"))} had no answer.`,
            )
          : t(
              "A busca diária passa a usar esta checagem na próxima rodada.",
              "The daily search starts using this check in the next run.",
            )}
      </p>
      <details>
        <summary>
          {t("Limites destas checagens", "Limits of these checks")}
        </summary>
        <p>
          {t(
            "Uma vizinha a menos de meio pixel não é separada. Estrelas muito brilhantes transbordam na câmera e ficam sem resposta. O tamanho supõe órbita circular e usa o raio da estrela no catálogo do TESS.",
            "A neighbor closer than half a pixel cannot be told apart. Very bright stars overflow in the camera and get no answer. The size assumes a circular orbit and uses the star's radius from the TESS catalog.",
          )}
        </p>
        <p>
          {t(
            "A chance de engano vem do programa publicado TRICERATOPS. Estudos pedem menos de 1,5% para validar um planeta, e em geral isso exige também imagens de telescópios maiores. Nenhuma dessas checagens confirma um planeta sozinha.",
            "The chance of a mistake comes from the published program TRICERATOPS. Studies ask for less than 1.5% to validate a planet, and that usually also takes images from larger telescopes. None of these checks confirms a planet on its own.",
          )}
        </p>
        <a href="./research/watch/trials.json" download>
          {t("Baixar os testes", "Download the tests")}
        </a>
      </details>
    </section>
  );
}
