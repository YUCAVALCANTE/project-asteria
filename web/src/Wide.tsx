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
    Counts & { sectors: number; mirror: Levels; controls: [number, number] }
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

const fmt = (v: number) => v.toLocaleString("pt-BR");
const names: Record<Source, string> = {
  short: "Curvas de 2 minutos",
  faint: "Estrelas mais fracas",
};
const steps = [
  ["review", "Queda repetida em dois setores, ainda com dúvida"],
  ["slow", "Período longo, unindo setores vizinhos"],
  ["lone", "Uma única queda isolada"],
  ["strong", "Sinal forte, em todas as checagens"],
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
        <h2>A busca em milhares de estrelas</h2>
        <p role="status">
          {failed
            ? "Não foi possível carregar a busca. Recarregue a página."
            : "Carregando a busca…"}
        </p>
      </section>
    );
  if (!data.batches.length)
    return (
      <section id="ampla" className="deep proof">
        <h2>A busca em milhares de estrelas</h2>
        <p>
          A primeira rodada está em andamento. Os números aparecem aqui assim
          que ela terminar.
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
        <i className="spectrum" /> Etapa 23 · Busca ampla
      </small>
      <div className="row">
        <h2>A busca em milhares de estrelas</h2>
        <a href="./?codigo=23">Código da etapa 23 ↗</a>
      </div>
      <p>
        Todo dia, o Asteria sorteia até 1.000 estrelas de um setor do TESS que
        ainda não estão em nenhuma lista de candidatos. Um setor novo passa na
        frente. A busca procura quedas que se repetem, períodos longos e quedas
        únicas.
      </p>
      <div className="pfKnown">
        <div>
          <span>Estrelas examinadas</span>
          <strong>{fmt(sum("stars"))}</strong>
          <div>{fmt(sum("curves"))} curvas de luz</div>
        </div>
        <div>
          <span>Sinais fortes</span>
          <strong>{fmt(sum("strong"))}</strong>
          <div>Reservados até a revisão humana</div>
        </div>
        <div>
          <span>Planetas conhecidos reencontrados</span>
          <strong>
            {fmt(hits)} de {fmt(tests)}
          </strong>
          <div>Um teste sem dar a resposta à busca</div>
        </div>
      </div>
      <div className="pfScroll">
        <table className="pfTable">
          <thead>
            <tr>
              <th scope="col">O que a busca achou</th>
              <th scope="col">{names.short}</th>
              <th scope="col">{names.faint}</th>
              <th scope="col">Curvas invertidas</th>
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
        Na última coluna, repetimos a busca com as mesmas curvas de cabeça para
        baixo, onde nenhum planeta pode aparecer. Ela mostra quantos avisos
        surgem por acaso. Se os números forem parecidos, a maioria dos sinais
        daquela linha deve ser falsa.
      </p>
      <p>
        O site mostra só as contagens. O nome da estrela de um sinal inédito
        fica reservado até alguém revisar.
      </p>
      <details>
        <summary>Setores já examinados</summary>
        <div className="pfScroll">
          <table className="pfTable">
            <thead>
              <tr>
                <th scope="col">Setor</th>
                <th scope="col">Dados</th>
                <th scope="col">Estrelas</th>
                <th scope="col">Magnitude típica</th>
                <th scope="col">Minutos</th>
              </tr>
            </thead>
            <tbody>
              {[...data.batches].reverse().map((b) => (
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
        <summary>Limites desta busca</summary>
        <p>
          O sorteio usa só estrelas observadas em pelo menos dois setores,
          porque uma queda precisa se repetir para ser confirmada. A busca ainda
          não olha os pixels, então a queda pode vir de uma estrela vizinha.
        </p>
        <p>
          O tamanho do objeto depende do raio da estrela no catálogo do TESS.
          Objetos com mais de 22 vezes o raio da Terra saem da conta, porque
          costumam ser estrelas.
        </p>
        <a href="./research/watch/wide.json" download>
          Baixar as contagens
        </a>
      </details>
    </section>
  );
}
