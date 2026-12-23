import { locale, t } from "./i18n";
import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./deep.css";

const source = "./research/deep.json";
const labels = {
  RF: "Extra Trees",
  M2: t("CNN real", "Real CNN"),
  M3: t("CNN híbrida", "Hybrid CNN"),
  residual: t("CNN residual", "Residual CNN"),
  multiscale: t("CNN multiescala", "Multiscale CNN"),
} as const;
type Model = keyof typeof labels;
type Counts = {
  tp: number;
  fp: number;
  topAccepted: number;
  topFalse: number;
  wrongPeak: number;
};
type Group = {
  n: number;
  positive: number;
  matched: number;
  positiveMatched: number;
  models: Record<Model, Counts>;
};
type Report = {
  train: string[];
  validation: string[];
  kepler: Group;
  tess: Group;
  thresholds: Record<string, number>;
  validationMetrics: Record<string, Counts>;
};
const pct = (x: number, n: number) =>
  n
    ? (x / n).toLocaleString(locale, {
        style: "percent",
        maximumFractionDigits: 1,
      })
    : "—";

export function Deep() {
  const [data, set] = useState<Report>(),
    [error, fail] = useState(false),
    [mission, select] = useState<"kepler" | "tess">("kepler"),
    [linked, match] = useState(false);
  useEffect(() => {
    fetch(source)
      .then((r) => r.json())
      .then((d) => {
        if (d?.protocol !== "16.1") throw Error();
        set(d);
      })
      .catch(() => fail(true));
  }, []);
  const group = data?.[mission];
  const total = (linked ? group?.positiveMatched : group?.positive) ?? 0;
  return (
    <section id="redes" className="deep">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 16 · Aprendizado profundo
          </>,
          <>
            <i className="spectrum" /> Stage 16 · Deep learning
          </>,
        )}
      </small>
      <div className="row">
        <h2>
          {t("O que as redes recuperam?", "What do the networks recover?")}
        </h2>
        <a href="#rotina">
          {t("Análises automáticas ↓", "Automatic analyses ↓")}
        </a>
        <a href="?codigo=16">{t("Método e código ↗", "Method and code ↗")}</a>
      </div>
      {data && group ? (
        <>
          <p>
            {t(
              "Uma estrela pode ter vários sinais. Será que a rede reconhece o trânsito certo? Comparamos duas novas redes com três modelos da etapa 3 nas mesmas estrelas.",
              "A star can have several signals. Does the network recognize the right transit? We compared two new networks with three models from stage 3 on the same stars.",
            )}
          </p>
          <div className="deepcontrols">
            {(["kepler", "tess"] as const).map((m) => (
              <button
                key={m}
                aria-pressed={mission === m}
                onClick={() => select(m)}
              >
                {m === "kepler" ? "Kepler" : "TESS"}
              </button>
            ))}
            <select
              aria-label={t("Teste das redes", "Network test")}
              value={linked ? "match" : "blind"}
              onChange={(e) => match(e.target.value === "match")}
            >
              <option value="blind">
                {t("Busca completa", "Full search")}
              </option>
              <option value="match">
                {t("Eventos associados", "Matched events")}
              </option>
            </select>
          </div>
          <p role="status">
            {t(
              <>
                {linked
                  ? "Avaliamos os " +
                    group.matched +
                    " eventos associados ao catálogo entre os cinco maiores picos."
                  : "Usamos somente o pico mais forte de cada uma das " +
                    group.n +
                    " estrelas."}{" "}
                Há {total} trânsitos planetários de referência.{" "}
                {mission === "tess" &&
                  "Teste externo no setor 1 do TESS, sem reajuste."}
              </>,
              <>
                {linked
                  ? "We evaluated the " +
                    group.matched +
                    " events matched to the catalog among the five largest peaks."
                  : "We used only the strongest peak of each of the " +
                    group.n +
                    " stars."}{" "}
                There are {total} reference planet transits.{" "}
                {mission === "tess" &&
                  "External test on TESS sector 1, without refitting."}
              </>,
            )}
          </p>
          <div className={linked ? "deepgrid associated" : "deepgrid"}>
            <div className="deephead">
              <span>{t("Modelo", "Model")}</span>
              <Term k="recovery">{t("Recuperados", "Recovered")}</Term>
              <Term k="sensitivity16">{t("Sensibilidade", "Sensitivity")}</Term>
              <Term k="precision">{t("Precisão", "Precision")}</Term>
              <Term k="false16">
                {t("Falsos positivos", "False positives")}
              </Term>
              {!linked && (
                <Term k="wrong16">{t("Pico errado", "Wrong peak")}</Term>
              )}
            </div>
            {(Object.keys(labels) as Model[]).map((id) => {
              const m = group.models[id],
                tp = linked ? m.tp : m.topAccepted,
                fp = linked ? m.fp : m.topFalse,
                wrong = linked ? 0 : m.wrongPeak;
              return (
                <div key={id} className="deepmodel" data-model={id}>
                  <span>
                    {id === "residual" || id === "multiscale" ? (
                      <Term k={id}>{labels[id]}</Term>
                    ) : (
                      labels[id]
                    )}
                  </span>
                  <span className="deepbar">
                    {t(
                      <>
                        {tp} de {total}
                        <span>
                          <span style={{ width: (100 * tp) / total + "%" }} />
                        </span>
                      </>,
                      <>
                        {tp} of {total}{" "}
                        <span>
                          <span style={{ width: (100 * tp) / total + "%" }} />
                        </span>
                      </>,
                    )}
                  </span>
                  <span>
                    <small>
                      <Term k="sensitivity16">
                        {t("Sensibilidade", "Sensitivity")}
                      </Term>
                    </small>
                    {pct(tp, total)}
                  </span>
                  <span>
                    <small>
                      <Term k="precision">{t("Precisão", "Precision")}</Term>
                    </small>
                    {pct(tp, tp + fp + wrong)}{" "}
                    {tp + fp + wrong > 0 && (
                      <span className="acceptcount">
                        ({tp}/{tp + fp + wrong})
                      </span>
                    )}
                  </span>
                  <span>
                    <small>
                      <Term k="false16">
                        {t("Falsos positivos", "False positives")}
                      </Term>
                    </small>
                    {fp}
                  </span>
                  {!linked && (
                    <span>
                      <small>
                        <Term k="wrong16">
                          {t("Pico errado", "Wrong peak")}
                        </Term>
                      </small>
                      {wrong}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <p>
            {linked
              ? t(
                  "O traço indica que o modelo não aceitou nenhum evento.",
                  "A dash means the model accepted no events.",
                )
              : t(
                  "A precisão conta os acertos entre todos os sinais aceitos, inclusive os de pico errado. Um pico errado ocorre quando a estrela tem um planeta conhecido, mas o sinal escolhido não corresponde a ele.",
                  "Precision counts correct answers among all accepted signals, including wrong peaks. A wrong peak happens when the star has a known planet but the chosen signal does not match it.",
                )}
          </p>
          <aside>
            <small>{t("Decisão experimental", "Experimental decision")}</small>
            <p>
              {t(
                "O monitor continua com os modelos anteriores. No Kepler, cada nova rede recuperou 1 de 28 trânsitos na busca completa. A CNN real recuperou 4. As amostras são pequenas e não permitem generalizar o desempenho para todo o céu.",
                "The monitor keeps the earlier models. On Kepler, each new network recovered 1 of 28 transits in the full search. The real CNN recovered 4. The samples are small and do not allow the performance to be generalized to the whole sky.",
              )}
            </p>
          </aside>
          <details>
            <summary>
              {t(
                "Como as redes aprenderam e onde falharam",
                "How the networks learned and where they failed",
              )}
            </summary>
            <p>
              {t(
                <>
                  As duas redes novas estudaram {data.train.length} eventos
                  reais do Kepler. Cada uma treinou três vezes. Usamos a média
                  das pontuações e ajustamos o limite em outros{" "}
                  {data.validation.length} eventos, permitindo até 10% de falsos
                  positivos entre os negativos da validação.
                </>,
                <>
                  The two new networks studied {data.train.length} real Kepler
                  events. Each was trained three times. We use the average of
                  the scores and set the threshold on another{" "}
                  {data.validation.length} events, allowing up to 10% false
                  positives among the validation negatives.
                </>,
              )}
            </p>
            <p>
              {t(
                "Com esse limite, cada nova rede aceitou 1 dos 15 falsos positivos e nenhum dos 15 planetas da validação. O corte foi mantido no teste. Os resultados medem um experimento com baixa sensibilidade. A CNN híbrida de referência também usou exemplos simulados no treino.",
                "At this threshold, each new network accepted 1 of the 15 false positives and none of the 15 planets in validation. The cutoff was kept in the test. The results measure an experiment with low sensitivity. The reference hybrid CNN also used simulated examples in training.",
              )}
            </p>
            {Object.entries(data.thresholds).map(([k, v]) => (
              <p key={k}>
                {t(
                  <>
                    {labels[k as Model]} · limite{" "}
                    {v.toLocaleString(locale, { maximumFractionDigits: 5 })}
                  </>,
                  <>
                    {labels[k as Model]} · threshold{" "}
                    {v.toLocaleString(locale, { maximumFractionDigits: 5 })}
                  </>,
                )}
              </p>
            ))}
            <p>
              {t(
                "Os resultados anteriores deste conjunto já eram públicos. Uma nova amostra independente será necessária para confirmar qualquer avanço.",
                "Earlier results on this set were already public. A new independent sample will be needed to confirm any progress.",
              )}
            </p>
          </details>
          <p>
            <a href={source} download>
              {t("Baixar resultados por estrela", "Download results by star")}
            </a>{" "}
            ·{" "}
            <a href="https://github.com/YUCAVALCANTE/project-asteria/tree/main/experiments/deep16">
              {t("Pesos das redes ↗", "Network weights ↗")}
            </a>{" "}
            ·{" "}
            <a href="#validacao">
              {t("Rever a etapa 3 ↑", "Review stage 3 ↑")}
            </a>
          </p>
        </>
      ) : (
        <p role="status">
          {error
            ? t(
                "Não foi possível carregar o estudo. Recarregue a página.",
                "Could not load the study. Reload the page.",
              )
            : t("Lendo resultados…", "Reading results…")}
        </p>
      )}
    </section>
  );
}
