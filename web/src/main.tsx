import { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/inter/latin-900.css";
import { en, t } from "./i18n";
import { go, Part, Router, Tabs } from "./routes";
import { Masthead } from "./Art";
import { Manifesto } from "./Manifesto";
import { Funnel } from "./Funnel";
import { Story } from "./Story";
import { Guide } from "./Guide";
import { Lab, type Request } from "./Lab";
import { Submission } from "./Submission";
import { Pixels } from "./Pixels";
import { Wide } from "./Wide";
import { Proof } from "./Proof";
import { Stack } from "./Stack";
import { Universe } from "./Universe";
import { Catalog } from "./Catalog";
import { Research } from "./Research";
import { Expansion } from "./Expansion";
import { Review } from "./Review";
import { Screening } from "./Screening";
import { CrossCheck } from "./CrossCheck";
import { Validation } from "./Validation";
import { Deep } from "./Deep";
import { Pipeline } from "./Pipeline";
import { Anomalies } from "./Anomalies";
import { Investigations } from "./Investigations";
import { Release } from "./Release";
import "./style.css";
import "./routes.css";

function App() {
  const [busy, setBusy] = useState(false),
    [request, ask] = useState<Request>();
  const choose = useCallback((target: string) => {
    ask({ target });
    go("observacoes");
  }, []);
  return (
    <Router>
      <a href="#guia" className="jumpGuide">
        {t("Pular para o guia", "Skip to the guide")}
      </a>
      <Masthead />
      <main className="wrap">
        <Tabs />
        <Part of="observacoes">
          <Manifesto />
          <Funnel />
          <Story />
          <Guide />
          <Lab {...{ request, busy, setBusy }} />
        </Part>
        <Part of="ampla">
          <Wide />
          <Stack />
          <Pixels />
          <Submission />
          <Proof />
        </Part>
        <Part of="universo">
          <Universe />
          <Catalog choose={choose} busy={busy} />
        </Part>
        <Part of={["pesquisa", "monitoramento"]}>
          <Research />
        </Part>
        <Part of="expansao">
          <Expansion />
          <Review />
          <Screening />
          <CrossCheck />
        </Part>
        <Part of="anomalias">
          <Anomalies />
          <Investigations />
        </Part>
        <Part of="validacao">
          <Validation />
          <Deep />
          <Pipeline />
          <Release />
        </Part>
        <footer>
          <a href="https://yucavalcante.com/#project-asteria">Open source</a> ·{" "}
          <a href="https://github.com/YUCAVALCANTE/project-asteria">GitHub</a> ·
          Kepler · MAST · NASA Exoplanet Archive · BLS v1 ·{" "}
          {t(
            "Uma detecção automática não confirma um planeta.",
            "An automatic detection does not confirm a planet.",
          )}{" "}
          <a href={en ? "./" : "./en.html"} hrefLang={en ? "pt-BR" : "en"}>
            {en ? "Português" : "English"}
          </a>
        </footer>
      </main>
    </Router>
  );
}
const root = createRoot(document.getElementById("root")!);
if (new URLSearchParams(location.search).has("codigo")) {
  import("./Book").then(({ default: Book }) => root.render(<Book />));
} else root.render(<App />);
