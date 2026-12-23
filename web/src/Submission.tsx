import { t } from "./i18n";
import "./deep.css";
import "./proof.css";
import "./submission.css";

const base = "./research/watch/dossier-example";
const pages = [
  [
    t("Medidas e checagens", "Measurements and checks"),
    t(
      "Primeira página do dossiê, com os dados da estrela, do sinal e o resultado de cada checagem",
      "First page of the dossier, with the data of the star, of the signal and the result of each check",
    ),
  ],
  [
    t("Curvas de luz", "Light curves"),
    t(
      "Segunda página, com o brilho da estrela em dois setores e as quedas sobrepostas",
      "Second page, with the brightness of the star in two sectors and the dips laid over each other",
    ),
  ],
  [
    t("Pixels e limites", "Pixels and limits"),
    t(
      "Terceira página, com as imagens dos pixels, os limites da análise e os arquivos usados",
      "Third page, with the pixel images, the limits of the analysis and the files used",
    ),
  ],
];
const path = [
  [
    t("Revisão", "Review"),
    t(
      "O sinal forte chega por e-mail a quem mantém o projeto, com o dossiê. Nada é enviado a terceiros sem essa pessoa.",
      "The strong signal reaches the person who runs the project by e-mail, with the dossier. Nothing goes to third parties without them.",
    ),
  ],
  [
    t("Opinião de especialistas", "Expert opinion"),
    t(
      "O dossiê segue para a equipe científica do TESS ou para o fórum do Planet Hunters TESS, que é público.",
      "The dossier goes to the TESS science team or to the Planet Hunters TESS forum, which is public.",
    ),
  ],
  [
    t("Artigo", "Paper"),
    t(
      "Se o sinal resistir, a análise precisa sair em uma revista revisada por pares, em geral com novas observações.",
      "If the signal holds up, the analysis must be published in a peer-reviewed journal, usually with new observations.",
    ),
  ],
  [
    t("Registro oficial", "Official record"),
    t(
      "Só depois do artigo o ExoFOP, da NASA, aceita o candidato da comunidade.",
      "Only after the paper does NASA's ExoFOP accept the community candidate.",
    ),
  ],
];

export function Submission() {
  return (
    <section id="dossie" className="deep proof">
      <small>
        <i className="spectrum" />{" "}
        {t("Etapa 25 · Dossiê do candidato", "Stage 25 · Candidate dossier")}
      </small>
      <div className="row">
        <h2>
          {t(
            "O que acontece com um sinal forte?",
            "What happens to a strong signal?",
          )}
        </h2>
        <a href="?codigo=25">{t("Código da etapa 25 ↗", "Stage 25 code ↗")}</a>
      </div>
      <p>
        {t(
          "O Asteria reúne tudo o que mediu em um dossiê de três páginas, em inglês, para que um especialista possa julgar o sinal. Este exemplo usa o TOI-2384.01, um planeta já confirmado. Um candidato inédito não aparece aqui.",
          "Asteria gathers everything it measured in a three-page dossier, so that an expert can judge the signal. This example uses TOI-2384.01, a planet that is already confirmed. An unlisted candidate does not appear here.",
        )}
      </p>
      <div className="dsPages">
        {pages.map(([title, alt], i) => (
          <figure key={title}>
            <a href={base + ".pdf"}>
              <img
                src={`${base}-${i + 1}.webp`}
                alt={alt}
                width={909}
                height={1285}
                loading="lazy"
              />
            </a>
            <figcaption>{title}</figcaption>
          </figure>
        ))}
      </div>
      <p>
        <a href={base + ".pdf"}>
          {t(
            "Abrir o dossiê de exemplo (PDF)",
            "Open the example dossier (PDF)",
          )}
        </a>
      </p>
      <p>
        {t(
          "No exemplo, duas checagens falham, como deveriam. O planeta já está na lista oficial, e há outra estrela muito perto dele no céu. Por isso, ele não geraria um sinal forte.",
          "In the example, two checks fail, as they should. The planet is already on the official list, and there is another star very close to it in the sky. So it would not raise a strong signal.",
        )}
      </p>
      <h3>
        {t("O caminho até o registro", "The path to the official record")}
      </h3>
      <ol className="dsPath">
        {path.map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
