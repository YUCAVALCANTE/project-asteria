let worker: Worker | undefined;
let counter = 0;
export async function pages<T>(route: string, params: object): Promise<T> {
  const p = params as { target?: string; inject?: boolean };
  if (route !== "truth" && !p.inject) {
    const r = await fetch("./lab/" + p.target + ".json");
    if (!r.ok) throw Error("Observação indisponível. Recarregue a página.");
    return (await r.json())[route];
  }
  const w = (worker ??= new Worker("./simulator.js"));
  const id = ++counter;
  return new Promise<T>((resolve, reject) => {
    const ctrl = new AbortController();
    function fail() {
      ctrl.abort();
      reject(
        Error(
          "Não foi possível carregar o simulador. Confira a conexão e recarregue a página.",
        ),
      );
    }
    w.addEventListener("error", fail, { signal: ctrl.signal });
    w.addEventListener(
      "message",
      ({ data }) => {
        if (data.id !== id) return;
        ctrl.abort();
        if (data.error) fail();
        else resolve(data.result);
      },
      { signal: ctrl.signal },
    );
    w.postMessage({ id, route, params });
  });
}
