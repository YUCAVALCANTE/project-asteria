import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { t } from "./i18n";

export type Page = "aprender" | "explorar" | "investigar";
type View = { id: string; page: Page; label: string; sections: string[] };

export const pageNames: Record<Page, string> = {
  aprender: t("Aprender", "Learn"),
  explorar: t("Explorar", "Explore"),
  investigar: t("Investigar", "Investigate"),
};
// Every section belongs to one view. Old links such as #prova keep working.
export const views: View[] = [
  {
    id: "aprender",
    page: "aprender",
    label: pageNames.aprender,
    sections: ["funil", "exemplo", "guia", "observacoes"],
  },
  {
    id: "busca",
    page: "explorar",
    label: t("A busca", "The search"),
    sections: ["ampla", "soma", "pixels", "dossie", "prova"],
  },
  {
    id: "ceu",
    page: "explorar",
    label: t("Mapa e catálogo", "Map and catalog"),
    sections: ["universo", "catalogo"],
  },
  {
    id: "sinais",
    page: "investigar",
    label: t("Sinais", "Signals"),
    sections: ["pesquisa", "descobertas", "investigacao"],
  },
  {
    id: "tess",
    page: "investigar",
    label: "TESS",
    sections: ["monitoramento", "cobertura", "ampliacao", "multissetorial"],
  },
  {
    id: "kepler",
    page: "investigar",
    label: "Kepler",
    sections: ["expansao", "revisao", "ia", "gaia"],
  },
  {
    id: "estranhos",
    page: "investigar",
    label: t("Anomalias e casos", "Anomalies and cases"),
    sections: ["anomalias", "casos", "literatura"],
  },
  {
    id: "bastidores",
    page: "investigar",
    label: t("IA e rotina", "AI and routine"),
    sections: ["validacao", "redes", "rotina", "versao"],
  },
];
const anchor = () => decodeURIComponent(location.hash.slice(1)).split("/")[0];
function resolve(id: string) {
  return (
    views.find((v) => v.id === id || v.sections.includes(id)) ??
    views.find((v) => v.page === id) ??
    views[0]
  );
}

const Current = createContext(views[0]);
export const useView = () => useContext(Current);

/** Move to a section on any page. Listeners of hashchange see the new hash. */
export function go(hash: string) {
  const target = "#" + hash;
  if (location.hash !== target) history.pushState(null, "", target);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** Following a link also takes keyboard and screen reader users to the section. */
function focus(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

/** Keep the target aligned while the panels above it finish loading. */
function align(id: string) {
  const ctrl = new AbortController();
  const place = () =>
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  const observer = new ResizeObserver(place);
  const timer = window.setTimeout(stop, 15000);
  function stop() {
    observer.disconnect();
    ctrl.abort();
    clearTimeout(timer);
  }
  place();
  observer.observe(document.body);
  for (const type of ["wheel", "pointerdown", "touchstart", "keydown"])
    window.addEventListener(type, stop, { signal: ctrl.signal, passive: true });
  return stop;
}

export function Router({ children }: { children: ReactNode }) {
  const [view, set] = useState(() => resolve(anchor()));
  useEffect(() => {
    let stop = () => {};
    let shown = resolve(anchor());
    function follow() {
      stop();
      stop = () => {};
      const id = anchor(),
        next = resolve(id),
        moved = next !== shown;
      shown = next;
      // Sections listen to hashchange too, and must already be on screen.
      flushSync(() => set(next));
      if (next.sections.includes(id)) {
        focus(id);
        stop = align(id);
      } else if (moved || !id || id === next.id || id === next.page)
        window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (location.hash) follow();
    window.addEventListener("hashchange", follow, true);
    return () => {
      stop();
      window.removeEventListener("hashchange", follow, true);
    };
  }, []);
  useEffect(() => {
    document.title =
      view.page === "aprender"
        ? t("Asteria · Em busca de planetas", "Asteria · Searching for planets")
        : pageNames[view.page] + " · " + view.label + " · Asteria";
  }, [view]);
  return <Current value={view}>{children}</Current>;
}

/** Mount a section on the first visit to its view, then only hide it. */
export function Part({
  of,
  children,
}: {
  of: string | string[];
  children: ReactNode;
}) {
  const view = useView();
  const active = [of].flat().some((id) => view.sections.includes(id));
  const [seen, mark] = useState(active);
  if (active && !seen) mark(true);
  return seen ? <div hidden={!active}>{children}</div> : null;
}

export function Tabs() {
  const view = useView();
  const tabs = views.filter((v) => v.page === view.page);
  if (view.page === "aprender") return null;
  return (
    <div className="pageHead">
      <h1>
        {view.page === "explorar"
          ? t("Explore o céu e a busca", "Explore the sky and the search")
          : t("Investigue os sinais", "Investigate the signals")}
      </h1>
      <p>
        {view.page === "explorar"
          ? t(
              "Veja quantas estrelas já examinamos, o que a busca consegue achar e onde ficam os planetas conhecidos.",
              "See how many stars we have examined, what the search can find and where the known planets are.",
            )
          : t(
              "Aqui ficam as curvas, os testes e as dúvidas de cada sinal. É a área mais técnica do Asteria.",
              "The curves, tests and open questions for each signal live here. This is the most technical part of Asteria.",
            )}
      </p>
      <nav className="tabs" aria-label={t("Seções da página", "Page sections")}>
        {tabs.map((v) => (
          <a
            key={v.id}
            href={"#" + v.id}
            aria-current={v === view ? "page" : undefined}
          >
            {v.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
