import { useEffect, useState } from "react";
import { locale, t } from "./i18n";
import type { Report } from "./Wide";
import "./story.css";

const fmt = (n: number) => n.toLocaleString(locale);

/** Counts only. The star behind an unlisted signal never appears here. */
export function Funnel() {
  const [wide, set] = useState<Report>(),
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
  const sum = (key: "stars" | "review" | "strong" | "slow" | "lone") =>
    wide ? wide.totals.short[key] + wide.totals.faint[key] : 0;
  const stars = sum("stars"),
    kept = sum("strong") + sum("slow") + sum("lone"),
    dropped = sum("review");
  const rows: [string, string, number, string][] = [
    [
      "stars",
      t("Estrelas analisadas", "Stars analyzed"),
      stars,
      t(
        "Fora das listas de candidatos conhecidos.",
        "Outside the lists of known candidates.",
      ),
    ],
    [
      "signals",
      t("Com algum sinal", "With some signal"),
      kept + dropped,
      t(
        "O brilho caiu de um jeito que um planeta poderia causar.",
        "The brightness dropped in a way a planet could cause.",
      ),
    ],
    [
      "dropped",
      t("Descartadas", "Discarded"),
      dropped,
      t(
        "Reprovadas em alguma checagem ou sem dados suficientes.",
        "Failed a check or did not have enough data.",
      ),
    ],
    [
      "kept",
      t("Candidatas para revisão", "Candidates for review"),
      kept,
      t(
        "Seguem para uma pessoa conferir. O nome da estrela fica reservado.",
        "Passed on for a person to check. The name of the star is kept private.",
      ),
    ],
  ];
  return (
    <section id="funil" className="funnel">
      <h2>
        {t(
          "De muitas estrelas a poucas pistas",
          "From many stars to few leads",
        )}
      </h2>
      {!wide?.batches.length ? (
        <p role="status">
          {failed
            ? t(
                "Não foi possível carregar os números. Recarregue a página.",
                "Could not load the numbers. Reload the page.",
              )
            : t("Carregando os números…", "Loading the numbers…")}
        </p>
      ) : (
        <>
          <p>
            {t(
              "Todo dia o Asteria examina até 20.000 estrelas novas. Quase todas ficam pelo caminho, e isso é o esperado.",
              "Every day Asteria examines up to 20,000 new stars. Almost all of them drop out along the way, which is expected.",
            )}
          </p>
          <ol>
            {rows.map(([key, label, value, note]) => (
              <li key={key} data-step={key}>
                <div>
                  <strong>{fmt(value)}</strong>
                  <span>{label}</span>
                </div>
                <div className="fnBar" aria-hidden="true">
                  <i style={{ width: (100 * value) / stars + "%" }} />
                </div>
                <p>{note}</p>
              </li>
            ))}
          </ol>
          <p>
            {t("Atualizado em", "Updated on")}{" "}
            {new Date(wide.at).toLocaleDateString(locale)}.{" "}
            <a href="#ampla">
              {t("Ver os detalhes da busca →", "See the search details →")}
            </a>
          </p>
        </>
      )}
    </section>
  );
}
