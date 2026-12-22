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
  n.toLocaleString("pt-BR", { maximumFractionDigits: 5 });
const date = (s: string) => new Date(s).toLocaleString("pt-BR");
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
        <i className="spectrum" />
        Etapa 06 · TESS / MAST
      </small>
      <div className="row">
        <h2>Monitoramento</h2>
        <a href="#rotina">Redes e Gaia ↓</a>
        {r && (
          <button onClick={download}>
            <Download />
            Baixar relatório
          </button>
        )}
      </div>
      {failed && (
        <p role="alert">
          Falha ao atualizar o monitor. Confira a coleta local.
        </p>
      )}
      {r && watch ? (
        <>
          <p>
            Última verificação em {date(reports[0].finished)} ·{" "}
            {reports[0].events.length} novas curvas nesta verificação ·{" "}
            {watch.records.length} no histórico.{" "}
            {import.meta.env.MODE === "pages"
              ? "O GitHub verifica novos setores toda segunda-feira. O relatório mantém a data da última coleta publicada."
              : "A consulta diária depende de o servidor local estar ativo com o monitor ligado."}
          </p>
          {watch.excluded?.length ? (
            <details>
              <summary>
                {watch.excluded.length} curvas excluídas por qualidade
              </summary>
              {watch.excluded.map((e) => (
                <p key={e.tic + "-" + e.sector}>
                  TIC {e.tic} · Setor {e.sector} · {e.reason}
                </p>
              ))}
            </details>
          ) : null}
          {reports[0].failures.length > 0 && r !== reports[0] && (
            <p role="alert">
              A verificação mais recente registrou falhas. Consulte seu
              relatório.
            </p>
          )}
          <div className="row">
            <select
              aria-label="Relatório de coleta"
              value={r.finished}
              onChange={(e) => {
                pick(e.target.value);
                filter("");
                select("");
              }}
            >
              {reports.map((v) => (
                <option key={v.finished} value={v.finished}>
                  {date(v.finished)} · {v.events.length} novas curvas
                </option>
              ))}
            </select>
            <span className="mono">
              {r.backfill
                ? "Ampliação de setores anteriores"
                : r.latest
                  ? "Último setor no índice · " + r.latest
                  : "Índice indisponível"}
            </span>
          </div>
          {unresolved.length > 0 && (
            <details open>
              <summary>{unresolved.length} falhas na coleta</summary>
              <p>
                {unresolved
                  .map((f) =>
                    f.replace(
                      "ValueError",
                      "produto incompatível com a análise",
                    ),
                  )
                  .join(" · ")}
              </p>
            </details>
          )}
          <div className="watchstats">
            {[
              ["", "Novas curvas"],
              ["Primeira observação", "Primeiro registro"],
              ["Período diferente", "Período diferente"],
              ["Período semelhante", "Período semelhante"],
              ["changes", "Classe alterada"],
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
                <small>{event.status}</small>
                <select
                  aria-label="Observação monitorada"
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
                    ? "Comparação com a observação anterior do mesmo TIC."
                    : "Primeira curva desta estrela no monitor e no lote inicial."}
                </p>
              </div>
              <div>
                <a href={"#investigacao/" + event.id}>
                  Investigar este sinal ↗
                </a>
                {event.previousId && (
                  <div className="watchline">
                    <span>Setor {event.previousSector}</span>
                    <strong>{fmt(event.previousPeriod!)} d</strong>
                    <span>{event.previous}</span>
                    <button onClick={() => open(event.previousId!)}>
                      Ver anterior
                    </button>
                  </div>
                )}
                <div className="watchline">
                  <span>Setor {event.id.split("-S")[1].split("-")[0]}</span>
                  <strong>{fmt(event.period)} d</strong>
                  <span>{event.category}</span>
                  <button className="primary" onClick={() => open(event.id)}>
                    Revisar sinal
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p>
              {r.events.length
                ? "Nenhum sinal neste filtro."
                : unresolved.length
                  ? "Nenhuma curva incorporada nesta tentativa."
                  : "Nenhum produto novo na amostra desta verificação."}
            </p>
          )}
          <p>
            Um <Term k="watch">período diferente</Term> indica uma repetição
            ainda não vista aqui para a estrela. Pode ser ruído ou um{" "}
            <Term k="harmonic">harmônico</Term>. Uma mudança de classe compara
            os picos principais dos setores, que podem vir de fenômenos
            distintos.
          </p>
          <details>
            <summary>Cobertura e limites</summary>
            <p>
              Acompanhamos os 24 alvos TESS do setor 1 quando reaparecem e até
              doze outros TICs por setor, escolhidos de forma reproduzível antes
              da análise. O ponto de partida inclui o setor 95 e os três setores
              recentes da coleta inicial. Usamos produtos SPOC de dois minutos.
              O histórico registra apenas o que entrou em cada execução. Uma
              mudança de classe também pode entrar nas contagens por período.
            </p>
          </details>
        </>
      ) : (
        !failed && <p>Carregando relatórios…</p>
      )}
    </section>
  );
}
