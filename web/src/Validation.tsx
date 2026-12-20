import { Term } from "./Help";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import "./validation.css";

const pages = {
  catalog: "Catálogo",
  kepler: "Kepler",
  tess: "TESS",
  stress: "Injeções",
  impulse: "Ruído",
};
type Page = keyof typeof pages;
type Counts = { tp: number; fn: number; fp: number; tn: number };
type Result = Counts & {
  topAccepted: number;
  topFalse: number;
  wrongPeak: number;
};
type Group = {
  n: number;
  matched: number;
  positive: number;
  models: Record<string, Result>;
};
type Report = {
  version: string;
  catalog: {
    counts: { train: number; validation: number; test: number };
    events: number;
    matrix: number[][];
    test: Counts;
  };
  impulse: Counts & { train: number; validation: number; stars: number };
  fit: {
    training: number;
    injected: number;
    artifacts: number;
    validation: number;
  };
  kepler: Group;
  tess: Group;
  stress: Group;
};
const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const ratio = (a: number, b: number) => (b ? fmt((a / b) * 100) + "%" : "—");
const names: Record<string, string> = {
  RF: "Árvores",
  M2: "CNN real",
  M3: "CNN híbrida",
};
function Meter({
  value,
  total,
  warn = false,
}: {
  value: number;
  total: number;
  warn?: boolean;
}) {
  return (
    <div className="meter">
      <span>
        {value} de {total}
      </span>
      <div aria-hidden="true">
        <div
          style={{
            width: (value / total) * 100 + "%",
            background: warn ? "#e54b2a" : "#0058bf",
          }}
        />
      </div>
    </div>
  );
}

function CatalogTest({ r }: { r: Report["catalog"] }) {
  return (
    <>
      <p>
        O classificador distingue quatro tipos de evento a partir de 18 medições
        do Kepler. A tabela mostra o que ele reconheceu em estrelas inéditas.
        Cada linha usa a classe com a maior pontuação.
      </p>
      <div className="diagnosis">
        {[
          "Planeta confirmado",
          "Indício de eclipse estelar",
          "Sinal sem forma de trânsito",
          "Outros falsos positivos",
        ].map((name, i) => {
          const total = r.matrix[i].reduce((a, b) => a + b, 0),
            n = r.matrix[i][i];
          return (
            <div key={name}>
              <span>
                <Term
                  k={
                    (["confirmed", "eclipse", "nontransit", "false"] as const)[
                      i
                    ]
                  }
                >
                  {name}
                </Term>
              </span>
              <Meter value={n} total={total} />
              <strong>{ratio(n, total)}</strong>
            </div>
          );
        })}
      </div>
      <p>
        A missão já havia detectado esses eventos. A avaliação da busca desde a
        curva de luz aparece nas abas Kepler e TESS. Os indícios de eclipse vêm
        do catálogo DR25 e não confirmam uma binária.
      </p>
    </>
  );
}

function Curves({
  r,
  page,
}: {
  r: Report;
  page: "kepler" | "tess" | "stress";
}) {
  const [matched, change] = useState(false);
  const g = r[page],
    stress = page === "stress";
  return (
    <>
      <p>
        {page === "tess"
          ? "Transferência sem reajuste para o setor 1 do TESS. As exposições de dois minutos foram agrupadas em blocos de até 30 minutos."
          : stress
            ? "Ensaio sintético em cinco curvas reais de controle. Dez trânsitos e dez quedas artificiais com recuperação exponencial foram adicionados em cópias separadas."
            : "Teste em estrelas do Kepler que não participaram do treino nem da validação."}{" "}
        O <Term k="bls">BLS associou</Term> {g.matched} de {g.n} eventos por
        período e época entre os cinco maiores picos.
      </p>
      <div className="scope">
        <Term k="stage">Etapa avaliada</Term>
        <select
          aria-label="Etapa avaliada"
          value={matched ? "match" : "blind"}
          onChange={(e) => change(e.target.value === "match")}
        >
          <option value="blind">Busca completa · primeiro pico</option>
          <option value="match">Classificação · picos associados</option>
        </select>
      </div>
      <div className="comparison">
        <div>
          <b>
            <Term k="model">Modelo</Term>
          </b>
          <b>
            <Term k="recovery">
              {stress ? "Injeções recuperadas" : "Planetas recuperados"}
            </Term>
          </b>
          <b>
            <Term k="alarm">Falsos alarmes</Term>
          </b>
          <b>
            <Term k={matched ? "precision" : "wrong"}>
              {matched ? "Precisão" : "Pico errado"}
            </Term>
          </b>
        </div>
        {Object.entries(g.models).map(([id, m]) => (
          <div key={id}>
            <span>
              <Term k={id === "M2" ? "cnn" : id === "M3" ? "hybrid" : "trees"}>
                {names[id]}
              </Term>
            </span>
            <Meter
              value={matched ? m.tp : m.topAccepted}
              total={matched ? m.tp + m.fn : g.positive}
            />
            <Meter
              value={matched ? m.fp : m.topFalse}
              total={matched ? m.fp + m.tn : g.n - g.positive}
              warn
            />
            <strong>{matched ? ratio(m.tp, m.tp + m.fp) : m.wrongPeak}</strong>
          </div>
        ))}
      </div>
      <p>
        {matched
          ? "Apenas os eventos associados ao catálogo ou à injeção entram nesta comparação. A precisão mede a fração de acertos entre os positivos indicados."
          : "Um acerto exige o período e a época corretos no primeiro pico. “Pico errado” conta sinais aceitos em alvos positivos sem correspondência com o evento de referência."}
      </p>
      <p>
        As duas redes usaram {r.fit.training} eventos reais. A híbrida recebeu
        ainda {r.fit.injected} trânsitos e {r.fit.artifacts} falhas simuladas.
        Os limiares foram definidos em {r.fit.validation} eventos de validação
        do Kepler antes de abrir os testes.
      </p>
    </>
  );
}

