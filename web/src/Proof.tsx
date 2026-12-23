import { locale, t } from "./i18n";
import { useEffect, useState } from "react";
import "./deep.css";
import "./proof.css";

type Tally = Record<
  "n" | "covered" | "found" | "first" | "review" | "strong",
  number
>;
type Cell = {
  size: [number, number];
  period: [number, number];
  all: Tally;
  quiet: Tally;
};
type Recovery = {
  protocol: string;
  at: string;
  stars: number;
  total: Tally;
  cells: Cell[];
  blank: { stars: number; curves: number; review: number; strong: number };
};
type Group = Record<"n" | "found" | "two" | "review" | "strong", number>;
type Known = {
  protocol: string;
  at: string;
  summary: Record<"planet" | "false" | "open", Group>;
};
type Scores = { ap: number; tp: number; fp: number; tn: number; fn: number };
type Learning = {
  protocol: string;
  current: string;
  history: {
    at: string;
    version: string;
    counts: Record<"train" | "test", number>;
    stars: Record<"train" | "test", number>;
    test: Record<"candidate" | "strong" | "current", Scores>;
    promoted: boolean;
  }[];
};

const base = "./research/watch/";
const views = [
  ["found", t("Achou o sinal", "Found the signal")],
  ["review", t("Mandaria e-mail", "Would send an email")],
] as const;
const fmt = (v: number) => v.toLocaleString(locale);
const range = ([a, b]: [number, number]) =>
  t(`${fmt(a)} a ${fmt(b)}`, `${fmt(a)} to ${fmt(b)}`);
const percent = (k: number, n: number) => (n ? Math.round((100 * k) / n) : 0);
// One hue from light to dark. Ink flips where white becomes the readable choice.
const shade = (v: number) => `color-mix(in oklab, #06365f ${v}%, #eef3f4)`;

