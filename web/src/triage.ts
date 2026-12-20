import type { SetData } from "./Research";

export const stages = [
  "Pendente",
  "Em revisão",
  "Acompanhar",
  "Arquivado",
] as const;
export type Stage = (typeof stages)[number];
export const methods = ["BLS", "RF", "CNN"] as const;
export const priorities = ["Alta", "Média", "Baixa"];
export const categories = [
  "Sinal consistente",
  "Alerta de eclipse",
  "Resultado dividido",
  "Poucas passagens",
  "Baixo suporte",
];
export type Entry = { key: string; at: string; status: Stage; note: string };
export const storeKey = "asteria.reviews.v1";

export function readLog(): Entry[] {
  const log = JSON.parse(localStorage.getItem(storeKey) ?? "[]");
  if (
    !Array.isArray(log) ||
    !log.every(
      (e) =>
        e &&
        typeof e.key === "string" &&
        typeof e.note === "string" &&
        stages.includes(e.status) &&
        typeof e.at === "string" &&
        Number.isFinite(Date.parse(e.at)),
    )
  )
    throw Error("Histórico inválido");
  return log;
}

export function triage(data: SetData) {
  const { report, rows, peaks } = data;
  const scores = new Map(report.items.map((item) => [item.id, item.score]));
  const list = rows.flatMap((row) => {
    const s = scores.get(row.id),
      p = peaks[row.id]?.peaks[0];
    if (
      !s ||
      !p ||
      !row.sha256 ||
      row.sha256 !== peaks[row.id].sha256 ||
      s.BLS !== p.snr ||
      methods.some(
        (k) => !Number.isFinite(s[k]) || !Number.isFinite(report.thresholds[k]),
      )
    )
      return [];
    const votes = methods.filter((k) => s[k] >= report.thresholds[k]).length;
    const category =
      p.events < 3
        ? 3
        : p.alerts.length
          ? 1
          : votes === 3
            ? 0
            : votes === 2
              ? 2
              : 4;
    const priority = category === 0 ? 0 : p.events >= 3 && votes >= 2 ? 1 : 2;
    const key = [report.version, row.id, row.sha256, p.period, p.epoch].join(
      "/",
    );
    return [{ key, row, p, s, votes, priority, category }];
  });
  return list.sort(
    (a, b) =>
      a.priority - b.priority ||
      b.votes - a.votes ||
      b.p.snr - a.p.snr ||
      a.row.id.localeCompare(b.row.id),
  );
}
export type SignalItem = ReturnType<typeof triage>[number];
