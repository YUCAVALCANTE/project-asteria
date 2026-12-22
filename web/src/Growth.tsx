import { useState } from "react";
import type { Watch } from "./Monitor";
import { Term } from "./Help";
import "./growth.css";

const fmt = (v: number) => v.toLocaleString("pt-BR");
const measures = [
  ["stars", "Estrelas distintas"],
  ["curves", "Curvas válidas"],
  ["repeated", "Estrelas em vários setores"],
  ["measurements", "Medições aproveitadas"],
] as const;
const hues = ["#0b65a5", "#00816e", "#e9990d", "#cf3d22", "#563fa4"];

export function Growth({
  watch,
  growth,
  open,
}: {
  watch: Watch;
  growth: NonNullable<Watch["growth"]>;
  open: (id: string) => void;
}) {
  const { baseline, current } = growth;
  const [mode, show] = useState(current.repeated ? "repeat" : "all"),
    [query, search] = useState(""),
    [selected, pick] = useState(0),
    [sector, choose] = useState(0);
  const byStar = new Map<
    number,
    Map<number, Watch["records"][number]["row"]>
  >();
  for (const { row } of watch.records) {
    const t = row.info.tic!,
      s = row.info.sector!;
    if (!byStar.has(t)) byStar.set(t, new Map());
    byStar.get(t)!.set(s, row);
  }
  const tics = Array.from(byStar.keys())
    .filter(
      (t) =>
        (mode === "all" || byStar.get(t)!.size > 1) &&
        String(t).includes(query.trim().replace(/^TIC\s*/i, "")),
    )
    .sort((a, b) => byStar.get(b)!.size - byStar.get(a)!.size || a - b);
  const tic = tics.includes(selected) ? selected : tics[0],
    rows = byStar.get(tic);
  const available = current.sectors.filter((n) => rows?.has(n));
  const active = rows?.get(sector) ?? rows?.get(available[0]);
  const missing = (n: number) =>
    watch.excluded?.find((x) => x.tic === tic && x.sector === n);
  return (
    <section id="ampliacao" className="deep growth">
      <small>
        <i className="spectrum" /> Etapa 20 · Monitor TESS
      </small>
      <div className="row">
        <h2>Mapa de cobertura</h2>
        <a href="./?codigo=20">Código da etapa 20 ↗</a>
      </div>
      <p>
        Quantas estrelas voltaram ao campo de visão? Comparamos a amostra
        anterior à ampliação com a de hoje. Cada estrela conta uma vez, mesmo
        quando aparece em vários <Term k="tessField">setores</Term>.
      </p>
      <div className="gCompare">
        {measures.map(([key, label], i) => (
          <div key={key}>
            <span>{label}</span>
            <strong>{fmt(current[key])}</strong>
            <div className="gTrack" style={{ background: hues[i] }}>
              <i
                style={{
                  width:
                    (100 * baseline[key]) / Math.max(1, current[key]) + "%",
                }}
              />
            </div>
            <div className="gDelta">
              <span>Antes · {fmt(baseline[key])}</span>
              <span>+{fmt(current[key] - baseline[key])}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="gMap">
        <div className="gTitle">
          <h3>Histórico por estrela</h3>
          <div className="gButtons">
            {[
              ["repeat", "Em vários setores"],
              ["all", "Todas as estrelas"],
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={mode === value}
                onClick={() => {
                  show(value);
                  search("");
                  pick(0);
                  choose(0);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="gControls">
          <label>
            Buscar por TIC
            <input
              placeholder="Número da estrela"
              type="search"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                pick(0);
                choose(0);
                show("all");
              }}
            />
          </label>
          <label>
            Estrelas disponíveis ({tics.length})
            <select
              value={tic ?? ""}
              disabled={!tics.length}
              onChange={(e) => {
                pick(Number(e.target.value));
                choose(0);
              }}
            >
              {tics.map((t) => (
                <option key={t} value={t}>
                  TIC {t} · {byStar.get(t)!.size}{" "}
                  {byStar.get(t)!.size === 1 ? "setor" : "setores"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {active ? (
          <>
            <div className="gSectors">
              {current.sectors.map((n, i) => {
                const row = rows?.get(n);
                return (
                  <button
                    key={n}
                    disabled={!row}
                    aria-pressed={active.info.sector === n}
                    onClick={() => choose(n)}
                  >
                    <span>Setor {n}</span>
                    <i
                      style={{
                        background: row ? hues[i % hues.length] : "transparent",
                      }}
                    />
                    <span>
                      {row
                        ? fmt(row.info.usable) + " medições"
                        : missing(n)
                          ? "Excluída"
                          : "Sem curva"}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="gFoot">
              <div aria-live="polite">
                <strong>
                  TIC {tic} · Setor {active.info.sector}
                </strong>
                <br />
                {fmt(active.info.usable)} de {fmt(active.info.read)} medições
                aproveitadas
              </div>
              <a href={active.info.url}>FITS do setor ↗</a>
              <button onClick={() => open(active.id)}>
                Examinar observação ↗
              </button>
            </div>
          </>
        ) : (
          <p aria-live="polite">Nenhuma estrela com esse número no monitor.</p>
        )}
      </div>
      <details>
        <summary>Como interpretar a cobertura e as exclusões</summary>
        <p>
          O trecho escuro em cada barra representa a amostra anterior. O trecho
          colorido mostra o acréscimo. Os círculos identificam os setores com
          curva válida. “Sem curva” significa que o monitor não incluiu essa
          combinação de estrela e setor. O arquivo histórico complementar é
          analisado separadamente.
        </p>
        <p>
          O limite da amostra passou de 12 para 24 identificadores por setor,
          além dos alvos em acompanhamento. A seleção acontece antes da análise
          do brilho. A amostra não representa todo o céu.
        </p>
        <p>
          {watch.excluded?.length ?? 0} curvas do monitor foram excluídas por
          qualidade. Uma estrela excluída de um setor pode ter uma curva válida
          em outro.
        </p>
        <a href="./research/watch/index.json" download>
          Baixar cobertura e motivos das exclusões
        </a>
      </details>
    </section>
  );
}
