import { locale, t as tr } from "./i18n";
import { useState } from "react";
import type { Watch } from "./Monitor";
import { Term } from "./Help";
import "./growth.css";

const fmt = (v: number) => v.toLocaleString(locale);
const measures = [
  ["stars", tr("Estrelas distintas", "Distinct stars")],
  ["curves", tr("Curvas válidas", "Valid curves")],
  ["repeated", tr("Estrelas em vários setores", "Stars in several sectors")],
  ["measurements", tr("Medições aproveitadas", "Usable measurements")],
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
        {tr(
          <>
            <i className="spectrum" /> Etapa 20 · Monitor TESS
          </>,
          <>
            <i className="spectrum" /> Stage 20 · TESS monitor
          </>,
        )}
      </small>
      <div className="row">
        <h2>{tr("Mapa de cobertura", "Coverage map")}</h2>
        <a href="?codigo=20">{tr("Código da etapa 20 ↗", "Stage 20 code ↗")}</a>
      </div>
      <p>
        {tr(
          <>
            Quantas estrelas voltaram ao campo de visão? Comparamos a amostra
            anterior à ampliação com a de hoje. Cada estrela conta uma vez,
            mesmo quando aparece em vários <Term k="tessField">setores</Term>.
          </>,
          <>
            How many stars came back into view? We compare the sample before the
            extension with the current one. Each star counts once, even when it
            appears in several <Term k="tessField">sectors</Term>.
          </>,
        )}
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
              <span>
                {tr(
                  <>Antes · {fmt(baseline[key])}</>,
                  <>Before · {fmt(baseline[key])}</>,
                )}
              </span>
              <span>+{fmt(current[key] - baseline[key])}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="gMap">
        <div className="gTitle">
          <h3>{tr("Histórico por estrela", "History by star")}</h3>
          <div className="gButtons">
            {[
              ["repeat", tr("Em vários setores", "In several sectors")],
              ["all", tr("Todas as estrelas", "All stars")],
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
            {tr("Buscar por TIC", "Search by TIC")}
            <input
              placeholder={tr("Número da estrela", "Star number")}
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
            {tr(
              <>Estrelas disponíveis ({tics.length})</>,
              <>Available stars ({tics.length})</>,
            )}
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
                  {tr(
                    <>
                      TIC {t} · {byStar.get(t)!.size}{" "}
                      {byStar.get(t)!.size === 1 ? "setor" : "setores"}
                    </>,
                    <>
                      TIC {t} · {byStar.get(t)!.size}{" "}
                      {byStar.get(t)!.size === 1 ? "sector" : "sectors"}
                    </>,
                  )}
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
                    <span>{tr(<>Setor {n}</>, <>Sector {n}</>)}</span>
                    <i
                      style={{
                        background: row ? hues[i % hues.length] : "transparent",
                      }}
                    />
                    <span>
                      {row
                        ? fmt(row.info.usable) +
                          tr(" medições", " measurements")
                        : missing(n)
                          ? tr("Excluída", "Excluded")
                          : tr("Sem curva", "No curve")}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="gFoot">
              <div aria-live="polite">
                {tr(
                  <>
                    <strong>
                      TIC {tic} · Setor {active.info.sector}
                    </strong>
                    <br />
                    {fmt(active.info.usable)} de {fmt(active.info.read)}{" "}
                    medições aproveitadas
                  </>,
                  <>
                    <strong>
                      TIC {tic} · Sector {active.info.sector}
                    </strong>{" "}
                    <br /> {fmt(active.info.usable)} of {fmt(active.info.read)}{" "}
                    usable measurements
                  </>,
                )}
              </div>
              <a href={active.info.url}>
                {tr("FITS do setor ↗", "Sector FITS ↗")}
              </a>
              <button onClick={() => open(active.id)}>
                {tr("Examinar observação ↗", "Examine observation ↗")}
              </button>
            </div>
          </>
        ) : (
          <p aria-live="polite">
            {tr(
              "Nenhuma estrela com esse número no monitor.",
              "No star with that number in the monitor.",
            )}
          </p>
        )}
      </div>
      <details>
        <summary>
          {tr(
            "Como interpretar a cobertura e as exclusões",
            "How to read the coverage and the exclusions",
          )}
        </summary>
        <p>
          {tr(
            "O trecho escuro em cada barra representa a amostra anterior. O trecho colorido mostra o acréscimo. Os círculos identificam os setores com curva válida. “Sem curva” significa que o monitor não incluiu essa combinação de estrela e setor. O arquivo histórico complementar é analisado separadamente.",
            "The dark part of each bar is the earlier sample. The colored part shows what was added. The circles mark the sectors with a valid curve. “No curve” means the monitor did not include that combination of star and sector. The complementary historical archive is analyzed separately.",
          )}
        </p>
        <p>
          {tr(
            "O limite da amostra passou de 12 para 24 identificadores por setor, além dos alvos em acompanhamento. A seleção acontece antes da análise do brilho. A amostra não representa todo o céu.",
            "The sample limit went from 12 to 24 identifiers per sector, plus the targets being followed. Selection happens before the brightness is analyzed. The sample does not represent the whole sky.",
          )}
        </p>
        <p>
          {tr(
            <>
              {watch.excluded?.length ?? 0} curvas do monitor foram excluídas
              por qualidade. Uma estrela excluída de um setor pode ter uma curva
              válida em outro.
            </>,
            <>
              {watch.excluded?.length ?? 0} monitor curves were excluded for
              quality. A star excluded from one sector can have a valid curve in
              another.
            </>,
          )}
        </p>
        <a href="./research/watch/index.json" download>
          {tr(
            "Baixar cobertura e motivos das exclusões",
            "Download coverage and exclusion reasons",
          )}
        </a>
      </details>
    </section>
  );
}
