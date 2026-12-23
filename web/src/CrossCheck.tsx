import { locale, t as tr } from "./i18n";
import { useState, useEffect } from "react";
import { Term } from "./Help";
import "./cross.css";
type Target = {
  kic: string;
  period: number;
  match: null | { id: string; arcsec: number };
  product: string;
  orbits: {
    type: string;
    days: number;
    error: number | null;
    difference: number;
  }[];
};
const fmt = (v: number) =>
  v.toLocaleString(locale, { maximumFractionDigits: 5 });
const url = "./research/gaia-check.json";
export function CrossCheck() {
  const [data, set] = useState<{ targets: Target[]; at: string } | null>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    fetch(url)
      .then((r) => r.json())
      .then((report) => {
        if (
          !Array.isArray(report?.targets) ||
          !report.targets.every(
            (t: Target) =>
              Array.isArray(t?.orbits) && Number.isFinite(t.period),
          )
        )
          throw Error("Dados Gaia inválidos");
        set(report);
      })
      .catch(() => fail(true));
  }, []);
  return (
    <section id="gaia" className="multisector">
      <small>
        {tr(
          <>
            <i className="spectrum" />
            Etapa 12 · Kepler × Gaia DR3
          </>,
          <>
            <i className="spectrum" /> Stage 12 · Kepler × Gaia DR3
          </>,
        )}
      </small>
      <div className="row">
        <h2>{tr("Dois olhares, um ritmo", "Two views, one rhythm")}</h2>
        <a href="?codigo=12">{tr("Método e código ↗", "Method and code ↗")}</a>
      </div>
      <p>
        {tr(
          "O Kepler mediu variações de brilho. O Gaia acompanhou o movimento das estrelas. Será que os dois registros se repetem no mesmo intervalo?",
          "Kepler measured changes in brightness. Gaia followed the motion of the stars. Do the two records repeat at the same interval?",
        )}
      </p>
      {!data ? (
        <p role="status">
          {failed
            ? tr(
                "Consulta indisponível. Recarregue a página.",
                "Query unavailable. Reload the page.",
              )
            : tr("Lendo a amostra…", "Reading the sample…")}
        </p>
      ) : (
        <>
          {data.targets.map((t) =>
            t.orbits.map((o) => (
              <article className="orbitpair" key={t.kic + o.type}>
                <small>
                  KIC {t.kic} · Gaia DR3 {t.match?.id}
                </small>
                <div>
                  {[
                    [tr("Kepler · dias", "Kepler · days"), fmt(t.period)],
                    [tr("Gaia · dias", "Gaia · days"), fmt(o.days)],
                    [
                      tr("Diferença relativa", "Relative difference"),
                      fmt(o.difference * 100) + "%",
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      {k}
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <p>
                  {tr(
                    <>
                      O Gaia indica uma solução <Term k="sbone">{o.type}</Term>.
                      A diferença é de cerca de{" "}
                      {Math.round(Math.abs(o.days - t.period) * 1440)} minutos
                      por ciclo. Vale investigar se uma estrela companheira
                      explica a queda de luz. Ainda não sabemos qual é a
                      natureza da companheira.
                    </>,
                    <>
                      Gaia reports an <Term k="sbone">{o.type}</Term> solution.
                      The difference is about{" "}
                      {Math.round(Math.abs(o.days - t.period) * 1440)} minutes
                      per cycle. It is worth investigating whether a companion
                      star explains the dip in light. We do not know the nature
                      of the companion yet.
                    </>,
                  )}
                </p>
                <p>
                  {tr(
                    <>
                      Incerteza do período Gaia ± {fmt(o.error ?? 0)} dia. O
                      valor do Kepler está arredondado. A proximidade entre os
                      períodos, por si só, não prova que os eventos têm a mesma
                      causa.
                    </>,
                    <>
                      Uncertainty of the Gaia period ± {fmt(o.error ?? 0)} day.
                      The Kepler value is rounded. Similar periods do not, on
                      their own, prove that the events have the same cause.
                    </>,
                  )}
                </p>
                <a href={"#revisao/" + t.kic}>
                  {tr("Examinar o sinal ↑", "Examine the signal ↑")}
                </a>{" "}
                ·{" "}
                <a href={"#ia/" + t.kic}>
                  {tr("Ver triagem ↑", "See the screening ↑")}
                </a>
              </article>
            )),
          )}
          <p>
            {tr(
              <>
                Amostra fixa de {data.targets.length} estrelas consultada em{" "}
                {new Date(data.at).toLocaleDateString(locale)}. Buscamos uma
                única fonte a até um <Term k="arcsecond">segundo de arco</Term>{" "}
                da posição Kepler. A posição é uma pista de identidade. A
                ausência de órbita publicada não exclui uma companheira.
              </>,
              <>
                Fixed sample of {data.targets.length} stars queried on{" "}
                {new Date(data.at).toLocaleDateString(locale)}. We looked for a
                single source within one <Term k="arcsecond">arcsecond</Term> of
                the Kepler position. Position is a hint of identity. The lack of
                a published orbit does not rule out a companion.
              </>,
            )}
          </p>
          {data.targets.map((t) => (
            <div className="orbitrow" key={t.kic}>
              <a href={t.product}>KIC {t.kic} ↗</a>
              <span>
                {tr(<>{fmt(t.period)} dias</>, <>{fmt(t.period)} days</>)}
              </span>
              <span>
                {t.match
                  ? fmt(t.match.arcsec) + "″"
                  : tr("Sem associação única", "No unique match")}
              </span>
              <span>
                {t.orbits.map((o) => o.type).join(", ") ||
                  tr("Sem órbita associada", "No associated orbit")}
              </span>
            </div>
          ))}
          <p>
            <a href={url} download>
              {tr(
                "Baixar consultas e resultados",
                "Download queries and results",
              )}
            </a>{" "}
            ·{" "}
            <a href="https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/sec_dm_non--single_stars_tables/ssec_dm_nss_two_body_orbit.html">
              {tr("Órbitas Gaia · ESA ↗", "Gaia orbits · ESA ↗")}
            </a>
          </p>
        </>
      )}
    </section>
  );
}
