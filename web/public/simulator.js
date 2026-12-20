// Loaded only on explicit entry into the simulation.
const runtime = new URL("./runtime/",self.location.href).href;
let startup;
async function start() {
  importScripts(runtime + "pyodide.js");
  const py = await loadPyodide({ indexURL: runtime });
  await py.loadPackage(["astropy", "scipy", "requests"]);
  const res = await fetch("./lab/engine.zip");
  if (!res.ok) throw Error("engine");
  py.unpackArchive(await res.arrayBuffer(), "zip");
  py.runPython(`
from asteria.lab import simulate, preview, execute
import json
def request(route, params, key):
    global answer
    if route == "truth":
        if params["id"] != answer[0]:
            raise ValueError("Resposta indisponível")
        return answer[1]
    run=simulate(**params)
    if route=="preview":
        return preview(run)
    result,truth=execute(run)
    answer=(key,truth)
    return dict(result,id=key)
`);
  return py;
}
self.onmessage = async ({ data: { id, route, params } }) => {
  try {
    const py = await (startup ??= start());
    py.globals.set("payload", JSON.stringify(params));
    py.globals.set("route", route);
    py.globals.set("key", String(id));
    const result = JSON.parse(
      py.runPython(
        "json.dumps(request(route,json.loads(payload),key),allow_nan=False)",
      ),
    );
    self.postMessage({ id, result });
  } catch (e) {
    console.error(e);
    self.postMessage({ id, error: true });
  }
};

