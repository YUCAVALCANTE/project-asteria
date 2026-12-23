import { locale, t } from "./i18n";
import { useState } from "react";
import type { Watch } from "./Monitor";
import { Term } from "./Help";
import "./coverage.css";

const fmt = (x: number) => x.toLocaleString(locale);
export function Coverage({
  watch,
  open,
}: {
  watch: Watch;
  open: (id: string) => void;
}) {
  const [sector, pick] = useState(0),
    [target, choose] = useState("");
  const rows = watch.records.map((x) => x.row);
  const stars = new Set(rows.map((r) => r.info.tic));
  const sectors = Array.from(new Set(rows.map((r) => r.info.sector!))).sort(
    (a, b) => a - b,
  );
  const bySector = sectors.map((n) => ({
    n,
    items: rows.filter((r) => r.info.sector === n),
  }));
  const max = Math.max(...bySector.map((b) => b.items.length));
  const batch = bySector.find((b) => b.n === sector) ?? bySector.at(-1);
  if (!batch) return null;
  const active = batch.items.find((r) => r.id === target) ?? batch.items[0];
  const history = rows
    .filter((r) => r.info.tic === active.info.tic)
    .sort((a, b) => a.info.sector! - b.info.sector!);
  const source = watch.coverage?.[batch.n];
  return (
    <section id="cobertura" className="multisector">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 15 · Amostra TESS
          </>,
          <>
            <i className="spectrum" /> Stage 15 · TESS sample
          </>,
        )}
      </small>
      <div className="row">
        <h2>
          {t("Quantas estrelas observamos?", "How many stars do we observe?")}
        </h2>
        <a href="?codigo=15">{t("Método e código ↗", "Method and code ↗")}</a>
      </div>
      <p>
        {t(
          <>
            Cada <Term k="tessField">setor</Term> é uma janela de observação.
            Quando a mesma estrela aparece em dois setores, contamos uma estrela
            e duas curvas de luz. Estes totais incluem somente o monitor TESS.
          </>,
          <>
            Each <Term k="tessField">sector</Term> is an observing window. When
            the same star appears in two sectors, we count one star and two
            light curves. These totals include only the TESS monitor.
          </>,
        )}
      </p>
      <div className="covstats">
        {[
          [stars.size, t("Estrelas distintas", "Distinct stars")],
          [rows.length, t("Curvas de luz", "Light curves")],
          [
            rows.reduce((n, r) => n + r.info.usable, 0),
            t("Medições aproveitadas", "Usable measurements"),
          ],
        ].map(([value, label]) => (
          <div key={label}>
            <span>{fmt(Number(value))}</span>
            {label}
          </div>
        ))}
      </div>
      <p>
        {t(
          "Escolha um setor para explorar as curvas coletadas.",
          "Choose a sector to explore the collected curves.",
        )}
      </p>
      <div className="covplot">
        {bySector.map(({ n, items }) => (
          <button
            key={n}
            aria-pressed={batch.n === n}
            onClick={() => {
              pick(n);
              choose("");
            }}
          >
            {t(
              <>
                <span>Setor {n}</span>
                <span className="covtrack">
                  <span style={{ width: (100 * items.length) / max + "%" }} />
                </span>
                {items.length} curvas
              </>,
              <>
                <span>Sector {n}</span>{" "}
                <span className="covtrack">
                  <span style={{ width: (100 * items.length) / max + "%" }} />
                </span>{" "}
                {items.length} curves
              </>,
            )}
          </button>
        ))}
      </div>
      <div className="covdetail">
        <div>
          <label>
            {t(<>Estrela do setor {batch.n}</>, <>Sector {batch.n} star</>)}
            <select value={active.id} onChange={(e) => choose(e.target.value)}>
              {batch.items.map((r) => (
                <option key={r.id} value={r.id}>
                  TIC {r.info.tic}
                </option>
              ))}
            </select>
          </label>
          <p aria-live="polite">
            {t(
              <>
                {fmt(active.info.usable)} de {fmt(active.info.read)} medições
                aproveitadas.{" "}
                {history.length > 1
                  ? "Também observada nos setores " +
                    history
                      .filter((r) => r.id !== active.id)
                      .map((r) => r.info.sector)
                      .join(", ") +
                    "."
                  : "Uma única curva no monitor."}
              </>,
              <>
                {fmt(active.info.usable)} of {fmt(active.info.read)} usable
                measurements.{" "}
                {history.length > 1
                  ? "Also observed in sectors " +
                    history
                      .filter((r) => r.id !== active.id)
                      .map((r) => r.info.sector)
                      .join(", ") +
                    "."
                  : "Only one curve in the monitor."}
              </>,
            )}
          </p>
          <button onClick={() => open(active.id)}>
            {t("Revisar esta curva ↗", "Review this curve ↗")}
          </button>{" "}
          <a href={active.info.url}>
            {t("FITS original ↗", "Original FITS ↗")}
          </a>
        </div>
        <div>
          <small>{t("Como selecionamos", "How we select")}</small>
          <p>
            {t(
              <>
                Ordenamos os identificadores das estrelas por um cálculo
                reproduzível antes de olhar o brilho. Selecionamos até{" "}
                {source?.limit ?? 12} por setor, além de acompanhar estrelas já
                conhecidas pelo monitor. Essa amostra não representa todo o céu.
              </>,
              <>
                We sort the star identifiers with a reproducible calculation
                before looking at the brightness. We select up to{" "}
                {source?.limit ?? 12} per sector and also follow stars the
                monitor already knows. This sample does not represent the whole
                sky.
              </>,
            )}
          </p>
          {source && (
            <a href={source.url}>
              {t(
                <>Lista do MAST · setor {batch.n} ↗</>,
                <>MAST list · sector {batch.n} ↗</>,
              )}
            </a>
          )}{" "}
          ·{" "}
          <a href="./research/watch/index.json" download>
            {t("Baixar histórico", "Download history")}
          </a>
        </div>
      </div>
    </section>
  );
}