export function Proof() {
  const [data, set] = useState<[Recovery, Known, Learning]>(),
    [failed, fail] = useState(false),
    [gate, show] = useState<"found" | "review">("found"),
    [stars, filter] = useState<"all" | "quiet">("all"),
    [picked, pick] = useState(12);
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all(
      ["recovery", "benchmark-summary", "learning"].map((name) =>
        fetch(base + name + ".json", { signal: ctrl.signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        }),
      ),
    )
      .then((d) => set(d as [Recovery, Known, Learning]))
      .catch(() => !ctrl.signal.aborted && fail(true));
    return () => ctrl.abort();
  }, []);
  if (!data)
    return (
      <section id="prova" className="deep proof">
        <h2>{t("O que o Asteria consegue achar", "What Asteria can find")}</h2>
        <p role="status">
          {failed
            ? t(
                "Não foi possível carregar o teste. Recarregue a página.",
                "Could not load the test. Reload the page.",
              )
            : t("Carregando o teste…", "Loading the test…")}
        </p>
      </section>
    );
  const [hidden, known, learning] = data;
  const sizes = [...new Set(hidden.cells.map((c) => c.size[0]))];
  const columns = hidden.cells.filter((c) => c.size[0] === sizes[0]);
  const cell = hidden.cells[picked],
    chosen = cell[stars];
  const last = learning.history.at(-1)!;
  return (
    <section id="prova" className="deep proof">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 22 · Prova da busca
          </>,
          <>
            <i className="spectrum" /> Stage 22 · Testing the search
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("O que o Asteria consegue achar", "What Asteria can find")}</h2>
        <a href="?codigo=22">{t("Código da etapa 22 ↗", "Stage 22 code ↗")}</a>
      </div>
      <p>
        {t(
          <>
            Escondemos {fmt(hidden.total.n)} planetas simulados em curvas reais
            de {hidden.stars} estrelas do TESS e rodamos a mesma busca do
            monitor, sem dar nenhuma pista. Cada quadro mostra quantos ela
            encontrou.
          </>,
          <>
            We hid {fmt(hidden.total.n)} simulated planets in real curves of{" "}
            {hidden.stars} TESS stars and ran the same search the monitor uses,
            without giving any hints. Each square shows how many it found.
          </>,
        )}
      </p>
      <div className="pfControls">
        <div role="group" aria-label={t("Resultado", "Result")}>
          {views.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={gate === key}
              onClick={() => show(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t("Estrelas", "Stars")}>
          {(
            [
              ["all", t("Todas as estrelas", "All stars")],
              ["quiet", t("Só as mais calmas", "Only the quietest")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={stars === key}
              onClick={() => filter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="pfScroll">
        <table className="pfMap">
          <caption>
            {t(
              <>
                Planetas simulados{" "}
                {gate === "found" ? "encontrados" : "avisados"}, em %
              </>,
              <>
                Simulated planets {gate === "found" ? "found" : "reported"}, in
                %
              </>,
            )}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t("Tamanho (Terras)", "Size (Earths)")}</th>
              {columns.map((c) => (
                <th scope="col" key={c.period[0]}>
                  {t(<>{range(c.period)} dias</>, <>{range(c.period)} days</>)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...sizes].reverse().map((s) => {
              const row = hidden.cells
                .map((c, i) => [c, i] as const)
                .filter(([c]) => c.size[0] === s);
              return (
                <tr key={s}>
                  <th scope="row">{range(row[0][0].size)}</th>
                  {row.map(([c, i]) => {
                    const v = percent(c[stars][gate], c[stars].n);
                    return (
                      <td key={i}>
                        <button
                          aria-pressed={picked === i}
                          aria-label={t(
                            `${range(c.size)} Terras, ${range(c.period)} dias: ${v}%`,
                            `${range(c.size)} Earths, ${range(c.period)} days: ${v}%`,
                          )}
                          style={{
                            background: shade(v),
                            color: v > 48 ? "#fff" : "#161823",
                          }}
                          onClick={() => pick(i)}
                          onMouseEnter={() => pick(i)}
                          onFocus={() => pick(i)}
                        >
                          {v}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="pfDetail" aria-live="polite">
        {t(
          <>
            <strong>
              {range(cell.size)} Terras, órbita de {range(cell.period)} dias.
            </strong>{" "}
            De {chosen.n} planetas, {chosen.covered} passaram na frente da
            estrela pelo menos três vezes no setor. A busca achou {chosen.found}
            , e {chosen.review} gerariam e-mail com dois setores (
            {chosen.strong} como sinal forte).
          </>,
          <>
            <strong>
              {range(cell.size)} Earths, orbit of {range(cell.period)} days.
            </strong>{" "}
            Of {chosen.n} planets, {chosen.covered} passed in front of the star
            at least three times in the sector. The search found {chosen.found},
            and {chosen.review} would trigger an email with two sectors (
            {chosen.strong} as a strong signal).
          </>,
        )}
      </p>
      <p>
        {t(
          <>
            Sem nenhum planeta escondido, {hidden.blank.review} das{" "}
            {hidden.blank.stars} estrelas gerariam um e-mail para revisar e{" "}
            {hidden.blank.strong} como sinal forte. O tamanho vale para uma
            estrela como o Sol. Em estrelas menores, o mesmo planeta aparece com
            mais facilidade.
          </>,
          <>
            With no hidden planet, {hidden.blank.review} of the{" "}
            {hidden.blank.stars} stars would trigger an email for review and{" "}
            {hidden.blank.strong} as a strong signal. The size applies to a star
            like the Sun. Around smaller stars, the same planet is easier to
            see.
          </>,
        )}
      </p>
      <h3>{t("E os planetas de verdade?", "What about real planets?")}</h3>
      <p>
        {t(
          "Repetimos o teste com candidatos que o TESS já publicou. O Asteria recebe só a luz da estrela e não sabe o período nem a resposta.",
          "We repeat the test with candidates TESS has already published. Asteria receives only the light of the star and knows neither the period nor the answer.",
        )}
      </p>
      <div className="pfKnown">
        {(
          [
            ["planet", t("Planetas confirmados", "Confirmed planets")],
            ["open", t("Candidatos em análise", "Candidates under study")],
            [
              "false",
              t(
                "Alarmes falsos já descartados",
                "False alarms already ruled out",
              ),
            ],
          ] as const
        ).map(([key, label]) => {
          const g = known.summary[key];
          return (
            <div key={key}>
              <span>{label}</span>
              <strong>{percent(g.found, g.n)}%</strong>
              <div>
                {t(
                  <>
                    {fmt(g.found)} de {fmt(g.n)} encontrados
                  </>,
                  <>
                    {fmt(g.found)} of {fmt(g.n)} found
                  </>,
                )}
              </div>
              <div>
                {t(
                  <>
                    {fmt(g.review)} de {fmt(g.two)} gerariam e-mail, {g.strong}{" "}
                    como sinal forte
                  </>,
                  <>
                    {fmt(g.review)} of {fmt(g.two)} would trigger an email,{" "}
                    {g.strong} as a strong signal
                  </>,
                )}
              </div>
            </div>
          );
        })}
      </div>
      <h3>
        {t("A IA que aprende todo mês", "The AI that learns every month")}
      </h3>
      <p>
        {t(
          "O treino usa planetas confirmados e alarmes falsos descartados por astrônomos, nunca os palpites do próprio Asteria. O teste usa estrelas que o modelo não viu. A precisão média vai de 0 a 1 e mede se os planetas recebem notas maiores que os alarmes falsos. O modelo novo só entra em uso se for melhor nela.",
          "Training uses confirmed planets and false alarms ruled out by astronomers, never the guesses of Asteria itself. The test uses stars the model has not seen. Average precision goes from 0 to 1 and measures whether planets score higher than false alarms. A new model is adopted only if it does better on it.",
        )}
      </p>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">{t("No último teste", "In the last test")}</th>
              <th scope="col">{t("Planetas aceitos", "Planets accepted")}</th>
              <th scope="col">
                {t("Alarmes falsos aceitos", "False alarms accepted")}
              </th>
              <th scope="col">{t("Precisão média", "Average precision")}</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                [
                  t("Modelo que estava em uso", "Model previously in use"),
                  last.test.current,
                ],
                [
                  t("Modelo novo, para revisar", "New model, for review"),
                  last.test.candidate,
                ],
                [
                  t("Modelo novo, sinal forte", "New model, strong signal"),
                  last.test.strong,
                ],
              ] as const
            ).map(([label, s]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>
                  {t(
                    <>
                      {s.tp} de {s.tp + s.fn}
                    </>,
                    <>
                      {s.tp} of {s.tp + s.fn}
                    </>,
                  )}
                </td>
                <td>
                  {t(
                    <>
                      {s.fp} de {s.fp + s.tn}
                    </>,
                    <>
                      {s.fp} of {s.fp + s.tn}
                    </>,
                  )}
                </td>
                <td>
                  {s.ap.toLocaleString(locale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          <>
            <strong>
              {last.promoted
                ? "O modelo novo foi melhor e entrou em uso."
                : "O modelo em uso continua o mesmo."}
            </strong>{" "}
            Treino com {fmt(last.stars.train)} estrelas e teste com{" "}
            {fmt(last.stars.test)}, em{" "}
            {new Date(last.at).toLocaleDateString(locale)}.
          </>,
          <>
            <strong>
              {last.promoted
                ? "The new model did better and is now in use."
                : "The model in use stays the same."}
            </strong>{" "}
            Trained on {fmt(last.stars.train)} stars and tested on{" "}
            {fmt(last.stars.test)}, on{" "}
            {new Date(last.at).toLocaleDateString(locale)}.
          </>,
        )}
      </p>
      <details>
        <summary>{t("Limites deste teste", "Limits of this test")}</summary>
        <p>
          {t(
            "O planeta simulado entra na curva já tratada pela NASA, então o teste não mede perdas anteriores a essa etapa. A órbita é circular e o disco da estrela tem brilho uniforme. A chance de o planeta cruzar a estrela vista daqui não entra na conta.",
            "The simulated planet goes into a curve already processed by NASA, so the test does not measure losses before that step. The orbit is circular and the disk of the star has uniform brightness. The chance of the planet crossing the star as seen from here is not included.",
          )}
        </p>
        <p>
          {t(
            "A conta de e-mails usa só estrelas com dois setores. Nos planetas confirmados e nos alarmes falsos, usa apenas as que ficaram fora do treino.",
            "The email count uses only stars with two sectors. For confirmed planets and false alarms, it uses only those left out of training.",
          )}
        </p>
        <p>
          {t(
            "Os candidatos conhecidos já tinham sido achados por outros programas em dados do TESS. Por isso, a taxa deles não representa planetas que ninguém viu.",
            "The known candidates had already been found by other programs in TESS data. So their rate does not represent planets nobody has seen.",
          )}
        </p>
        <a href={base + "recovery.json"} download>
          {t(
            "Baixar o teste com planetas simulados",
            "Download the test with simulated planets",
          )}
        </a>
      </details>
    </section>
  );
}
