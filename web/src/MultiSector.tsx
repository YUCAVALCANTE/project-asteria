import { locale, say, t } from "./i18n";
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
  v.toLocaleString(locale, { maximumFractionDigits: d });
const depth = (v: number | null) =>
  v === null ? t("Sem dados", "No data") : fmt(v, 2) + " ppm";
function Controls({ test }: { test: MultiCase["test"] }) {
  const vs = test.controls
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const value = test.score;
  if (!vs.length || value === null || test.rank === null)
    return (
      <p>
        {t(
          "Faltou cobertura para comparar os horários.",
          "Not enough coverage to compare the times.",
        )}
      </p>
    );
  const count = vs.filter((v) => v < value).length;
  return (
    <div className="controlplot">
      <small>
        {t("Teste com horários alternativos", "Test with alternative times")}
      </small>
      <div className="controlnumber">{fmt(100 * test.rank, 1)}%</div>
      <p>
        {t(
          <>
            A queda nos horários previstos foi maior que em {count} de{" "}
            {vs.length} <Term k="offsets">deslocamentos de horário</Term>.
          </>,
          <>
            The dip at the predicted times was larger than in {count} of{" "}
            {vs.length} <Term k="offsets">time shifts</Term>.
          </>,
        )}
      </p>
      <svg
        viewBox="0 0 420 77"
        role="img"
        aria-label={
          count +
          t(
            " comparações abaixo da queda medida, em ",
            " comparisons below the measured dip, out of ",
          ) +
          vs.length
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
          {t("Critério de 99%", "99% threshold")}
        </text>
      </svg>
      <p>
        {t(
          "Cada ponto representa outra previsão na mesma curva. Em azul, os horários com queda menor. O percentual mede a posição da previsão nessa comparação. Ele não indica a chance de existir um planeta.",
          "Each point is another prediction on the same curve. In blue, the times with a smaller dip. The percentage gives the position of the prediction in this comparison. It does not give the chance of a planet existing.",
        )}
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
            {t(
              <>
                TIC {item.tic} · Referência {item.reference}
              </>,
              <>
                TIC {item.tic} · Reference {item.reference}
              </>,
            )}
          </small>
          <h3>{say(test.verdict)}</h3>
          <p>
            {t(
              <>
                Nos setores reservados, o brilho caiu em{" "}
                <strong>
                  {test.positive} de {test.usable}
                </strong>{" "}
                janelas utilizáveis. A mediana entre setores foi de{" "}
                <strong>{depth(test.score)}</strong>. Valores negativos indicam
                aumento de brilho.
              </>,
              <>
                In the reserved sectors, the brightness dropped in{" "}
                <strong>
                  {test.positive} of {test.usable}
                </strong>{" "}
                usable windows. The median across sectors was{" "}
                <strong>{depth(test.score)}</strong>. Negative values mean an
                increase in brightness.
              </>,
            )}
          </p>
          <p>
            {t(
              <>
                <Term k="period">Período do setor 95</Term> ·{" "}
                {fmt(item.initial, 6)} dias
                <br />
                <Term k="refit">Período ajustado</Term> ·{" "}
                {fmt(fit.fixed.period, 6)} dias
                <br />
                Variação · {fmt(
                  (fit.fixed.period - item.initial) * 1440,
                  1,
                )}{" "}
                minutos
              </>,
              <>
                <Term k="period">Sector 95 period</Term> ·{" "}
                {fmt(item.initial, 6)} days <br />{" "}
                <Term k="refit">Adjusted period</Term> ·{" "}
                {fmt(fit.fixed.period, 6)} days <br /> Change ·{" "}
                {fmt((fit.fixed.period - item.initial) * 1440, 1)} minutes
              </>,
            )}
          </p>
          <p>
            {t(
              <>
                O ajuste usou {fmt(fit.valid)} períodos com cobertura
                suficiente.{" "}
                {fit.alternative && (
                  <>
                    Outra contagem de voltas sugere{" "}
                    {fmt(fit.alternative.period, 6)} dias. A precisão exibida
                    descreve a grade de busca.
                  </>
                )}
              </>,
              <>
                The fit used {fmt(fit.valid)} periods with enough coverage.{" "}
                {fit.alternative && (
                  <>
                    Another count of orbits suggests{" "}
                    {fmt(fit.alternative.period, 6)} days. The precision shown
                    describes the search grid.
                  </>
                )}
              </>,
            )}
          </p>
          <a href={"#investigacao/" + item.id}>
            {t("Dossiê do setor 95", "Sector 95 dossier")} <ArrowUpRight />
          </a>
        </div>
        <Controls test={test} />
      </div>
      <h4>{t("Medições por setor", "Measurements by sector")}</h4>
      <p>
        {t(
          "Abra uma linha para conferir os horários e o arquivo original. Cada setor é um intervalo em que o TESS observou a estrela.",
          "Open a row to check the times and the original file. Each sector is a period in which TESS observed the star.",
        )}
      </p>
      <div className="mscols mslegend">
        <span>{t("Setor", "Sector")}</span>
        <Term k="coverage">{t("Janelas úteis", "Usable windows")}</Term>
        <span>{t("Com queda", "With a dip")}</span>
        <Term k="localDepth">{t("Mediana", "Median")}</Term>
      </div>
      {[fit.stats, test].map((r, index) => (
        <div key={index} className="mslist">
          <small>
            {index
              ? t(
                  "Teste · Previsão sem reajuste",
                  "Test · Prediction without refitting",
                )
              : t("Ajuste · Escolha do período", "Fit · Choosing the period")}
          </small>
          {Object.entries(r.sectors).map(([n, s]) => {
            const product = products.find((v) => v.info.sector === Number(n))!;
            return (
              <details key={n}>
                <summary className="mscols">
                  <span>{n}</span>
                  <span>
                    {t(
                      <>
                        {s.usable} de {s.total}
                      </>,
                      <>
                        {s.usable} of {s.total}
                      </>,
                    )}
                  </span>
                  <span>{s.positive}</span>
                  <span>{depth(s.median)}</span>
                </summary>
                <div className="mswindows">
                  <p>
                    {t(
                      <>
                        {fmt(product.info.usable)} medições válidas ·{" "}
                        <a href={product.info.url}>FITS original no MAST ↗</a>
                      </>,
                      <>
                        {fmt(product.info.usable)} valid measurements ·{" "}
                        <a href={product.info.url}>Original FITS at MAST ↗</a>
                      </>,
                    )}
                  </p>
                  <div className="msdata">
                    <Term k="bjd">{t("Centro (BTJD)", "Center (BTJD)")}</Term>
                    <span>{t("Medições", "Measurements")}</span>
                    <span>{t("Queda local", "Local dip")}</span>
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
        {t(
          <>
            <i className="spectrum" />
            Etapa 08 · TESS / SPOC
          </>,
          <>
            <i className="spectrum" /> Stage 08 · TESS / SPOC
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("Teste entre setores", "Test across sectors")}</h2>
        <a
          href="./research/multisector/report.json"
          download="asteria-multissetorial.json"
        >
          <Download />
          {t("Dados dos cinco alvos", "Data for the five targets")}
        </a>
      </div>
      {failed ? (
        <p role="alert">
          {t(
            "Relatório indisponível. Recarregue a página.",
            "Report unavailable. Reload the page.",
          )}
        </p>
      ) : !active ? (
        <p>{t("Carregando análise…", "Loading analysis…")}</p>
      ) : (
        <>
          <p>
            {t(
              "Os cinco sinais tinham períodos diferentes dos encontrados na primeira observação. Ajustamos cada período em um grupo de setores e procuramos as quedas previstas em outro. Nenhum atingiu os critérios de repetição. Outros períodos ainda podem existir nessas estrelas.",
              "The five signals had periods different from those found in the first observation. We adjusted each period on one group of sectors and looked for the predicted dips in another. None met the repetition criteria. Other periods may still exist in these stars.",
            )}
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
            <summary>
              {t(
                "Como avaliamos a repetição?",
                "How do we assess the repetition?",
              )}
            </summary>
            <p>
              {t(
                "O setor 1 ajudou a selecionar os cinco casos e ficou fora do teste. Mantivemos a duração e o horário de referência do setor 95. Variamos o período em até 1% para cada lado e escolhemos a maior queda mediana entre os setores de ajuste. Nenhum setor de teste participou dessa escolha.",
                "Sector 1 helped select the five cases and was left out of the test. We kept the duration and reference time from sector 95. We varied the period by up to 1% either way and chose the largest median dip among the fitting sectors. No test sector took part in that choice.",
              )}
            </p>
            <p>
              {t(
                "Aplicamos a previsão fixa aos dados reservados e a comparamos com 199 horários alternativos. Exigimos pelo menos dois setores, três janelas úteis e 100 comparações válidas. Para destacar um sinal, a mediana precisa ser positiva, pelo menos dois terços das janelas devem mostrar queda e a mediana deve superar pelo menos 99% dos controles.",
                "We applied the fixed prediction to the reserved data and compared it with 199 alternative times. We require at least two sectors, three usable windows and 100 valid comparisons. To highlight a signal, the median must be positive, at least two thirds of the windows must show a dip and the median must beat at least 99% of the controls.",
              )}
            </p>
            <p>
              {t(
                "Esse critério serve para triagem. Ruído, falhas de cobertura e erros no número de voltas entre as observações podem esconder ou imitar uma repetição. Os nomes são referências de catálogo das estrelas e não identificam a origem das quedas.",
                "This criterion is for screening. Noise, coverage gaps and errors in the number of orbits between observations can hide or mimic a repetition. The names are catalog references for the stars and do not identify the origin of the dips.",
              )}
            </p>
          </details>
        </>
      )}
    </section>
  );
}
