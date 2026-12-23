import { defineConfig } from "vite";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const files = [
  "catalog.json",
  "universe.json",
  ...[
    "expansion",
    "screen",
    "investigation",
    "gaia-check",
    "deep",
    "watch/index",
    "watch/pipeline",
    "watch/anomaly",
    "watch/orbits",
    "watch/dossiers",
    "watch/follow",
  ].map((name) => "research/" + name + ".json"),
];
function manifest() {
  let revision = null;
  try {
    revision = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    if (process.env.GITHUB_ACTIONS) throw Error("Revisão ausente");
  }
  return JSON.stringify(
    {
      version: "1.0.0",
      revision,
      files: files.map((path) => {
        const content = readFileSync("public/" + path);
        JSON.parse(content.toString());
        return {
          path,
          bytes: content.length,
          sha256: createHash("sha256").update(content).digest("hex"),
        };
      }),
    },
    null,
    2,
  );
}
export default defineConfig({
  build: { rolldownOptions: { input: ["index.html", "en.html"] } },
  server: { proxy: { "/api": "http://127.0.0.1:8765" } },
  plugins: [
    {
      name: "asteria-integrity",
      configureServer(server) {
        server.middlewares.use("/integrity.json", (_, res) => {
          res.setHeader("Content-Type", "application/json");
          res.end(manifest());
        });
      },
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "integrity.json",
          source: manifest(),
        });
      },
    },
  ],
});
