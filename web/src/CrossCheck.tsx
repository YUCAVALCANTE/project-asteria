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
  v.toLocaleString("pt-BR", { maximumFractionDigits: 5 });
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
        <i className="spectrum" />
        Etapa 12 · Kepler × Gaia DR3
      </small>
      <div className="row">
        <h2>Dois olhares, um ritmo</h2>
        <a href="./?codigo=12">Método e código ↗</a>
      </div>
      <p>
        O Kepler mediu variações de brilho. O Gaia acompanhou o movimento das
        estrelas. Será que os dois registros se repetem no mesmo intervalo?
      </p>
      {!data ? (
        <p role="status">
          {failed
            ? "Consulta indisponível. Recarregue a página."
            : "Lendo a amostra…"}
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
                    ["Kepler · dias", fmt(t.period)],
                    ["Gaia · dias", fmt(o.days)],
                    ["Diferença relativa", fmt(o.difference * 100) + "%"],
                  ].map(([k, v]) => (
                    <div key={k}>
                      {k}
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <p>
                  O Gaia indica uma solução <Term k="sbone">{o.type}</Term>. A
                  diferença é de cerca de{" "}
                  {Math.round(Math.abs(o.days - t.period) * 1440)} minutos por
                  ciclo. Vale investigar se uma estrela companheira explica a
                  queda de luz. Ainda não sabemos qual é a natureza da
                  companheira.
                </p>
                <p>
                  Incerteza do período Gaia ± {fmt(o.error ?? 0)} dia. O valor
                  do Kepler está arredondado. A proximidade entre os períodos,
                  por si só, não prova que os eventos têm a mesma causa.
                </p>
                <a href={"#revisao/" + t.kic}>Examinar o sinal ↗</a> ·{" "}
                <a href={"#ia/" + t.kic}>Ver triagem ↗</a>
              </article>
            )),
          )}
          <p>
            Amostra fixa de {data.targets.length} estrelas consultada em{" "}
            {new Date(data.at).toLocaleDateString("pt-BR")}. Buscamos uma única
            fonte a até um <Term k="arcsecond">segundo de arco</Term> da posição
            Kepler. A posição é uma pista de identidade. A ausência de órbita
            publicada não exclui uma companheira.
          </p>
          {data.targets.map((t) => (
            <div className="orbitrow" key={t.kic}>
              <a href={t.product}>KIC {t.kic} ↗</a>
              <span>{fmt(t.period)} dias</span>
              <span>
                {t.match ? fmt(t.match.arcsec) + "″" : "Sem associação única"}
              </span>
              <span>
                {t.orbits.map((o) => o.type).join(", ") ||
                  "Sem órbita associada"}
              </span>
            </div>
          ))}
          <p>
            <a href={url} download>
              Baixar consultas e resultados
            </a>{" "}
            ·{" "}
            <a href="https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/sec_dm_non--single_stars_tables/ssec_dm_nss_two_body_orbit.html">
              Órbitas Gaia · ESA ↗
            </a>
          </p>
        </>
      )}
    </section>
  );
}
