import { locale, say, t } from "./i18n";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import type { SetData } from "./Research";
import { Term } from "./Help";
import "./monitor.css";

type Change = {
  status: string;
  category: string;
  previous?: string;
  previousId?: string;
  previousPeriod?: number;
  previousSector?: number;
  changed: boolean;
};
type EventRow = Change & { id: string; period: number };
type Report = {
  backfill?: boolean;
  finished: string;
  latest: number | null;
  sectors: number[];
  events: EventRow[];
  failures: string[];
  excluded?: { tic: number; sector: number; reason: string }[];
};
export type GrowthTotals = {
  stars: number;
  curves: number;
  measurements: number;
  sectors: number[];
  repeated: number;
};
export type Watch = {
  growth?: { baseline: GrowthTotals; current: GrowthTotals; started: string };
  coverage?: Record<
    string,
    { url: string; limit?: number; selected: number[]; sample: number[] }
  >;
  thresholds: Record<string, number>;
  version: string;
  reports: Report[];
  excluded?: { tic: number; sector: number; reason: string }[];
  records: {
    row: SetData["rows"][number];
    score: Record<string, number>;
    peaks: SetData["peaks"][string]["peaks"];
    comparison: Change;
  }[];
};
export function useWatch(base?: SetData) {
  const [watch, update] = useState<Watch>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (!base) return;
    const ctrl = new AbortController();
    async function check() {
      try {
        const res = await fetch("./research/watch/index.json", {
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (!res.ok) throw Error();
        const w: Watch = await res.json();
        if (
          !w.reports.length ||
          !Array.isArray(w.records) ||
          w.version !== base!.report.version ||
          Object.entries(base!.report.thresholds).some(
            ([k, v]) => v !== w.thresholds[k],
          )
        )
          throw Error();
        if (!ctrl.signal.aborted) {
          update((old) =>
            old?.reports.at(-1)?.finished === w.reports.at(-1)?.finished
              ? old
              : w,
          );
          fail(false);
        }
      } catch {
        if (!ctrl.signal.aborted) fail(true);
      }
    }
    check();
    const timer = setInterval(check, 120000);
    return () => {
      clearInterval(timer);
      ctrl.abort();
    };
  }, [base]);
  return { watch, failed };
}
export function merge(base: SetData, watch: Watch): SetData {
  const peaks = { ...base.peaks },
    items = [...base.report.items],
    rows = [...base.rows];
  for (const i of watch.records) {
    rows.push(i.row);
    peaks[i.row.id] = { sha256: i.row.sha256, peaks: i.peaks };
    items.push({ id: i.row.id, score: i.score, rank: null });
  }
  return { rows, peaks, report: { ...base.report, items } };
}
const fmt = (n: number) =>
  n.toLocaleString(locale, { maximumFractionDigits: 5 });
const date = (s: string) => new Date(s).toLocaleString(locale);
const title = (id: string) =>
  id.split("-").slice(0, 2).join(" · ").replace("TIC", "TIC ");
