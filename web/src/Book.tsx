import { useState, useEffect } from "react";
import { Copy, Download, ArrowUpRight } from "lucide-react";
import "./book.css";

import buildConfig from "../vite.config.mts?raw";
import wfAlerts from "../../.github/workflows/alerts.yml?raw";
import wf0 from "../../.github/workflows/audit.yml?raw";
import wf1 from "../../.github/workflows/ci.yml?raw";
import wf2 from "../../.github/workflows/monitor.yml?raw";
import wf3 from "../../.github/workflows/pages.yml?raw";
import wf4 from "../../.github/workflows/process.yml?raw";
import wf5 from "../../.github/workflows/publish.yml?raw";
import wf6 from "../../.github/workflows/refresh.yml?raw";
import wf8 from "../../.github/workflows/deep.yml?raw";
import wf9 from "../../.github/workflows/candidates.yml?raw";
import wf10 from "../../.github/workflows/proof.yml?raw";
import wf11 from "../../.github/workflows/wide.yml?raw";
import wf7 from "../../.github/workflows/train.yml?raw";
const sources: Record<string, string> = {
  "../../.github/workflows/alerts.yml": wfAlerts,
  "../../.github/workflows/deep.yml": wf8,
  "../../.github/workflows/candidates.yml": wf9,
  "../../.github/workflows/proof.yml": wf10,
  "../../.github/workflows/wide.yml": wf11,
  "./vite.config.mts": buildConfig,
  ...import.meta.glob<string>(["../../src/asteria/*.py", "./*.tsx", "./*.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  "../../.github/workflows/audit.yml": wf0,
  "../../.github/workflows/ci.yml": wf1,
  "../../.github/workflows/monitor.yml": wf2,
  "../../.github/workflows/pages.yml": wf3,
  "../../.github/workflows/process.yml": wf4,
  "../../.github/workflows/publish.yml": wf5,
  "../../.github/workflows/refresh.yml": wf6,
  "../../.github/workflows/train.yml": wf7,
};
const steps = [
  [
    "Observar a luz",
    "Como medir o brilho de uma estrela?",
    "Baixamos as observações do Kepler, conferimos a identidade da estrela e descartamos medições com alertas de qualidade. Dividimos o brilho pelo valor típico da série. Um trânsito virtual só entra quando você ativa a simulação.",
    "O laboratório abre seis estrelas. O fluxo corrigido reduz tendências sem preencher lacunas. A órbita é uma ilustração.",
    "Amostras fixas · simulação sob demanda",
    "observacoes",
    "lab.py data.py physics.py catalog.py __main__.py main.tsx Art.tsx Manifesto.tsx Catalog.tsx",
  ],
  [
    "Buscar repetições",
    "A luz diminui em intervalos regulares?",
    "O algoritmo BLS testa sequências de pequenas quedas com diferentes períodos e durações. Só depois da busca comparamos os picos com o catálogo. A floresta aleatória e a rede neural recebem medições derivadas da luz.",
    "O lote inicial reúne 240 estrelas. Os cinco melhores picos são pistas e podem incluir eclipses ou falhas de medição.",
    "Lote e treino de referência fixos",
    "pesquisa",
    "search.py batch.py tess.py research.py models.py observed_ml.py survey.py Research.tsx",
  ],
  [
    "Testar os modelos",
    "Como saber quando a IA erra?",
    "Separamos estrelas antes de treinar. Uma parte ensina o modelo, outra ajuda a escolher os limites e a última mede o erro. As cópias com sinais artificiais permanecem separadas das observações reais.",
    "A tabela de confusão mostra as trocas entre classes. Os testes com ruído, curvas e medições do Kepler são experiências distintas.",
    "Avaliação fixa · nova versão exige nova validação",
    "validacao",
    "vetting.py stage3_data.py stage3_features.py hybrid.py impulses.py Validation.tsx",
  ],
  [
    "Mapear sistemas",
    "Onde ficam as estrelas observadas?",
    "Ligamos os planetas do arquivo da NASA às estrelas do Gaia pelo identificador da fonte. A paralaxe, um pequeno deslocamento aparente, ajuda a estimar a distância.",
    "O mapa mostra sistemas com dados disponíveis. Algumas órbitas são estimadas com a massa da estrela e o período.",
    "Mapa recalculado semanalmente",
    "universo",
    "universe.py sky.ts Universe.tsx",
  ],
  [
    "Organizar a fila",
    "Quais sinais merecem uma segunda leitura?",
    "Comparamos as saídas dos modelos e os alertas do detector. O navegador organiza os resultados e grava suas anotações neste dispositivo. A interface desta etapa foi escrita em TypeScript.",
    "Cada linha é uma observação. Uma estrela pode aparecer em vários setores. A ordem não mede a probabilidade de um planeta.",
    "Fila montada no navegador com os dados publicados",
    "descobertas",
    "triage.ts Discoveries.tsx observed_ml.py",
  ],
  [
    "Monitorar o TESS",
    "O que mudou desde a última coleta?",
    "Lemos os índices do MAST e identificamos os setores novos. Conferimos as curvas, aplicamos os modelos já treinados e comparamos o período com observações anteriores da mesma estrela.",
    "O histórico separa coletas, exclusões e falhas. Uma consulta sem novas curvas também fica registrada.",
    "Site semanal · monitor local diário quando ativo",
    "monitoramento",
    "monitor.py tess.py Monitor.tsx monitor.yml",
  ],
  [
    "Investigar um sinal",
    "Como conferir uma queda individual?",
    "Reunimos os picos, comparamos as passagens alternadas e medimos o brilho também meio ciclo depois. Cada janela precisa ter medições suficientes no centro e nos dois lados.",
    "O dossiê reúne a curva, a origem e os alertas. As notas pessoais ficam no navegador.",
    "Dossiês atualizados quando chegam novas curvas",
    "investigacao",
    "dossiers.py Dossier.tsx",
  ],
  [
    "Comparar setores",
    "O horário previsto funciona em outras observações?",
    "Para cinco casos do TESS, ajustamos o intervalo em um conjunto de setores e guardamos os outros para conferir a previsão. Comparamos a queda com 199 sequências de horários alternativos.",
    "Nenhum dos cinco atingiu todos os critérios. Repetir ajustes sobre os mesmos dados de teste prejudicaria a comparação.",
    "Cinco casos fixos · protocolo 8.1",
    "multissetorial",
    "multisector.py MultiSector.tsx",
  ],
  [
    "Ampliar a busca",
    "Como passar de milhares de eventos a uma fila?",
    "Pontuamos os eventos já detectados pelo Kepler. Escolhemos um por estrela e retiramos estrelas presentes nas três listas consultadas. Para novos alvos TESS, procuramos a previsão em setores adicionais.",
    "Um ponto por condição atendida. Uma estrela ausente dessas listas ainda pode ter sido estudada por outras equipes.",
    "Ranking e acompanhamento semanais",
    "expansao",
    "expansion.py Expansion.tsx",
  ],
  [
    "Rever os trimestres",
    "A busca reencontra o período sem receber a resposta?",
    "Reabrimos 78 arquivos de cinco estrelas do primeiro ranking. Em cada trimestre, o detector procurou repetições entre meio dia e até 30 dias. Depois medimos a luz nos horários previstos pelo Kepler.",
    "A cor de cada símbolo indica o resultado. Os dados também entraram no catálogo original, por isso a revisão não é uma confirmação independente.",
    "Amostra fixa · protocolo 10.1",
    "revisao/7199010",
    "investigation.py search.py Review.tsx",
  ],
  [
    "Examinar falsos positivos",
    "Com quais sinais conhecidos cada evento se parece?",
    "Reconstruímos as 300 árvores da etapa 3 com os mesmos exemplos de treino. Conferimos as pontuações do teste original antes de processar as 18 medidas de cada evento do ranking.",
    "As quatro pontuações mostram semelhança com grupos do treino. A IA não identifica sozinha a origem física da queda.",
    "Aplicação semanal · treino e teste de referência fixos",
    "ia",
    "screen.py vetting.py Screening.tsx",
  ],
  [
    "Conferir com o Gaia",
    "Existe uma medição independente?",
    "Usamos a posição do primeiro arquivo Kepler de cada alvo e procuramos fontes Gaia em 3,6 segundos de arco. Só aceitamos uma única fonte dentro de 1 segundo de arco. Comparamos todos os períodos orbitais disponíveis com o período Kepler.",
    "Sem correção de movimento próprio, a associação pode falhar. Nenhum resultado retorna ao treino da IA.",
    "Amostra fixa · Gaia DR3",
    "gaia",
    "gaia_check.py CrossCheck.tsx",
  ],
  [
    "Explorar sem mouse",
    "Como navegar pelos dados?",
    "O guia reúne perguntas e leva o foco a cada painel. Na curva de luz, as setas percorrem os índices das medições e anunciam o dia e a variação em partes por milhão.",
    "Um salto de tempo pode indicar uma lacuna. Nenhum ponto é criado para cobrir o intervalo.",
    "A cada compilação",
    "guia",
    "Guide.tsx main.tsx Help.tsx concepts.ts",
  ],
  [
    "Verificar a publicação",
    "Os arquivos são os desta edição?",
    "A compilação lê nove arquivos JSON e registra tamanho e SHA-256. A conferência no navegador é opcional e repete o cálculo nos arquivos publicados.",
    "Uma divergência pode ocorrer durante a troca de versão. Repita a leitura. Se persistir, consulte a revisão antes de usar os dados. A lista cobre estes arquivos, sem autenticar a origem do servidor.",
    "A cada publicação",
    "versao",
    "Release.tsx vite.config.mts ci.yml pages.yml pages.py runtime.py",
  ],
  [
    "Ampliar a amostra",
    "Quantas estrelas únicas aparecem no monitor?",
    "Para cada setor, ordenamos os TICs fora do lote inicial pelo SHA-256 do número decimal. Ampliamos de 3 para até 12 por setor e mantemos o acompanhamento dos alvos disponíveis. Guardamos os identificadores selecionados e a impressão digital da lista MAST.",
    "Somamos as medições válidas sem preencher lacunas. Cada par TIC e setor conta uma vez. A seleção não usa a profundidade do sinal e fica fora do treino e do teste de referência.",
    "Ampliação inicial e novos setores na rotina semanal",
    "cobertura",
    "monitor.py tess.py expansion.py Coverage.tsx monitor.yml",
  ],
  [
    "Treinar duas redes",
    "Aumentar a profundidade ajuda a reconhecer trânsitos?",
    "Treinamos uma CNN residual e outra multiescala com dados reais, duas visões da curva e sete medidas do sinal. Repetimos com três sementes, 180 atualizações por execução e escolhemos a menor perda na validação. Cada rede usa a média das três execuções.",
    "O teste completo considera o pico mais forte. A classificação de eventos associados restringe a análise aos sinais que coincidem com a referência entre os cinco primeiros. A comparação não substitui os modelos do monitor.",
    "Protocolo 16.1 · treino no GitHub Actions",
    "redes",
    "deep.py hybrid.py vetting.py Deep.tsx deep.yml",
  ],
  [
    "Automatizar a análise",
    "Por onde passa cada observação?",
    "A rotina semanal aplica os modelos de referência e, em paralelo, duas redes experimentais. Elas repetem a busca após agrupar até 15 exposições consecutivas, sem atravessar lacunas. O Gaia entra separadamente, depois das previsões.",
    "Na primeira execução mensal do fluxo semanal, as redes treinam de novo com rótulos revisados. Os resultados entram no histórico. Pesos novos nunca substituem os publicados automaticamente. O conjunto de teste é fixo e não serve como evidência independente de novas descobertas.",
    "Inferência semanal · reprodução mensal",
    "rotina",
    "pipeline.py orbit_sync.py gaia_check.py monitor.py stage3_features.py hybrid.py deep.py Pipeline.tsx monitor.yml",
  ],
  [
    "Detectar anomalias",
    "Que trechos são difíceis de reconstruir?",
    "Dividimos as estrelas por TIC em cinco grupos. Em cada rodada, três grupos treinam um autoencoder, um define a escala e o último é avaliado. Cada estrela empresta 512 janelas amostradas de forma uniforme ao treino ou à calibração, com repetição se necessário. Cada rede comprime 31 medições em cinco números e tenta reconstruí-las.",
    "A razão entre a raiz do erro quadrático médio e o percentil 99 de calibração ordena os trechos. Os dados são centrados na mediana da janela, divididos pelo ruído da curva e limitados a 12 vezes esse ruído. Retemos até três trechos sem sobreposição por curva. Eventos frequentes, ruído e artefatos também podem aparecer no topo.",
    "A cada atualização do monitor TESS · protocolo 17.1",
    "anomalias",
    "anomaly.py pipeline.py research.py Anomalies.tsx monitor.yml",
  ],
  [
    "Investigar anomalias",
    "O mesmo tipo de variação volta em outro setor?",
    "Reunimos por estrela e direção os trechos com índice de anomalia a partir de 1. Comparamos a duração da sequência acima de quatro vezes o ruído, o formato, os horários em outros alvos e, para quedas, a janela prevista pela busca periódica. As coincidências são pistas, sem identificar sozinhas a causa.",
    "Um caso ganha prioridade se o principal trecho de cada um de dois setores alcançar índice 2 e três medições consecutivas. Só mudanças de evidência ou avaliação geram revisões. Apenas uma revisão humana documentada pode explicar ou descartar um caso. Novos dados reabrem a análise. O e-mail privado é enviado após publicação quando um caso passa a ser prioritário.",
    "A cada análise TESS · protocolo 18.1",
    "casos",
    "investigations.py pipeline.py alerts.py Investigations.tsx monitor.yml alerts.yml",
  ],
  [
    "Cruzar com a literatura",
    "Há publicações sobre esta estrela e o mesmo tipo de variação?",
    "Para cada estrela com caso ativo, procuramos no Crossref até 30 artigos por identificador TIC e por nome de estrela com associação única no catálogo da NASA. Conferimos o nome no título, reunimos registros com o mesmo DOI e destacamos temas conforme a direção do sinal.",
    "A coincidência de setor exige uma fonte revisada. O horário do evento precisa de verificação separada. Se uma consulta falha, mantemos o resultado anterior identificado como pendente. A classificação científica e os alertas continuam independentes.",
    "A cada análise TESS · protocolo 19.1",
    "literatura",
    "literature.py pipeline.py Literature.tsx Investigations.tsx monitor.yml",
  ],
  [
    "Ampliar o monitor TESS",
    "Quantas estrelas conseguimos observar de novo?",
    "Ampliamos a amostra de 12 para até 24 TICs por setor e incorporamos o setor 101. A ordem pelo SHA-256 do identificador é determinada antes de consultar o brilho. Mantemos os alvos de referência e acompanhamos os já monitorados disponíveis na lista. Os 24 podem incluir repetições.",
    "A comparação usa a cobertura anterior à etapa 20 como base fixa. Cada estrela conta uma vez e cada par de estrela e setor contribui com uma curva válida. O mapa separa ausência de observação no monitor e exclusão por qualidade. As curvas extras do arquivo histórico entram na análise multissetorial, fora desses totais.",
    "Novos setores a cada atualização · protocolo 20.1",
    "ampliacao",
    "monitor.py expansion.py pipeline.py Growth.tsx Coverage.tsx monitor.yml",
  ],
  [
    "Cruzar com as listas do TESS",
    "Alguém já encontrou este sinal?",
    "Comparamos cada estrela do monitor com as listas públicas de candidatos TOI e CTOI. Um período igual, ou um múltiplo simples dele, indica um sinal conhecido. A consulta acontece depois da busca e não alimenta os modelos.",
    "O alerta privado separa sinal forte, quedas para revisar e outras variações de brilho. O sinal forte precisa passar em todas as checagens automáticas, com as duas listas consultadas. Mesmo assim, ainda é um candidato e depende de revisão humana.",
    "Consulta a cada coleta · protocolo 21.1",
    "monitoramento",
    "known.py alerts.py monitor.py candidates.yml alerts.yml monitor.yml",
  ],
  [
    "Provar a busca",
    "O Asteria acharia um planeta se ele estivesse ali?",
    "Escondemos planetas simulados em curvas reais e repetimos a busca sem informar a resposta. Fazemos o mesmo com candidatos que o TESS já publicou. Só depois comparamos o período e a época.",
    "O treino mensal usa sinais confirmados ou descartados por astrônomos. Cada estrela fica sempre no treino ou sempre no teste. O modelo novo só entra em uso se for melhor nas estrelas de teste. O alerta privado segue as regras medidas aqui.",
    "Todo mês · protocolos 22.1 a 22.3",
    "prova",
    "recovery.py benchmark.py evidence.py learning.py alerts.py Proof.tsx proof.yml",
  ],
  [
    "Ampliar a busca",
    "E se olharmos mil estrelas por dia?",
    "Sorteamos estrelas com pelo menos dois setores, fora das listas de candidatos. Cada curva passa pela mesma busca da prova. Depois unimos setores vizinhos para achar períodos longos e procuramos quedas únicas.",
    "A mesma busca roda com as curvas invertidas, onde nenhum planeta pode aparecer. Isso mede os avisos falsos. O nome de uma estrela com sinal inédito não entra no site nem no repositório.",
    "Todo dia · protocolo 23.1",
    "ampla",
    "wide.py dips.py sky.py evidence.py alerts.py Wide.tsx wide.yml",
  ],
  [
    "Atualizar o site",
    "O que roda sozinho?",
    "A verificação diária procura mudanças no catálogo e no piloto, além de novos setores do TESS. Toda segunda-feira às 10h41 UTC, ou quando há um setor novo, o GitHub coleta os dados, recalcula os painéis dinâmicos e executa os testes. A publicação inclui os arquivos de código da versão compilada.",
    "Se ambos os índices do TESS estiverem fora do ar, a rotina mantém as curvas anteriores e avisa no relatório. Uma falha de validação bloqueia a nova publicação.",
    "Código sincronizado a cada publicação",
    "monitoramento",
    "monitor.yml refresh.yml pages.yml maintenance.py pages.py runtime.py ci.yml process.yml train.yml audit.yml publish.yml",
  ],
];
const folder = (f: string) =>
  f.endsWith(".mts")
    ? "web/"
    : f.endsWith(".py")
      ? "src/asteria/"
      : f.endsWith(".yml")
        ? ".github/workflows/"
        : "web/src/";
const repo = "https://github.com/YUCAVALCANTE/project-asteria";
const sectionNumber = (i: number) =>
  i === 16 ? "16.1" : String(i > 16 ? i : i + 1);
const pad = (i: number) => sectionNumber(i).padStart(2, "0");
export default function Book() {
  const [id, pick] = useState(() =>
    Math.max(
      0,
      steps.findIndex(
        (_, i) =>
          sectionNumber(i) ===
          new URLSearchParams(location.search).get("codigo"),
      ),
    ),
  );
  const [title, question, how, what, when, link, list] = steps[id];
  const files = list.split(" "),
    [name, open] = useState(files[0]),
    code =
      sources[
        (name.endsWith(".py") || name.endsWith(".yml")
          ? "../../" + folder(name)
          : "./") + name
      ],
    [msg, say] = useState("");
  useEffect(() => {
    document.title = "Asteria · Método e código";
    say(code ? "" : "Arquivo indisponível nesta versão.");
  }, [name, code]);
  function choose(i: number) {
    pick(i);
    open(steps[i][6].split(" ")[0]);
    history.replaceState(null, "", "?codigo=" + sectionNumber(i));
    window.scrollTo(0, 0);
  }
  return (
    <main className="book wrap">
      <div className="booktop">
        <a href="./">
          <i className="spectrum" /> ASTERIA
        </a>
        <a href={repo}>Repositório ↗</a>
      </div>
      <h1>Método e código</h1>
      <p>
        Da luz da estrela à análise da IA. Escolha uma etapa para conhecer o
        método e consultar os arquivos desta versão.
      </p>
      <div className="bookgrid">
        <aside aria-label="Etapas do projeto">
          {steps.map(([label], i) => (
            <button
              key={label}
              aria-pressed={id === i}
              onClick={() => choose(i)}
            >
              <span>{i === steps.length - 1 ? "↻" : pad(i)}</span>
              {label}
            </button>
          ))}
        </aside>
        <select
          aria-label="Etapa do projeto"
          value={id}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {steps.map(([label], i) => (
            <option key={label} value={i}>
              {i === steps.length - 1 ? "↻" : pad(i)} · {label}
            </option>
          ))}
        </select>
        <article>
          <small>
            {id === steps.length - 1
              ? "Automação"
              : "Etapa " + pad(id) + " / " + title}
          </small>
          <h2>{question}</h2>
          <p>{how}</p>
          <p>{what}</p>
          <div className="booklinks">
            <strong>{when}</strong>
            <a href={"./#" + link}>Abrir no laboratório ↗</a>
          </div>
          <h3>Arquivos da etapa</h3>
          <div className="bookfiles">
            {files.map((f) => (
              <button key={f} aria-pressed={f === name} onClick={() => open(f)}>
                {f}
              </button>
            ))}
          </div>
          <div className="sourcebar">
            <span>{folder(name) + name}</span>
            <button
              disabled={!code}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  say("Código copiado.");
                } catch {
                  say("Selecione o texto para copiar.");
                }
              }}
            >
              <Copy size={15} />
              Copiar
            </button>
            {code && (
              <a
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(code)
                }
                download={name}
              >
                <Download size={15} />
                Baixar
              </a>
            )}
          </div>
          <div role="status">{msg}</div>
          <pre key={name} tabIndex={0} aria-label={"Código de " + name}>
            <code>{code || (!msg ? "Carregando…" : "")}</code>
          </pre>
          <p>
            Os módulos Python trabalham juntos. Para reproduzir os estudos, use
            o ambiente e os dados do projeto completo.
          </p>
          <div className="booklinks">
            <a href={repo + "/blob/main/" + folder(name) + name}>
              Arquivo no GitHub <ArrowUpRight size={15} />
            </a>
            <a href={repo + "/blob/main/RUNBOOK.md"}>Guia de execução ↗</a>
          </div>
        </article>
      </div>
    </main>
  );
}
