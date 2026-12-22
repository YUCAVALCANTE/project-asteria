import { useState } from "react";
import type { Watch } from "./Monitor";
import { Term } from "./Help";
import "./coverage.css";

const fmt = (x: number) => x.toLocaleString("pt-BR");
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
        <i className="spectrum" /> Etapa 15 · Amostra TESS
      </small>
      <div className="row">
        <h2>Quantas estrelas observamos?</h2>
        <a href="./?codigo=15">Método e código ↗</a>
      </div>
      <p>
        Cada <Term k="tessField">setor</Term> é uma janela de observação. Quando
        a mesma estrela aparece em dois setores, contamos uma estrela e duas
        curvas de luz. Estes totais incluem somente o monitor TESS.
      </p>
      <div className="covstats">
        {[
          [stars.size, "Estrelas distintas"],
          [rows.length, "Curvas de luz"],
          [
            rows.reduce((n, r) => n + r.info.usable, 0),
            "Medições aproveitadas",
          ],
        ].map(([value, label]) => (
          <div key={label}>
            <span>{fmt(Number(value))}</span>
            {label}
          </div>
        ))}
      </div>
      <p>Escolha um setor para explorar as curvas coletadas.</p>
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
            <span>Setor {n}</span>
            <span className="covtrack">
              <span style={{ width: (100 * items.length) / max + "%" }} />
            </span>
            {items.length} curvas
          </button>
        ))}
      </div>
      <div className="covdetail">
        <div>
          <label>
            Estrela do setor {batch.n}
            <select value={active.id} onChange={(e) => choose(e.target.value)}>
              {batch.items.map((r) => (
                <option key={r.id} value={r.id}>
                  TIC {r.info.tic}
                </option>
              ))}
            </select>
          </label>
          <p aria-live="polite">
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
          </p>
          <button onClick={() => open(active.id)}>Revisar esta curva ↗</button>{" "}
          <a href={active.info.url}>FITS original ↗</a>
        </div>
        <div>
          <small>Como selecionamos</small>
          <p>
            Ordenamos os identificadores das estrelas por um cálculo
            reproduzível antes de olhar o brilho. Selecionamos até{" "}
            {source?.limit ?? 12} por setor, além de acompanhar estrelas já
            conhecidas pelo monitor. Essa amostra não representa todo o céu.
          </p>
          {source && <a href={source.url}>Lista do MAST · setor {batch.n} ↗</a>}{" "}
          ·{" "}
          <a href="./research/watch/index.json" download>
            Baixar histórico
          </a>
        </div>
      </div>
    </section>
  );
}
