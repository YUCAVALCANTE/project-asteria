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
  ["found", "Achou o sinal"],
  ["review", "Mandaria e-mail"],
] as const;
const fmt = (v: number) => v.toLocaleString("pt-BR");
const range = ([a, b]: [number, number]) => `${fmt(a)} a ${fmt(b)}`;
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
        <h2>O que o Asteria consegue achar</h2>
        <p role="status">
          {failed
            ? "Não foi possível carregar o teste. Recarregue a página."
            : "Carregando o teste…"}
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
        <i className="spectrum" /> Etapa 22 · Prova da busca
      </small>
      <div className="row">
        <h2>O que o Asteria consegue achar</h2>
        <a href="./?codigo=22">Código da etapa 22 ↗</a>
      </div>
      <p>
        Escondemos {fmt(hidden.total.n)} planetas simulados em curvas reais de{" "}
        {hidden.stars} estrelas do TESS e rodamos a mesma busca do monitor, sem
        dar nenhuma pista. Cada quadro mostra quantos ela encontrou.
      </p>
      <div className="pfControls">
        <div role="group" aria-label="Resultado">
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
        <div role="group" aria-label="Estrelas">
          {(
            [
              ["all", "Todas as estrelas"],
              ["quiet", "Só as mais calmas"],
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
            Planetas simulados {gate === "found" ? "encontrados" : "avisados"},
            em %
          </caption>
          <thead>
            <tr>
              <th scope="col">Tamanho (Terras)</th>
              {columns.map((c) => (
                <th scope="col" key={c.period[0]}>
                  {range(c.period)} dias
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
                          aria-label={`${range(c.size)} Terras, ${range(c.period)} dias: ${v}%`}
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
        <strong>
          {range(cell.size)} Terras, órbita de {range(cell.period)} dias.
        </strong>{" "}
        De {chosen.n} planetas, {chosen.covered} passaram na frente da estrela
        pelo menos três vezes no setor. A busca achou {chosen.found}, e{" "}
        {chosen.review} gerariam e-mail com dois setores ({chosen.strong} como
        sinal forte).
      </p>
      <p>
        Sem nenhum planeta escondido, {hidden.blank.review} das{" "}
        {hidden.blank.stars} estrelas gerariam um e-mail para revisar e{" "}
        {hidden.blank.strong} como sinal forte. O tamanho vale para uma estrela
        como o Sol. Em estrelas menores, o mesmo planeta aparece com mais
        facilidade.
      </p>
      <h3>E os planetas de verdade?</h3>
      <p>
        Repetimos o teste com candidatos que o TESS já publicou. O Asteria
        recebe só a luz da estrela e não sabe o período nem a resposta.
      </p>
      <div className="pfKnown">
        {(
          [
            ["planet", "Planetas confirmados"],
            ["open", "Candidatos em análise"],
            ["false", "Alarmes falsos já descartados"],
          ] as const
        ).map(([key, label]) => {
          const g = known.summary[key];
          return (
            <div key={key}>
              <span>{label}</span>
              <strong>{percent(g.found, g.n)}%</strong>
              <div>
                {fmt(g.found)} de {fmt(g.n)} encontrados
              </div>
              <div>
                {fmt(g.review)} de {fmt(g.two)} gerariam e-mail, {g.strong} como
                sinal forte
              </div>
            </div>
          );
        })}
      </div>
      <h3>A IA que aprende todo mês</h3>
      <p>
        O treino usa planetas confirmados e alarmes falsos descartados por
        astrônomos, nunca os palpites do próprio Asteria. O teste usa estrelas
        que o modelo não viu. A precisão média vai de 0 a 1 e mede se os
        planetas recebem notas maiores que os alarmes falsos. O modelo novo só
        entra em uso se for melhor nela.
      </p>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">No último teste</th>
              <th scope="col">Planetas aceitos</th>
              <th scope="col">Alarmes falsos aceitos</th>
              <th scope="col">Precisão média</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Modelo que estava em uso", last.test.current],
                ["Modelo novo, para revisar", last.test.candidate],
                ["Modelo novo, sinal forte", last.test.strong],
              ] as const
            ).map(([label, s]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>
                  {s.tp} de {s.tp + s.fn}
                </td>
                <td>
                  {s.fp} de {s.fp + s.tn}
                </td>
                <td>{s.ap.toFixed(2).replace(".", ",")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <strong>
          {last.promoted
            ? "O modelo novo foi melhor e entrou em uso."
            : "O modelo em uso continua o mesmo."}
        </strong>{" "}
        Treino com {fmt(last.stars.train)} estrelas e teste com{" "}
        {fmt(last.stars.test)}, em{" "}
        {new Date(last.at).toLocaleDateString("pt-BR")}.
      </p>
      <details>
        <summary>Limites deste teste</summary>
        <p>
          O planeta simulado entra na curva já tratada pela NASA, então o teste
          não mede perdas anteriores a essa etapa. A órbita é circular e o disco
          da estrela tem brilho uniforme. A chance de o planeta cruzar a estrela
          vista daqui não entra na conta.
        </p>
        <p>
          A conta de e-mails usa só estrelas com dois setores. Nos planetas
          confirmados e nos alarmes falsos, usa apenas as que ficaram fora do
          treino.
        </p>
        <p>
          Os candidatos conhecidos já tinham sido achados por outros programas
          em dados do TESS. Por isso, a taxa deles não representa planetas que
          ninguém viu.
        </p>
        <a href={base + "recovery.json"} download>
          Baixar o teste com planetas simulados
        </a>
      </details>
    </section>
  );
}
