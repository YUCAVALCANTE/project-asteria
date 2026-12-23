import { locale, t } from "./i18n";
import { Term } from "./Help";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import "./validation.css";

const pages = {
  catalog: t("Catálogo", "Catalog"),
  kepler: "Kepler",
  tess: "TESS",
  stress: t("Injeções", "Injections"),
  impulse: t("Ruído", "Noise"),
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
  n.toLocaleString(locale, { maximumFractionDigits: 1 });
const ratio = (a: number, b: number) => (b ? fmt((a / b) * 100) + "%" : "—");
const names: Record<string, string> = {
  RF: t("Árvores", "Trees"),
  M2: t("CNN real", "Real CNN"),
  M3: t("CNN híbrida", "Hybrid CNN"),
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
        {t(
          <>
            {value} de {total}
          </>,
          <>
            {value} of {total}
          </>,
        )}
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
        {t(
          "O classificador distingue quatro tipos de evento a partir de 18 medições do Kepler. A tabela mostra o que ele reconheceu em estrelas inéditas. Cada linha usa a classe com a maior pontuação.",
          "The classifier tells four types of event apart from 18 Kepler measurements. The table shows what it recognized in unseen stars. Each row uses the class with the highest score.",
        )}
      </p>
      <div className="diagnosis">
        {[
          t("Planeta confirmado", "Confirmed planet"),
          t("Indício de eclipse estelar", "Sign of a stellar eclipse"),
          t("Sinal sem forma de trânsito", "Signal without a transit shape"),
          t("Outros falsos positivos", "Other false positives"),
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
        {t(
          "A missão já havia detectado esses eventos. A avaliação da busca desde a curva de luz aparece nas abas Kepler e TESS. Os indícios de eclipse vêm do catálogo DR25 e não confirmam uma binária.",
          "The mission had already detected these events. The evaluation of the search starting from the light curve is in the Kepler and TESS tabs. The eclipse signs come from the DR25 catalog and do not confirm a binary.",
        )}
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
        {t(
          <>
            {page === "tess"
              ? "Transferência sem reajuste para o setor 1 do TESS. As exposições de dois minutos foram agrupadas em blocos de até 30 minutos."
              : stress
                ? "Ensaio sintético em cinco curvas reais de controle. Dez trânsitos e dez quedas artificiais com recuperação exponencial foram adicionados em cópias separadas."
                : "Teste em estrelas do Kepler que não participaram do treino nem da validação."}{" "}
            O <Term k="bls">BLS associou</Term> {g.matched} de {g.n} eventos por
            período e época entre os cinco maiores picos.
          </>,
          <>
            {page === "tess"
              ? "Transfer without refitting to TESS sector 1. The two-minute exposures were grouped into blocks of up to 30 minutes."
              : stress
                ? "Synthetic trial on five real control curves. Ten transits and ten artificial dips with exponential recovery were added to separate copies."
                : "Test on Kepler stars that took no part in training or validation."}{" "}
            <Term k="bls">BLS matched</Term> {g.matched} of {g.n} events by
            period and epoch among the five largest peaks.
          </>,
        )}
      </p>
      <div className="scope">
        <Term k="stage">{t("Etapa avaliada", "Step evaluated")}</Term>
        <select
          aria-label={t("Etapa avaliada", "Step evaluated")}
          value={matched ? "match" : "blind"}
          onChange={(e) => change(e.target.value === "match")}
        >
          <option value="blind">
            {t("Busca completa · primeiro pico", "Full search · first peak")}
          </option>
          <option value="match">
            {t(
              "Classificação · picos associados",
              "Classification · matched peaks",
            )}
          </option>
        </select>
      </div>
      <div className="comparison">
        <div>
          <b>
            <Term k="model">{t("Modelo", "Model")}</Term>
          </b>
          <b>
            <Term k="recovery">
              {stress
                ? t("Injeções recuperadas", "Injections recovered")
                : t("Planetas recuperados", "Planets recovered")}
            </Term>
          </b>
          <b>
            <Term k="alarm">{t("Falsos alarmes", "False alarms")}</Term>
          </b>
          <b>
            <Term k={matched ? "precision" : "wrong"}>
              {matched
                ? t("Precisão", "Precision")
                : t("Pico errado", "Wrong peak")}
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
          ? t(
              "Apenas os eventos associados ao catálogo ou à injeção entram nesta comparação. A precisão mede a fração de acertos entre os positivos indicados.",
              "Only events matched to the catalog or to the injection are in this comparison. Precision measures the fraction of correct answers among the positives reported.",
            )
          : t(
              "Um acerto exige o período e a época corretos no primeiro pico. “Pico errado” conta sinais aceitos em alvos positivos sem correspondência com o evento de referência.",
              "A correct answer requires the right period and epoch at the first peak. “Wrong peak” counts signals accepted in positive targets that do not match the reference event.",
            )}
      </p>
      <p>
        {t(
          <>
            As duas redes usaram {r.fit.training} eventos reais. A híbrida
            recebeu ainda {r.fit.injected} trânsitos e {r.fit.artifacts} falhas
            simuladas. Os limiares foram definidos em {r.fit.validation} eventos
            de validação do Kepler antes de abrir os testes.
          </>,
          <>
            Both networks used {r.fit.training} real events. The hybrid also
            received {r.fit.injected} simulated transits and {r.fit.artifacts}{" "}
            simulated faults. The thresholds were set on {r.fit.validation}{" "}
            Kepler validation events before opening the tests.
          </>,
        )}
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
  if (!report)
    return (
      <p>
        {failed
          ? t(
              "Relatório de validação indisponível.",
              "Validation report unavailable.",
            )
          : t("Carregando avaliação…", "Loading evaluation…")}
      </p>
    );
  const c = report.catalog,
    i = report.impulse;
  return (
    <section className="validation" id="validacao">
      <div className="row sectiontitle">
        <div>
          <small>
            {t(
              <>
                <i className="spectrum" />
                Etapa 03 · {report.version} · Experimental
              </>,
              <>
                <i className="spectrum" /> Stage 03 · {report.version} ·
                Experimental
              </>,
            )}
          </small>
          <h2>{t("Validação da IA", "AI validation")}</h2>
        </div>
        <a href="./stage3.json" download>
          <Download size={16} /> {t("Dados do teste", "Test data")}
        </a>
      </div>
      <div className="switches" aria-label={t("Experimentos", "Experiments")}>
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
            {pages[page]} ·{" "}
            <Term k="split">{t("Amostra de teste", "Test sample")}</Term>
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
              ? t("estrelas", "stars")
              : page === "impulse"
                ? t("janelas de luz", "light windows")
                : page === "stress"
                  ? t("sinais simulados", "simulated signals")
                  : t("estrelas", "stars")}
          </h3>
          <p>
            {page === "catalog"
              ? t("O conjunto reúne ", "The set has ") +
                fmt(c.events) +
                t(" eventos. O treino usou ", " events. Training used ") +
                fmt(c.counts.train) +
                t(
                  " estrelas e a validação, outras ",
                  " stars and validation another ",
                ) +
                fmt(c.counts.validation) +
                "."
              : page === "impulse"
                ? t(
                    "O teste compara trechos de ",
                    "The test compares segments from ",
                  ) +
                  i.stars +
                  t(
                    " estrelas. Um mesmo alvo pode contribuir com várias janelas.",
                    " stars. The same target can contribute several windows.",
                  )
                : page === "stress"
                  ? t(
                      "Os resultados medem o comportamento em cenários controlados.",
                      "The results measure behavior in controlled scenarios.",
                    )
                  : t(
                      "Os modelos recebem apenas medições da curva. O catálogo entra depois para conferir a resposta.",
                      "The models receive only measurements from the curve. The catalog comes in later to check the answer.",
                    )}
          </p>
        </div>
        <div className="studybody">
          {page === "catalog" ? (
            <CatalogTest r={c} />
          ) : page === "impulse" ? (
            <>
              <p>
                {t(
                  <>
                    O detector examina 21 exposições de{" "}
                    <Term k="aperture">fluxo de abertura</Term> do Kepler para
                    distinguir uma passagem planetária de uma variação
                    impulsiva. Usamos {i.train} janelas no treino e{" "}
                    {i.validation} na validação.
                  </>,
                  <>
                    The detector examines 21 exposures of Kepler{" "}
                    <Term k="aperture">aperture flux</Term> to tell a planet
                    passage from an impulsive change. We used {i.train} windows
                    for training and {i.validation} for validation.
                  </>,
                )}
              </p>
              <div className="diagnosis">
                <div>
                  <span>
                    <Term k="transit">
                      {t("Trânsitos reconhecidos", "Transits recognized")}
                    </Term>
                  </span>
                  <Meter value={i.tp} total={i.tp + i.fn} />
                  <strong>{ratio(i.tp, i.tp + i.fn)}</strong>
                </div>
                <div>
                  <span>
                    <Term k="noise">
                      {t(
                        "Impulsos confundidos com trânsitos",
                        "Impulses mistaken for transits",
                      )}
                    </Term>
                  </span>
                  <Meter value={i.fp} total={i.fp + i.tn} warn />
                  <strong>{ratio(i.fp, i.fp + i.tn)}</strong>
                </div>
              </div>
              <p>
                {t(
                  "As janelas foram selecionadas usando épocas de trânsito e alertas de qualidade do Kepler. O modelo não vê os alertas. Este ensaio cobre apenas um tipo de anomalia e não determina sua causa física.",
                  "The windows were selected using Kepler transit epochs and quality flags. The model does not see the flags. This trial covers only one type of anomaly and does not determine its physical cause.",
                )}
              </p>
            </>
          ) : (
            <Curves key={page} page={page} r={report} />
          )}
        </div>
      </div>
      <p className="decision">
        {t(
          "A rede híbrida recuperou menos planetas no Kepler e mais no TESS que a rede treinada só com eventos reais. As amostras são pequenas. Os modelos continuam em avaliação.",
          "The hybrid network recovered fewer planets in Kepler and more in TESS than the network trained only on real events. The samples are small. The models are still being evaluated.",
        )}
      </p>
    </section>
  );
}
