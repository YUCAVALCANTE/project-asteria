// Each page is served in Portuguese (index.html) and English (en.html).
export const en =
  typeof document !== "undefined" && document.documentElement.lang === "en";
export const locale = en ? "en-US" : "pt-BR";
export const t = <T>(pt: T, english: T): T => (en ? english : pt);

// The published data and saved reviews keep Portuguese labels as their values.
const labels: Record<string, string> = {
  "Possível eclipse secundário": "Possible secondary eclipse",
  "Diferença par/ímpar": "Odd/even difference",
  "Sinal consistente": "Consistent signal",
  "Alerta de eclipse": "Eclipse alert",
  "Resultado dividido": "Split result",
  "Poucas passagens": "Few passages",
  "Baixo suporte": "Low support",
  Alta: "High",
  Média: "Medium",
  Baixa: "Low",
  Pendente: "Pending",
  "Em revisão": "Under review",
  Acompanhar: "Follow up",
  Arquivado: "Archived",
  "Primeira observação": "First observation",
  "Período diferente": "Different period",
  "Período semelhante": "Similar period",
  Prioritária: "High priority",
  Promissora: "Promising",
  "Em investigação": "Under investigation",
  Inconclusiva: "Inconclusive",
  Detectada: "Detected",
  Explicada: "Explained",
  Descartada: "Ruled out",
  "Sem repetição clara": "No clear repetition",
  "Cobertura insuficiente": "Insufficient coverage",
  "Repetição em destaque": "Repetition stands out",
  "Sinal perdido": "Signal missed",
  "Órbita sem trânsito": "Orbit without a transit",
  Recuperado: "Recovered",
  Harmônico: "Harmonic",
  Confere: "Matches",
  Divergente: "Differs",
  "Sem pico válido após o agrupamento": "No valid peak after binning",
  "Sem pico válido": "No valid peak",
  "Sem 31 medições contínuas válidas":
    "No run of 31 consecutive valid measurements",
  "Mediana de brilho não positiva em trecho contínuo":
    "Non-positive median brightness in a continuous segment",
  "Cobertura ou referência inválida": "Invalid coverage or reference",
  "Atividade da própria estrela. O brilho varia a cada 2,28 dias nos sete setores, como em uma estrela com manchas em rotação. Sobre essa variação há aumentos de até 59% com subida rápida e queda lenta, o formato típico de uma erupção. Um planeta em trânsito causaria queda de brilho. A leitura vem das curvas do TESS e não inclui espectro.":
    "Activity of the star itself. The brightness varies every 2.28 days in all seven sectors, as in a rotating star with spots. On top of that variation there are increases of up to 59% with a fast rise and a slow decline, the typical shape of a flare. A transiting planet would cause a drop in brightness. This reading comes from the TESS light curves and includes no spectrum.",
  "Estrela que provavelmente pulsa. O brilho oscila 19,438 vezes por dia, uma vez a cada 74 minutos, com a mesma frequência nos quatro setores observados. A frequência está na faixa das estrelas Delta Scuti. Um planeta em trânsito causaria queda de brilho e não essa oscilação contínua. A leitura vem das curvas do TESS e não inclui espectro.":
    "A star that probably pulsates. The brightness oscillates 19.438 times a day, once every 74 minutes, with the same frequency in the four observed sectors. The frequency is in the range of Delta Scuti stars. A transiting planet would cause a drop in brightness, not this continuous oscillation. This reading comes from the TESS light curves and includes no spectrum.",
};
export const say = (value: string) => (en && labels[value]) || value;
