import { useEffect, useState } from "react";
import { Term } from "./Help";
import "./deep.css";

const source = "./research/deep.json";
const labels = {
  RF: "Extra Trees",
  M2: "CNN real",
  M3: "CNN híbrida",
  residual: "CNN residual",
  multiscale: "CNN multiescala",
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
    ? (x / n).toLocaleString("pt-BR", {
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
        <i className="spectrum" /> Etapa 16 · Aprendizado profundo
      </small>
      <div className="row">
        <h2>O que as redes recuperam?</h2>
        <a href="#rotina">Análises automáticas ↓</a>
        <a href="./?codigo=16">Método e código ↗</a>
      </div>
      {data && group ? (
        <>
          <p>
            Uma estrela pode ter vários sinais. Será que a rede reconhece o
            trânsito certo? Comparamos duas novas redes com três modelos da
            etapa 3 nas mesmas estrelas.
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
              aria-label="Teste das redes"
              value={linked ? "match" : "blind"}
              onChange={(e) => match(e.target.value === "match")}
            >
              <option value="blind">Busca completa</option>
              <option value="match">Eventos associados</option>
            </select>
          </div>
          <p role="status">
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
          </p>
          <div className={linked ? "deepgrid associated" : "deepgrid"}>
            <div className="deephead">
              <span>Modelo</span>
              <Term k="recovery">Recuperados</Term>
              <Term k="sensitivity16">Sensibilidade</Term>
              <Term k="precision">Precisão</Term>
              <Term k="false16">Falsos positivos</Term>
              {!linked && <Term k="wrong16">Pico errado</Term>}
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
                    {tp} de {total}
                    <span>
                      <span style={{ width: (100 * tp) / total + "%" }} />
                    </span>
                  </span>
                  <span>
                    <small>
                      <Term k="sensitivity16">Sensibilidade</Term>
                    </small>
                    {pct(tp, total)}
                  </span>
                  <span>
                    <small>
                      <Term k="precision">Precisão</Term>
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
                      <Term k="false16">Falsos positivos</Term>
                    </small>
                    {fp}
                  </span>
                  {!linked && (
                    <span>
                      <small>
                        <Term k="wrong16">Pico errado</Term>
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
              ? "O traço indica que o modelo não aceitou nenhum evento."
              : "A precisão conta os acertos entre todos os sinais aceitos, inclusive os de pico errado. Um pico errado ocorre quando a estrela tem um planeta conhecido, mas o sinal escolhido não corresponde a ele."}
          </p>
          <aside>
            <small>Decisão experimental</small>
            <p>
              O monitor continua com os modelos anteriores. No Kepler, cada nova
              rede recuperou 1 de 28 trânsitos na busca completa. A CNN real
              recuperou 4. As amostras são pequenas e não permitem generalizar o
              desempenho para todo o céu.
            </p>
          </aside>
          <details>
            <summary>Como as redes aprenderam e onde falharam</summary>
            <p>
              As duas redes novas estudaram {data.train.length} eventos reais do
              Kepler. Cada uma treinou três vezes. Usamos a média das pontuações
              e ajustamos o limite em outros {data.validation.length} eventos,
              permitindo até 10% de falsos positivos entre os negativos da
              validação.
            </p>
            <p>
              Com esse limite, cada nova rede aceitou 1 dos 15 falsos positivos
              e nenhum dos 15 planetas da validação. O corte foi mantido no
              teste. Os resultados medem um experimento com baixa sensibilidade.
              A CNN híbrida de referência também usou exemplos simulados no
              treino.
            </p>
            {Object.entries(data.thresholds).map(([k, v]) => (
              <p key={k}>
                {labels[k as Model]} · limite{" "}
                {v.toLocaleString("pt-BR", { maximumFractionDigits: 5 })}
              </p>
            ))}
            <p>
              Os resultados anteriores deste conjunto já eram públicos. Uma nova
              amostra independente será necessária para confirmar qualquer
              avanço.
            </p>
          </details>
          <p>
            <a href={source} download>
              Baixar resultados por estrela
            </a>{" "}
            ·{" "}
            <a href="https://github.com/YUCAVALCANTE/project-asteria/tree/main/experiments/deep16">
              Pesos das redes ↗
            </a>{" "}
            · <a href="#validacao">Rever a etapa 3 ↑</a>
          </p>
        </>
      ) : (
        <p role="status">
          {error
            ? "Não foi possível carregar o estudo. Recarregue a página."
            : "Lendo resultados…"}
        </p>
      )}
    </section>
  );
}