export function Validation() {
  const [page, show] = useState<Page>("catalog");
  const [report, set] = useState<Report>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    fetch("./stage3.json")
      .then((res) => res.json())
      .then(set)
      .catch(() => fail(true));
  }, []);
  useEffect(() => {
    if (report && location.hash === "#universo")
      document.getElementById("universo")?.scrollIntoView();
    if (report && location.hash === "#validacao")
      document.getElementById("validacao")?.scrollIntoView();
  }, [report]);
  if (!report)
    return (
      <p>
        {failed
          ? "Relatório de validação indisponível."
          : "Carregando avaliação…"}
      </p>
    );
  const c = report.catalog,
    i = report.impulse;
  return (
    <section className="validation" id="validacao">
      <div className="row sectiontitle">
        <div>
          <small>
            <i className="spectrum" />
            Etapa 03 · {report.version} · Experimental
          </small>
          <h2>Validação da IA</h2>
        </div>
        <a href="./stage3.json" download>
          <Download size={16} /> Dados do teste
        </a>
      </div>
      <div className="switches" aria-label="Experimentos">
        {Object.entries(pages).map(([id, text]) => (
          <button
            key={id}
            aria-pressed={page === id}
            onClick={() => show(id as Page)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="study">
        <div className="studyintro">
          <small>
            {pages[page]} · <Term k="split">Amostra de teste</Term>
          </small>
          <strong>
            {fmt(
              page === "catalog"
                ? c.counts.test
                : page === "impulse"
                  ? i.tp + i.tn + i.fp + i.fn
                  : report[page].n,
            )}
          </strong>
          <h3>
            {page === "catalog"
              ? "estrelas"
              : page === "impulse"
                ? "janelas de luz"
                : page === "stress"
                  ? "sinais simulados"
                  : "estrelas"}
          </h3>
          <p>
            {page === "catalog"
              ? "O conjunto reúne " +
                fmt(c.events) +
                " eventos. O treino usou " +
                fmt(c.counts.train) +
                " estrelas e a validação, outras " +
                fmt(c.counts.validation) +
                "."
              : page === "impulse"
                ? "O teste compara trechos de " +
                  i.stars +
                  " estrelas. Um mesmo alvo pode contribuir com várias janelas."
                : page === "stress"
                  ? "Os resultados medem o comportamento em cenários controlados."
                  : "Os modelos recebem apenas medições da curva. O catálogo entra depois para conferir a resposta."}
          </p>
        </div>
        <div className="studybody">
          {page === "catalog" ? (
            <CatalogTest r={c} />
          ) : page === "impulse" ? (
            <>
              <p>
                O detector examina 21 exposições de{" "}
                <Term k="aperture">fluxo de abertura</Term> do Kepler para
                distinguir uma passagem planetária de uma variação impulsiva.
                Usamos {i.train} janelas no treino e {i.validation} na
                validação.
              </p>
              <div className="diagnosis">
                <div>
                  <span>
                    <Term k="transit">Trânsitos reconhecidos</Term>
                  </span>
                  <Meter value={i.tp} total={i.tp + i.fn} />
                  <strong>{ratio(i.tp, i.tp + i.fn)}</strong>
                </div>
                <div>
                  <span>
                    <Term k="noise">Impulsos confundidos com trânsitos</Term>
                  </span>
                  <Meter value={i.fp} total={i.fp + i.tn} warn />
                  <strong>{ratio(i.fp, i.fp + i.tn)}</strong>
                </div>
              </div>
              <p>
                As janelas foram selecionadas usando épocas de trânsito e
                alertas de qualidade do Kepler. O modelo não vê os alertas. Este
                ensaio cobre apenas um tipo de anomalia e não determina sua
                causa física.
              </p>
            </>
          ) : (
            <Curves key={page} page={page} r={report} />
          )}
        </div>
      </div>
      <p className="decision">
        A rede híbrida recuperou menos planetas no Kepler e mais no TESS que a
        rede treinada só com eventos reais. As amostras são pequenas. Os modelos
        continuam em avaliação.
      </p>
    </section>
  );
}
