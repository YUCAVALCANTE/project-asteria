import { useEffect, useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import { Term } from "./Help";
import "./multisector.css";

type Sector = {
  total: number;
  positive: number;
  usable: number;
  median: number | null;
  events: { time: number; points: number; depth: number | null }[];
};
type Result = {
  sectors: Record<string, Sector>;
  score: number | null;
  positive: number;
  usable: number;
};
export type MultiCase = {
  id: string;
  tic: string;
  reference: string;
  initial: number;
  fit: {
    fixed: { period: number; duration: number; epoch: number };
    valid: number;
    grid: number;
    alternative: { period: number; score: number } | null;
    stats: Result;
  };
  test: Result & {
    rank: number | null;
    controls: (number | null)[];
    verdict: string;
  };
  products: {
    sha256: string;
    info: { sector: number; url: string; usable: number; raw_sha256: string };
  }[];
};
type Snapshot = { protocol: string; cases: MultiCase[] };
export function useMulti() {
  const [snapshot, set] = useState<Snapshot>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("./research/multisector/report.json", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d.cases?.length) throw Error();
        set(d);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, []);
  return { snapshot, failed };
}
const fmt = (v: number, d = 5) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: d });
const depth = (v: number | null) =>
  v === null ? "Sem dados" : fmt(v, 2) + " ppm";
