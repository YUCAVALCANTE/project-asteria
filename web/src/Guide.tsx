import { t } from "./i18n";
import "./guide.css";
const links = [
  [
    "observacoes",
    t("Como se lê a luz?", "How do you read light?"),
    t(
      "Percorra o gráfico com as setas. Cada passo mostra uma medição. Home e End levam aos extremos.",
      "Move through the chart with the arrow keys. Each step shows one measurement. Home and End jump to the ends.",
    ),
  ],
  [
    "monitoramento",
    t("O que mudou?", "What changed?"),
    t(
      "Veja as observações do TESS e a data da coleta mais recente.",
      "See the TESS observations and the date of the latest collection.",
    ),
  ],
  [
    "expansao",
    t("Por onde começar?", "Where do I start?"),
    t(
      "Explore a fila de sinais ordenada para revisão humana.",
      "Explore the queue of signals sorted for human review.",
    ),
  ],
  [
    "revisao",
    t("Será um eclipse?", "Could it be an eclipse?"),
    t(
      "Confira se as quedas de brilho se alternam em profundidade.",
      "Check whether the dips in brightness alternate in depth.",
    ),
  ],
  [
    "ia",
    t("O que a IA sugere?", "What does the AI suggest?"),
    t(
      "Compare as quatro interpretações do modelo para um sinal.",
      "Compare the four interpretations the model gives for a signal.",
    ),
  ],
  [
    "gaia",
    t("Outra missão viu algo?", "Did another mission see it?"),
    t(
      "Compare o ritmo do brilho com o movimento da estrela.",
      "Compare the rhythm of the brightness with the motion of the star.",
    ),
  ],
  [
    "validacao",
    t("Quanto a IA erra?", "How often is the AI wrong?"),
    t(
      "Consulte os resultados em estrelas separadas para teste.",
      "See the results on stars set aside for testing.",
    ),
  ],
  [
    "universo",
    t("Onde fica a estrela?", "Where is the star?"),
    t(
      "Explore a vizinhança dos alvos no mapa.",
      "Explore the neighborhood of the targets on the map.",
    ),
  ],
];
export function Guide() {
  return (
    <details className="guide" id="guia">
      <summary>
        <span>
          {t(
            <>
              <i className="spectrum" /> Guia de leitura
            </>,
            <>
              <i className="spectrum" /> Reading guide
            </>,
          )}
        </span>
      </summary>
      <div>
        {links.map(([id, title, caption], index) => (
          <a key={id} href={"#" + id}>
            <small>{String(index + 1).padStart(2, "0")} →</small>
            <span>{title}</span>
            {caption}
          </a>
        ))}
      </div>
      <p>
        {t(
          <>
            Toque nos termos sublinhados ou use Tab para ver as explicações. Esc
            fecha a ajuda. <a href="#casos">Investigações →</a> ·{" "}
            <a href="#anomalias">Anomalias →</a> ·{" "}
            <a href="#rotina">Rotina científica →</a> ·{" "}
            <a href="#redes">Comparar redes →</a> ·{" "}
            <a href="#cobertura">Cobertura TESS →</a> ·{" "}
            <a href="#versao">Conferir dados →</a> ·{" "}
            <a href="?codigo=13">Como funciona a interface ↗</a>
          </>,
          <>
            Tap the underlined terms or use Tab to see explanations. Esc closes
            the help. <a href="#casos">Investigations →</a> ·{" "}
            <a href="#anomalias">Anomalies →</a> ·{" "}
            <a href="#rotina">Science routine →</a> ·{" "}
            <a href="#redes">Compare networks →</a> ·{" "}
            <a href="#cobertura">TESS coverage →</a> ·{" "}
            <a href="#versao">Check the data →</a> ·{" "}
            <a href="?codigo=13">How the interface works ↗</a>
          </>,
        )}
      </p>
    </details>
  );
}
