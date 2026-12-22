import "./guide.css";
const links = [
  [
    "observacoes",
    "Como se lê a luz?",
    "Percorra o gráfico com as setas. Cada passo mostra uma medição. Home e End levam aos extremos.",
  ],
  [
    "monitoramento",
    "O que mudou?",
    "Veja as observações do TESS e a data da coleta mais recente.",
  ],
  [
    "expansao",
    "Por onde começar?",
    "Explore a fila de sinais ordenada para revisão humana.",
  ],
  [
    "revisao",
    "Será um eclipse?",
    "Confira se as quedas de brilho se alternam em profundidade.",
  ],
  [
    "ia",
    "O que a IA sugere?",
    "Compare as quatro interpretações do modelo para um sinal.",
  ],
  [
    "gaia",
    "Outra missão viu algo?",
    "Compare o ritmo do brilho com o movimento da estrela.",
  ],
  [
    "validacao",
    "Quanto a IA erra?",
    "Consulte os resultados em estrelas separadas para teste.",
  ],
  [
    "universo",
    "Onde fica a estrela?",
    "Explore a vizinhança dos alvos no mapa.",
  ],
];
export function Guide() {
  return (
    <details className="guide" id="guia">
      <summary>
        <span>
          <i className="spectrum" /> Guia de leitura
        </span>
      </summary>
      <div>
        {links.map(([id, title, caption], index) => (
          <a
            key={id}
            href={"#" + id}
            onClick={() => {
              const target = document.getElementById(id);
              if (target) {
                target.tabIndex = -1;
                target.focus({ preventScroll: true });
              }
            }}
          >
            <small>{String(index + 1).padStart(2, "0")} ↘</small>
            <span>{title}</span>
            {caption}
          </a>
        ))}
      </div>
      <p>
        Toque nos termos sublinhados ou use Tab para ver as explicações. Esc
        fecha a ajuda. <a href="#casos">Investigações ↓</a> ·{" "}
        <a href="#anomalias">Anomalias ↓</a> ·{" "}
        <a href="#rotina">Rotina científica ↓</a> ·{" "}
        <a href="#redes">Comparar redes ↓</a> ·{" "}
        <a href="#cobertura">Cobertura TESS ↓</a> ·{" "}
        <a href="#versao">Conferir dados ↓</a> ·{" "}
        <a href="./?codigo=13">Como funciona a interface ↗</a>
      </p>
    </details>
  );
}
