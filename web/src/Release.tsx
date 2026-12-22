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
    return { path: f.path, status: "Não verificado" };
  }
}
export function Release() {
  const [results, update] = useState<{ path: string; status: string }[]>([]);
  const [busy, run] = useState(false),
    [msg, say] = useState(""),
    [revision, setRevision] = useState("");
  async function check() {
    run(true);
    update([]);
    say("Comparando os arquivos…");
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
      say(
        good +
          " de " +
          rows.length +
          " arquivos conferem." +
          (good !== rows.length
            ? " Repita a verificação antes de usar os resultados."
            : ""),
      );
    } catch {
      say("Não foi possível ler a lista desta edição. Tente novamente.");
    } finally {
      run(false);
    }
  }
  return (
    <section className="edition" id="versao">
      <small>
        <i className="spectrum" /> Etapa 14 · Asteria 1.0.0
      </small>
      <h2>Confira os dados</h2>
      <p>
        A cada publicação, calculamos uma impressão digital (SHA-256) de treze
        arquivos do catálogo, mapa, monitor e estudos. Seu navegador pode
        baixá-los e comparar cada um com a lista desta edição. A conferência
        detecta diferenças nos arquivos. A interpretação científica continua
        aberta à revisão.
      </p>
      <div>
        <button onClick={check} disabled={busy}>
          {busy
            ? "Verificando…"
            : msg
              ? "Verificar novamente"
              : "Verificar arquivos"}
        </button>
        <a href="./integrity.json" download>
          Baixar lista
        </a>
        <a href="./?codigo=14">Método e código ↗</a>
      </div>
      <p role="status">{msg}</p>
      {results.map((r) => (
        <div className="filecheck" key={r.path}>
          <a href={"./" + r.path}>{r.path}</a>
          <span>{r.status}</span>
        </div>
      ))}
      <p>
        {revision && (
          <a href={repo + "/tree/" + revision}>
            Revisão {revision.slice(0, 8)} ↗ ·{" "}
          </a>
        )}
        <a href={repo + "/blob/" + (revision || "main") + "/RUNBOOK.md"}>
          Reproduzir os estudos ↗
        </a>{" "}
        · <a href={repo + "/releases"}>Versões ↗</a>
      </p>
    </section>
  );
}