export function Monitor({
  watch,
  failed,
  open,
}: {
  watch?: Watch;
  failed: boolean;
  open: (id: string) => void;
}) {
  const [when, pick] = useState(""),
    [mode, filter] = useState(""),
    [selected, select] = useState("");
  useEffect(() => {
    if ((watch || failed) && location.hash === "#monitoramento")
      document.getElementById("monitoramento")?.scrollIntoView();
  }, [watch, failed]);
  const reports = watch?.reports.slice().reverse() ?? [];
  const r =
    reports.find((v) => v.finished === when) ??
    reports.find((v) => v.events.length) ??
    reports[0];
  const list =
    r?.events.filter((e) =>
      mode === "changes" ? e.changed : !mode || mode === e.status,
    ) ?? [];
  const unresolved =
    r?.failures.filter(
      (f) =>
        !watch?.excluded?.some((x) =>
          f.startsWith("S" + x.sector + " TIC " + x.tic + " · "),
        ),
    ) ?? [];
  const event = list.find((e) => e.id === selected) ?? list[0];
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              version: watch?.version,
              thresholds: watch?.thresholds,
              report: r,
              excluded: watch?.excluded,
              products: watch?.records.filter((i) =>
                r.events.some((e) => e.id === i.row.id),
              ),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "asteria-tess-" + r.finished.slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section id="monitoramento" className="monitor">
      <small>
        {t(
          <>
            <i className="spectrum" />
            Etapa 06 · TESS / MAST
          </>,
          <>
            <i className="spectrum" /> Stage 06 · TESS / MAST
          </>,
        )}
      </small>
      <div className="row">
        <h2>{t("Monitoramento", "Monitoring")}</h2>
        <a href="#rotina">{t("Redes e Gaia →", "Networks and Gaia →")}</a>
        {r && (
          <button onClick={download}>
            <Download />
            {t("Baixar relatório", "Download report")}
          </button>
        )}
      </div>
      {failed && (
        <p role="alert">
          {t(
            "Falha ao atualizar o monitor. Confira a coleta local.",
            "Could not update the monitor. Check the local collection.",
          )}
        </p>
      )}
      {r && watch ? (
        <>
          <p>
            {t(
              <>
                Última verificação em {date(reports[0].finished)} ·{" "}
                {reports[0].events.length} novas curvas nesta verificação ·{" "}
                {watch.records.length} no histórico.{" "}
                {import.meta.env.MODE === "pages"
                  ? "O GitHub procura novos setores todos os dias. O relatório mantém a data da última coleta publicada."
                  : "A consulta diária depende de o servidor local estar ativo com o monitor ligado."}
              </>,
              <>
                Last checked on {date(reports[0].finished)} ·{" "}
                {reports[0].events.length} new curves in this check ·{" "}
                {watch.records.length} in the history.{" "}
                {import.meta.env.MODE === "pages"
                  ? "GitHub looks for new sectors every day. The report keeps the date of the last published collection."
                  : "The daily check needs the local server running with the monitor on."}
              </>,
            )}
          </p>
          {watch.excluded?.length ? (
            <details>
              <summary>
                {t(
                  <>{watch.excluded.length} curvas excluídas por qualidade</>,
                  <>{watch.excluded.length} curves excluded for quality</>,
                )}
              </summary>
              {watch.excluded.map((e) => (
                <p key={e.tic + "-" + e.sector}>
                  {t(
                    <>
                      TIC {e.tic} · Setor {e.sector} · {e.reason}
                    </>,
                    <>
                      TIC {e.tic} · Sector {e.sector} · {say(e.reason)}
                    </>,
                  )}
                </p>
              ))}
            </details>
          ) : null}
          {reports[0].failures.length > 0 && r !== reports[0] && (
            <p role="alert">
              {t(
                "A verificação mais recente registrou falhas. Consulte seu relatório.",
                "The latest check recorded failures. See its report.",
              )}
            </p>
          )}
          <div className="row">
            <select
              aria-label={t("Relatório de coleta", "Collection report")}
              value={r.finished}
              onChange={(e) => {
                pick(e.target.value);
                filter("");
                select("");
              }}
            >
              {reports.map((v) => (
                <option key={v.finished} value={v.finished}>
                  {t(
                    <>
                      {date(v.finished)} · {v.events.length} novas curvas
                    </>,
                    <>
                      {date(v.finished)} · {v.events.length} new curves
                    </>,
                  )}
                </option>
              ))}
            </select>
            <span className="mono">
              {r.backfill
                ? t(
                    "Ampliação de setores anteriores",
                    "Extension of earlier sectors",
                  )
                : r.latest
                  ? t(
                      "Último setor no índice · ",
                      "Last sector in the index · ",
                    ) + r.latest
                  : t("Índice indisponível", "Index unavailable")}
            </span>
          </div>
          {unresolved.length > 0 && (
            <details open>
              <summary>
                {t(
                  <>{unresolved.length} falhas na coleta</>,
                  <>{unresolved.length} collection failures</>,
                )}
              </summary>
              <p>
                {unresolved
                  .map((f) =>
                    f.replace(
                      "ValueError",
                      t(
                        "produto incompatível com a análise",
                        "product not compatible with the analysis",
                      ),
                    ),
                  )
                  .join(" · ")}
              </p>
            </details>
          )}
          <div className="watchstats">
            {[
              ["", t("Novas curvas", "New curves")],
              ["Primeira observação", t("Primeiro registro", "First record")],
              ["Período diferente", t("Período diferente", "Different period")],
              ["Período semelhante", t("Período semelhante", "Similar period")],
              ["changes", t("Classe alterada", "Class changed")],
            ].map(([v, label]) => (
              <button
                key={label}
                aria-pressed={mode === v}
                onClick={() => {
                  filter(v);
                  select("");
                }}
              >
                <strong>
                  {
                    r.events.filter((e) =>
                      v === "changes" ? e.changed : !v || v === e.status,
                    ).length
                  }
                </strong>
                {label}
              </button>
            ))}
          </div>
          {event ? (
            <div className="watchdetail">
              <div>
                <small>{say(event.status)}</small>
                <select
                  aria-label={t(
                    "Observação monitorada",
                    "Monitored observation",
                  )}
                  value={event.id}
                  onChange={(e) => select(e.target.value)}
                >
                  {list.map((e) => (
                    <option key={e.id} value={e.id}>
                      {title(e.id)}
                    </option>
                  ))}
                </select>
                <p>
                  {event.previousId
                    ? t(
                        "Comparação com a observação anterior do mesmo TIC.",
                        "Compared with the previous observation of the same TIC.",
                      )
                    : t(
                        "Primeira curva desta estrela no monitor e no lote inicial.",
                        "First curve of this star in the monitor and the initial batch.",
                      )}
                </p>
              </div>
              <div>
                <a href={"#investigacao/" + event.id}>
                  {t("Investigar este sinal ↗", "Investigate this signal ↗")}
                </a>
                {event.previousId && (
                  <div className="watchline">
                    <span>
                      {t(
                        <>Setor {event.previousSector}</>,
                        <>Sector {event.previousSector}</>,
                      )}
                    </span>
                    <strong>{fmt(event.previousPeriod!)} d</strong>
                    <span>{say(event.previous!)}</span>
                    <button onClick={() => open(event.previousId!)}>
                      {t("Ver anterior", "See previous")}
                    </button>
                  </div>
                )}
                <div className="watchline">
                  <span>
                    {t(
                      <>Setor {event.id.split("-S")[1].split("-")[0]}</>,
                      <>Sector {event.id.split("-S")[1].split("-")[0]}</>,
                    )}
                  </span>
                  <strong>{fmt(event.period)} d</strong>
                  <span>{say(event.category)}</span>
                  <button className="primary" onClick={() => open(event.id)}>
                    {t("Revisar sinal", "Review signal")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p>
              {r.events.length
                ? t("Nenhum sinal neste filtro.", "No signal in this filter.")
                : unresolved.length
                  ? t(
                      "Nenhuma curva incorporada nesta tentativa.",
                      "No curve added in this attempt.",
                    )
                  : t(
                      "Nenhum produto novo na amostra desta verificação.",
                      "No new product in the sample of this check.",
                    )}
            </p>
          )}
          <p>
            {t(
              <>
                Um <Term k="watch">período diferente</Term> indica uma repetição
                ainda não vista aqui para a estrela. Pode ser ruído ou um{" "}
                <Term k="harmonic">harmônico</Term>. Uma mudança de classe
                compara os picos principais dos setores, que podem vir de
                fenômenos distintos.
              </>,
              <>
                A <Term k="watch">different period</Term> means a repetition not
                seen here before for this star. It can be noise or a{" "}
                <Term k="harmonic">harmonic</Term>. A class change compares the
                main peaks of the sectors, which may come from different
                phenomena.
              </>,
            )}
          </p>
          <details>
            <summary>{t("Cobertura e limites", "Coverage and limits")}</summary>
            <p>
              {t(
                "Acompanhamos os 24 alvos TESS do setor 1 quando reaparecem e até doze outros TICs por setor, escolhidos de forma reproduzível antes da análise. O ponto de partida inclui o setor 95 e os três setores recentes da coleta inicial. Usamos produtos SPOC de dois minutos. O histórico registra apenas o que entrou em cada execução. Uma mudança de classe também pode entrar nas contagens por período.",
                "We follow the 24 TESS targets from sector 1 when they reappear and up to twelve other TICs per sector, chosen reproducibly before the analysis. The starting point includes sector 95 and the three recent sectors of the initial collection. We use two-minute SPOC products. The history records only what went into each run. A class change can also be included in the period counts.",
              )}
            </p>
          </details>
        </>
      ) : (
        !failed && <p>{t("Carregando relatórios…", "Loading reports…")}</p>
      )}
    </section>
  );
}
