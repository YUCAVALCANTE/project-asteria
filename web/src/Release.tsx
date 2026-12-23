import { say, t } from "./i18n";
import { useState } from "react";
import "./release.css";
const repo = "https://github.com/YUCAVALCANTE/project-asteria";
type Entry = { path: string; bytes: number; sha256: string };
async function read(path: string) {
  const res = await fetch("./" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw Error(path);
  return res;
}
async function verify(f: Entry) {
  try {
    const bytes = await (await read(f.path)).arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    return {
      path: f.path,
      status:
        bytes.byteLength === f.bytes && hash === f.sha256
          ? "Confere"
          : "Divergente",
    };
  } catch {
    return { path: f.path, status: t("Não verificado", "Not checked") };
  }
}
export function Release() {
  const [results, update] = useState<{ path: string; status: string }[]>([]);
  const [busy, run] = useState(false),
    [msg, tell] = useState(""),
    [revision, setRevision] = useState("");
  async function check() {
    run(true);
    update([]);
    tell(t("Comparando os arquivos…", "Comparing the files…"));
    setRevision("");
    try {
      const m = await (await read("integrity.json")).json();
      if (
        !Array.isArray(m.files) ||
        m.files.length !== 13 ||
        new Set(m.files.map((f: Entry) => f.path)).size !== 13 ||
        !m.files.every((f: Entry) => /^[a-z0-9/-]+\.json$/.test(f.path))
      )
        throw Error();
      const rows = await Promise.all(m.files.map(verify));
      const good = rows.filter((r) => r.status === "Confere").length;
      update(rows);
      setRevision(m.revision);
      tell(
        good +
          t(" de ", " of ") +
          rows.length +
          t(" arquivos conferem.", " files match.") +
          (good !== rows.length
            ? t(
                " Repita a verificação antes de usar os resultados.",
                " Repeat the check before using the results.",
              )
            : ""),
      );
    } catch {
      tell(
        t(
          "Não foi possível ler a lista desta edição. Tente novamente.",
          "Could not read the list for this edition. Try again.",
        ),
      );
    } finally {
      run(false);
    }
  }
  return (
    <section className="edition" id="versao">
      <small>
        {t(
          <>
            <i className="spectrum" /> Etapa 14 · Asteria 1.0.0
          </>,
          <>
            <i className="spectrum" /> Stage 14 · Asteria 1.0.0
          </>,
        )}
      </small>
      <h2>{t("Confira os dados", "Check the data")}</h2>
      <p>
        {t(
          "A cada publicação, calculamos uma impressão digital (SHA-256) de treze arquivos do catálogo, mapa, monitor e estudos. Seu navegador pode baixá-los e comparar cada um com a lista desta edição. A conferência detecta diferenças nos arquivos. A interpretação científica continua aberta à revisão.",
          "At each publication, we calculate a digital fingerprint (SHA-256) of thirteen files from the catalog, map, monitor and studies. Your browser can download them and compare each one with the list for this edition. The check detects differences in the files. The scientific interpretation remains open to review.",
        )}
      </p>
      <div>
        <button onClick={check} disabled={busy}>
          {busy
            ? t("Verificando…", "Checking…")
            : msg
              ? t("Verificar novamente", "Check again")
              : t("Verificar arquivos", "Check files")}
        </button>
        <a href="./integrity.json" download>
          {t("Baixar lista", "Download list")}
        </a>
        <a href="?codigo=14">{t("Método e código ↗", "Method and code ↗")}</a>
      </div>
      <p role="status">{msg}</p>
      {results.map((r) => (
        <div className="filecheck" key={r.path}>
          <a href={"./" + r.path}>{r.path}</a>
          <span>{say(r.status)}</span>
        </div>
      ))}
      <p>
        {revision && (
          <a href={repo + "/tree/" + revision}>
            {t(
              <>Revisão {revision.slice(0, 8)} ↗ ·</>,
              <>Revision {revision.slice(0, 8)} ↗ ·</>,
            )}{" "}
          </a>
        )}
        <a href={repo + "/blob/" + (revision || "main") + "/RUNBOOK.md"}>
          {t("Reproduzir os estudos ↗", "Reproduce the studies ↗")}
        </a>{" "}
        · <a href={repo + "/releases"}>{t("Versões ↗", "Versions ↗")}</a>
      </p>
    </section>
  );
}