function Controls({ test }: { test: MultiCase["test"] }) {
  const vs = test.controls
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const value = test.score;
  if (!vs.length || value === null || test.rank === null)
    return <p>Faltou cobertura para comparar os horários.</p>;
  const count = vs.filter((v) => v < value).length;
  return (
    <div className="controlplot">
      <small>Teste com horários alternativos</small>
      <div className="controlnumber">{fmt(100 * test.rank, 1)}%</div>
      <p>
        A queda nos horários previstos foi maior que em {count} de {vs.length}{" "}
        <Term k="offsets">deslocamentos de horário</Term>.
      </p>
      <svg
        viewBox="0 0 420 77"
        role="img"
        aria-label={
          count + " comparações abaixo da queda medida, em " + vs.length
        }
      >
        {vs.map((v, j) => (
          <circle
            key={j}
            cx={7 + Math.floor(j / 5) * 10.35}
            cy={9 + (j % 5) * 11}
            r="4.15"
            fill={v < value ? "#064cb5" : "#adbace"}
          >
            <title>{depth(v)}</title>
          </circle>
        ))}
        <path d="M414 0V60" stroke="#c52618" strokeWidth="2.5" />
        <text x="414" y="74" textAnchor="end" fontSize="12" fill="#963019">
          Critério de 99%
        </text>
      </svg>
      <p>
        Cada ponto representa outra previsão na mesma curva. Em azul, os
        horários com queda menor. O percentual mede a posição da previsão nessa
        comparação. Ele não indica a chance de existir um planeta.
      </p>
    </div>
  );
}
function Detail({ item }: { item: MultiCase }) {
  const { fit, test, products } = item;
  return (
    <>
      <div className="msresult">
        <div>
          <small>
            TIC {item.tic} · Referência {item.reference}
          </small>
          <h3>{test.verdict}</h3>
          <p>
            Nos setores reservados, o brilho caiu em{" "}
            <strong>
              {test.positive} de {test.usable}
            </strong>{" "}
            janelas utilizáveis. A mediana entre setores foi de{" "}
            <strong>{depth(test.score)}</strong>. Valores negativos indicam
            aumento de brilho.
          </p>
          <p>
            <Term k="period">Período do setor 95</Term> · {fmt(item.initial, 6)}{" "}
            dias
            <br />
            <Term k="refit">Período ajustado</Term> · {fmt(fit.fixed.period, 6)}{" "}
            dias
            <br />
            Variação · {fmt((fit.fixed.period - item.initial) * 1440, 1)}{" "}
            minutos
          </p>
          <p>
            O ajuste usou {fmt(fit.valid)} períodos com cobertura suficiente.{" "}
            {fit.alternative && (
              <>
                Outra contagem de voltas sugere {fmt(fit.alternative.period, 6)}{" "}
                dias. A precisão exibida descreve a grade de busca.
              </>
            )}
          </p>
          <a href={"#investigacao/" + item.id}>
            Dossiê do setor 95 <ArrowUpRight />
          </a>
        </div>
        <Controls test={test} />
      </div>
      <h4>Medições por setor</h4>
      <p>
        Abra uma linha para conferir os horários e o arquivo original. Cada
        setor é um intervalo em que o TESS observou a estrela.
      </p>
      <div className="mscols mslegend">
        <span>Setor</span>
        <Term k="coverage">Janelas úteis</Term>
        <span>Com queda</span>
        <Term k="localDepth">Mediana</Term>
      </div>
      {[fit.stats, test].map((r, index) => (
        <div key={index} className="mslist">
          <small>
            {index
              ? "Teste · Previsão sem reajuste"
              : "Ajuste · Escolha do período"}
          </small>
          {Object.entries(r.sectors).map(([n, s]) => {
            const product = products.find((v) => v.info.sector === Number(n))!;
            return (
              <details key={n}>
                <summary className="mscols">
                  <span>{n}</span>
                  <span>
                    {s.usable} de {s.total}
                  </span>
                  <span>{s.positive}</span>
                  <span>{depth(s.median)}</span>
                </summary>
                <div className="mswindows">
                  <p>
                    {fmt(product.info.usable)} medições válidas ·{" "}
                    <a href={product.info.url}>FITS original no MAST ↗</a>
                  </p>
                  <div className="msdata">
                    <Term k="bjd">Centro (BTJD)</Term>
                    <span>Medições</span>
                    <span>Queda local</span>
                  </div>
                  {s.events.map((e) => (
                    <div className="msdata" key={e.time}>
                      <span>{fmt(e.time)}</span>
                      <span>{e.points}</span>
                      <span>{depth(e.depth)}</span>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      ))}
    </>
  );
}
export function MultiSector({
  snapshot,
  failed,
}: {
  snapshot?: Snapshot;
  failed: boolean;
}) {
  const [tic, choose] = useState("");
  useEffect(() => {
    function jump() {
      if (location.hash.split("/")[0] === "#multissetorial") {
        choose(location.hash.split("/")[1] ?? "");
        document.getElementById("multissetorial")?.scrollIntoView();
      }
    }
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, [snapshot]);
  const list = snapshot?.cases ?? [],
    active = list.find((v) => v.tic === tic) ?? list[0];
  return (
    <section id="multissetorial" className="multisector">
      <small>
        <i className="spectrum" />
        Etapa 08 · TESS / SPOC
      </small>
      <div className="row">
        <h2>Teste entre setores</h2>
        <a
          href="./research/multisector/report.json"
          download="asteria-multissetorial.json"
        >
          <Download />
          Dados dos cinco alvos
        </a>
      </div>
      {failed ? (
        <p role="alert">Relatório indisponível. Recarregue a página.</p>
      ) : !active ? (
        <p>Carregando análise…</p>
      ) : (
        <>
          <p>
            Os cinco sinais tinham períodos diferentes dos encontrados na
            primeira observação. Ajustamos cada período em um grupo de setores e
            procuramos as quedas previstas em outro. Nenhum atingiu os critérios
            de repetição. Outros períodos ainda podem existir nessas estrelas.
          </p>
          <div className="mschoices">
            {list.map((c) => (
              <button
                key={c.tic}
                aria-pressed={c === active}
                onClick={() => {
                  choose(c.tic);
                  history.replaceState(null, "", "#multissetorial/" + c.tic);
                }}
              >
                <span>{c.reference}</span>
                <strong>{fmt(c.fit.fixed.period, 4)} d</strong>
              </button>
            ))}
          </div>
          <Detail key={active.tic} item={active} />
          <details className="msmethod">
            <summary>Como avaliamos a repetição?</summary>
            <p>
              O setor 1 ajudou a selecionar os cinco casos e ficou fora do
              teste. Mantivemos a duração e o horário de referência do setor 95.
              Variamos o período em até 1% para cada lado e escolhemos a maior
              queda mediana entre os setores de ajuste. Nenhum setor de teste
              participou dessa escolha.
            </p>
            <p>
              Aplicamos a previsão fixa aos dados reservados e a comparamos com
              199 horários alternativos. Exigimos pelo menos dois setores, três
              janelas úteis e 100 comparações válidas. Para destacar um sinal, a
              mediana precisa ser positiva, pelo menos dois terços das janelas
              devem mostrar queda e a mediana deve superar pelo menos 99% dos
              controles.
            </p>
            <p>
              Esse critério serve para triagem. Ruído, falhas de cobertura e
              erros no número de voltas entre as observações podem esconder ou
              imitar uma repetição. Os nomes são referências de catálogo das
              estrelas e não identificam a origem das quedas.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
