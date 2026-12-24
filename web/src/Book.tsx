import { useState, useEffect } from "react";
import { Copy, Download, ArrowUpRight } from "lucide-react";
import { en, t } from "./i18n";
import "./book.css";

import buildConfig from "../vite.config.mts?raw";
import wfStack from "../../.github/workflows/stack.yml?raw";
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
  "../../.github/workflows/stack.yml": wfStack,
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
    t("Observar a luz", "Observe the light"),
    t(
      "Como medir o brilho de uma estrela?",
      "How do you measure a star's brightness?",
    ),
    t(
      "Baixamos as observações do Kepler, conferimos a identidade da estrela e descartamos medições com alertas de qualidade. Dividimos o brilho pelo valor típico da série. Um trânsito virtual só entra quando você ativa a simulação.",
      "We download the Kepler observations, check the star's identity and discard measurements with quality flags. We divide the brightness by the typical value of the series. A virtual transit appears only when you turn the simulation on.",
    ),
    t(
      "O laboratório abre seis estrelas. O fluxo corrigido reduz tendências sem preencher lacunas. A órbita é uma ilustração.",
      "The lab opens six stars. The corrected flux reduces trends without filling gaps. The orbit is an illustration.",
    ),
    t(
      "Amostras fixas · simulação sob demanda",
      "Fixed samples · simulation on demand",
    ),
    "observacoes",
    "lab.py data.py physics.py catalog.py __main__.py main.tsx Lab.tsx routes.tsx Art.tsx Manifesto.tsx Funnel.tsx Story.tsx Catalog.tsx",
  ],
  [
    t("Buscar repetições", "Look for repetitions"),
    t(
      "A luz diminui em intervalos regulares?",
      "Does the light drop at regular intervals?",
    ),
    t(
      "O algoritmo BLS testa sequências de pequenas quedas com diferentes períodos e durações. Só depois da busca comparamos os picos com o catálogo. A floresta aleatória e a rede neural recebem medições derivadas da luz.",
      "The BLS algorithm tests sequences of small dips with different periods and durations. Only after the search do we compare the peaks with the catalog. The random forest and the neural network receive measurements derived from the light.",
    ),
    t(
      "O lote inicial reúne 240 estrelas. Os cinco melhores picos são pistas e podem incluir eclipses ou falhas de medição.",
      "The initial batch has 240 stars. The five best peaks are clues and can include eclipses or measurement glitches.",
    ),
    t(
      "Lote e treino de referência fixos",
      "Fixed reference batch and training",
    ),
    "pesquisa",
    "search.py batch.py tess.py research.py models.py observed_ml.py survey.py Research.tsx",
  ],
  [
    t("Testar os modelos", "Test the models"),
    t("Como saber quando a IA erra?", "How do we know when the AI is wrong?"),
    t(
      "Separamos estrelas antes de treinar. Uma parte ensina o modelo, outra ajuda a escolher os limites e a última mede o erro. As cópias com sinais artificiais permanecem separadas das observações reais.",
      "We separate the stars before training. One part teaches the model, another helps choose the limits and the last one measures the error. Copies with artificial signals stay separate from the real observations.",
    ),
    t(
      "A tabela de confusão mostra as trocas entre classes. Os testes com ruído, curvas e medições do Kepler são experiências distintas.",
      "The confusion table shows how classes get mixed up. The tests with noise, curves and Kepler measurements are separate experiments.",
    ),
    t(
      "Avaliação fixa · nova versão exige nova validação",
      "Fixed evaluation · a new version requires new validation",
    ),
    "validacao",
    "vetting.py stage3_data.py stage3_features.py hybrid.py impulses.py Validation.tsx",
  ],
  [
    t("Mapear sistemas", "Map the systems"),
    t("Onde ficam as estrelas observadas?", "Where are the observed stars?"),
    t(
      "Ligamos os planetas do arquivo da NASA às estrelas do Gaia pelo identificador da fonte. A paralaxe, um pequeno deslocamento aparente, ajuda a estimar a distância.",
      "We link the planets in the NASA archive to the Gaia stars through the source identifier. Parallax, a small apparent shift, helps estimate the distance.",
    ),
    t(
      "O mapa mostra sistemas com dados disponíveis. Algumas órbitas são estimadas com a massa da estrela e o período.",
      "The map shows systems with available data. Some orbits are estimated from the star's mass and the period.",
    ),
    t("Mapa recalculado semanalmente", "Map recalculated weekly"),
    "universo",
    "universe.py sky.ts Universe.tsx",
  ],
  [
    t("Organizar a fila", "Organize the queue"),
    t(
      "Quais sinais merecem uma segunda leitura?",
      "Which signals deserve a second look?",
    ),
    t(
      "Comparamos as saídas dos modelos e os alertas do detector. O navegador organiza os resultados e grava suas anotações neste dispositivo. A interface desta etapa foi escrita em TypeScript.",
      "We compare the model outputs and the detector alerts. The browser organizes the results and saves your notes on this device. The interface for this stage was written in TypeScript.",
    ),
    t(
      "Cada linha é uma observação. Uma estrela pode aparecer em vários setores. A ordem não mede a probabilidade de um planeta.",
      "Each row is one observation. A star can appear in several sectors. The order does not measure the probability of a planet.",
    ),
    t(
      "Fila montada no navegador com os dados publicados",
      "Queue built in the browser from the published data",
    ),
    "descobertas",
    "triage.ts Discoveries.tsx observed_ml.py",
  ],
  [
    t("Monitorar o TESS", "Monitor TESS"),
    t(
      "O que mudou desde a última coleta?",
      "What changed since the last collection?",
    ),
    t(
      "Lemos os índices do MAST e identificamos os setores novos. Conferimos as curvas, aplicamos os modelos já treinados e comparamos o período com observações anteriores da mesma estrela.",
      "We read the MAST indexes and identify the new sectors. We check the curves, apply the trained models and compare the period with earlier observations of the same star.",
    ),
    t(
      "O histórico separa coletas, exclusões e falhas. Uma consulta sem novas curvas também fica registrada.",
      "The history separates collections, exclusions and failures. A check with no new curves is also recorded.",
    ),
    t(
      "Site semanal · monitor local diário quando ativo",
      "Weekly site · daily local monitor when active",
    ),
    "monitoramento",
    "monitor.py tess.py Monitor.tsx monitor.yml",
  ],
  [
    t("Investigar um sinal", "Investigate a signal"),
    t("Como conferir uma queda individual?", "How do you check a single dip?"),
    t(
      "Reunimos os picos, comparamos as passagens alternadas e medimos o brilho também meio ciclo depois. Cada janela precisa ter medições suficientes no centro e nos dois lados.",
      "We gather the peaks, compare alternating passages and also measure the brightness half a cycle later. Each window needs enough measurements at the center and on both sides.",
    ),
    t(
      "O dossiê reúne a curva, a origem e os alertas. As notas pessoais ficam no navegador.",
      "The dossier brings together the curve, its origin and the alerts. Personal notes stay in the browser.",
    ),
    t(
      "Dossiês atualizados quando chegam novas curvas",
      "Dossiers updated when new curves arrive",
    ),
    "investigacao",
    "dossiers.py Dossier.tsx",
  ],
  [
    t("Comparar setores", "Compare sectors"),
    t(
      "O horário previsto funciona em outras observações?",
      "Does the predicted time work in other observations?",
    ),
    t(
      "Para cinco casos do TESS, ajustamos o intervalo em um conjunto de setores e guardamos os outros para conferir a previsão. Comparamos a queda com 199 sequências de horários alternativos.",
      "For five TESS cases, we fit the interval on one set of sectors and keep the others to check the prediction. We compare the dip with 199 sequences of alternative times.",
    ),
    t(
      "Nenhum dos cinco atingiu todos os critérios. Repetir ajustes sobre os mesmos dados de teste prejudicaria a comparação.",
      "None of the five met all the criteria. Repeating the fits on the same test data would harm the comparison.",
    ),
    t("Cinco casos fixos · protocolo 8.1", "Five fixed cases · protocol 8.1"),
    "multissetorial",
    "multisector.py MultiSector.tsx",
  ],
  [
    t("Ampliar a busca", "Expand the search"),
    t(
      "Como passar de milhares de eventos a uma fila?",
      "How do you go from thousands of events to a queue?",
    ),
    t(
      "Pontuamos os eventos já detectados pelo Kepler. Escolhemos um por estrela e retiramos estrelas presentes nas três listas consultadas. Para novos alvos TESS, procuramos a previsão em setores adicionais.",
      "We score the events already detected by Kepler. We choose one per star and remove stars present in the three lists consulted. For new TESS targets, we look for the prediction in additional sectors.",
    ),
    t(
      "Um ponto por condição atendida. Uma estrela ausente dessas listas ainda pode ter sido estudada por outras equipes.",
      "One point per condition met. A star missing from these lists may still have been studied by other teams.",
    ),
    t("Ranking e acompanhamento semanais", "Weekly ranking and follow-up"),
    "expansao",
    "expansion.py Expansion.tsx",
  ],
  [
    t("Rever os trimestres", "Review the quarters"),
    t(
      "A busca reencontra o período sem receber a resposta?",
      "Does the search find the period again without being given the answer?",
    ),
    t(
      "Reabrimos 78 arquivos de cinco estrelas do primeiro ranking. Em cada trimestre, o detector procurou repetições entre meio dia e até 30 dias. Depois medimos a luz nos horários previstos pelo Kepler.",
      "We reopen 78 files from five stars of the first ranking. In each quarter, the detector looked for repetitions between half a day and up to 30 days. Then we measured the light at the times predicted by Kepler.",
    ),
    t(
      "A cor de cada símbolo indica o resultado. Os dados também entraram no catálogo original, por isso a revisão não é uma confirmação independente.",
      "The color of each symbol shows the result. The data also went into the original catalog, so the review is not an independent confirmation.",
    ),
    t("Amostra fixa · protocolo 10.1", "Fixed sample · protocol 10.1"),
    "revisao/7199010",
    "investigation.py search.py Review.tsx",
  ],
  [
    t("Examinar falsos positivos", "Examine false positives"),
    t(
      "Com quais sinais conhecidos cada evento se parece?",
      "Which known signals does each event resemble?",
    ),
    t(
      "Reconstruímos as 300 árvores da etapa 3 com os mesmos exemplos de treino. Conferimos as pontuações do teste original antes de processar as 18 medidas de cada evento do ranking.",
      "We rebuild the 300 trees from stage 3 with the same training examples. We check the scores of the original test before processing the 18 measurements of each event in the ranking.",
    ),
    t(
      "As quatro pontuações mostram semelhança com grupos do treino. A IA não identifica sozinha a origem física da queda.",
      "The four scores show similarity to training groups. The AI alone does not identify the physical origin of the dip.",
    ),
    t(
      "Aplicação semanal · treino e teste de referência fixos",
      "Applied weekly · fixed reference training and test",
    ),
    "ia",
    "screen.py vetting.py Screening.tsx",
  ],
  [
    t("Conferir com o Gaia", "Check with Gaia"),
    t(
      "Existe uma medição independente?",
      "Is there an independent measurement?",
    ),
    t(
      "Usamos a posição do primeiro arquivo Kepler de cada alvo e procuramos fontes Gaia em 3,6 segundos de arco. Só aceitamos uma única fonte dentro de 1 segundo de arco. Comparamos todos os períodos orbitais disponíveis com o período Kepler.",
      "We use the position in the first Kepler file of each target and look for Gaia sources within 3.6 arcseconds. We accept only a single source within 1 arcsecond. We compare all available orbital periods with the Kepler period.",
    ),
    t(
      "Sem correção de movimento próprio, a associação pode falhar. Nenhum resultado retorna ao treino da IA.",
      "Without proper motion correction, the match can fail. No result goes back into the AI training.",
    ),
    t("Amostra fixa · Gaia DR3", "Fixed sample · Gaia DR3"),
    "gaia",
    "gaia_check.py CrossCheck.tsx",
  ],
  [
    t("Explorar sem mouse", "Explore without a mouse"),
    t("Como navegar pelos dados?", "How do you navigate the data?"),
    t(
      "O guia reúne perguntas e leva o foco a cada painel. Na curva de luz, as setas percorrem os índices das medições e anunciam o dia e a variação em partes por milhão.",
      "The guide gathers questions and moves the focus to each panel. In the light curve, the arrow keys go through the measurement indexes and announce the day and the change in parts per million.",
    ),
    t(
      "Um salto de tempo pode indicar uma lacuna. Nenhum ponto é criado para cobrir o intervalo.",
      "A jump in time can indicate a gap. No point is created to cover the interval.",
    ),
    t("A cada compilação", "On every build"),
    "guia",
    "Guide.tsx Lab.tsx routes.tsx i18n.ts Help.tsx concepts.ts concepts.en.ts",
  ],
  [
    t("Verificar a publicação", "Verify the publication"),
    t(
      "Os arquivos são os desta edição?",
      "Are these the files of this edition?",
    ),
    t(
      "A compilação lê treze arquivos JSON e registra tamanho e SHA-256. A conferência no navegador é opcional e repete o cálculo nos arquivos publicados.",
      "The build reads thirteen JSON files and records their size and SHA-256. The check in the browser is optional and repeats the calculation on the published files.",
    ),
    t(
      "Uma divergência pode ocorrer durante a troca de versão. Repita a leitura. Se persistir, consulte a revisão antes de usar os dados. A lista cobre estes arquivos, sem autenticar a origem do servidor.",
      "A mismatch can happen while the version is changing. Repeat the reading. If it persists, check the revision before using the data. The list covers these files and does not authenticate the origin of the server.",
    ),
    t("A cada publicação", "On every publication"),
    "versao",
    "Release.tsx vite.config.mts ci.yml pages.yml pages.py runtime.py",
  ],
  [
    t("Ampliar a amostra", "Expand the sample"),
    t(
      "Quantas estrelas únicas aparecem no monitor?",
      "How many unique stars appear in the monitor?",
    ),
    t(
      "Para cada setor, ordenamos os TICs fora do lote inicial pelo SHA-256 do número decimal. Ampliamos de 3 para até 12 por setor e mantemos o acompanhamento dos alvos disponíveis. Guardamos os identificadores selecionados e a impressão digital da lista MAST.",
      "For each sector, we sort the TICs outside the initial batch by the SHA-256 of the decimal number. We go from 3 to up to 12 per sector and keep following the available targets. We store the selected identifiers and the fingerprint of the MAST list.",
    ),
    t(
      "Somamos as medições válidas sem preencher lacunas. Cada par TIC e setor conta uma vez. A seleção não usa a profundidade do sinal e fica fora do treino e do teste de referência.",
      "We add up the valid measurements without filling gaps. Each TIC and sector pair counts once. The selection does not use the signal depth and stays out of the reference training and test.",
    ),
    t(
      "Ampliação inicial e novos setores na rotina semanal",
      "Initial expansion and new sectors in the weekly routine",
    ),
    "cobertura",
    "monitor.py tess.py expansion.py Coverage.tsx monitor.yml",
  ],
  [
    t("Treinar duas redes", "Train two networks"),
    t(
      "Aumentar a profundidade ajuda a reconhecer trânsitos?",
      "Does more depth help recognize transits?",
    ),
    t(
      "Treinamos uma CNN residual e outra multiescala com dados reais, duas visões da curva e sete medidas do sinal. Repetimos com três sementes, 180 atualizações por execução e escolhemos a menor perda na validação. Cada rede usa a média das três execuções.",
      "We train a residual CNN and a multiscale CNN with real data, two views of the curve and seven measurements of the signal. We repeat with three seeds, 180 updates per run, and choose the lowest validation loss. Each network uses the average of the three runs.",
    ),
    t(
      "O teste completo considera o pico mais forte. A classificação de eventos associados restringe a análise aos sinais que coincidem com a referência entre os cinco primeiros. A comparação não substitui os modelos do monitor.",
      "The full test considers the strongest peak. The classification of matched events restricts the analysis to signals that match the reference among the first five. The comparison does not replace the monitor's models.",
    ),
    t(
      "Protocolo 16.1 · treino no GitHub Actions",
      "Protocol 16.1 · training on GitHub Actions",
    ),
    "redes",
    "deep.py hybrid.py vetting.py Deep.tsx deep.yml",
  ],
  [
    t("Automatizar a análise", "Automate the analysis"),
    t(
      "Por onde passa cada observação?",
      "What path does each observation take?",
    ),
    t(
      "A rotina semanal aplica os modelos de referência e, em paralelo, duas redes experimentais. Elas repetem a busca após agrupar até 15 exposições consecutivas, sem atravessar lacunas. O Gaia entra separadamente, depois das previsões.",
      "The weekly routine applies the reference models and, in parallel, two experimental networks. They repeat the search after grouping up to 15 consecutive exposures, without crossing gaps. Gaia comes in separately, after the predictions.",
    ),
    t(
      "Na primeira execução mensal do fluxo semanal, as redes treinam de novo com rótulos revisados. Os resultados entram no histórico. Pesos novos nunca substituem os publicados automaticamente. O conjunto de teste é fixo e não serve como evidência independente de novas descobertas.",
      "In the first run of the weekly flow each month, the networks train again with reviewed labels. The results go into the history. New weights never replace the published ones automatically. The test set is fixed and does not serve as independent evidence of new discoveries.",
    ),
    t(
      "Inferência semanal · reprodução mensal",
      "Weekly inference · monthly reproduction",
    ),
    "rotina",
    "pipeline.py orbit_sync.py gaia_check.py monitor.py stage3_features.py hybrid.py deep.py Pipeline.tsx monitor.yml",
  ],
  [
    t("Detectar anomalias", "Detect anomalies"),
    t(
      "Que trechos são difíceis de reconstruir?",
      "Which segments are hard to rebuild?",
    ),
    t(
      "Dividimos as estrelas por TIC em cinco grupos. Em cada rodada, três grupos treinam um autoencoder, um define a escala e o último é avaliado. Cada estrela empresta 512 janelas amostradas de forma uniforme ao treino ou à calibração, com repetição se necessário. Cada rede comprime 31 medições em cinco números e tenta reconstruí-las.",
      "We divide the stars by TIC into five groups. In each round, three groups train an autoencoder, one defines the scale and the last is evaluated. Each star lends 512 uniformly sampled windows to training or calibration, with repetition if needed. Each network compresses 31 measurements into five numbers and tries to rebuild them.",
    ),
    t(
      "A razão entre a raiz do erro quadrático médio e o percentil 99 de calibração ordena os trechos. Os dados são centrados na mediana da janela, divididos pelo ruído da curva e limitados a 12 vezes esse ruído. Retemos até três trechos sem sobreposição por curva. Eventos frequentes, ruído e artefatos também podem aparecer no topo.",
      "The ratio between the root mean square error and the 99th percentile of calibration ranks the segments. The data are centered on the window median, divided by the noise of the curve and limited to 12 times that noise. We keep up to three non-overlapping segments per curve. Frequent events, noise and artifacts can also appear at the top.",
    ),
    t(
      "A cada atualização do monitor TESS · protocolo 17.1",
      "On every TESS monitor update · protocol 17.1",
    ),
    "anomalias",
    "anomaly.py pipeline.py research.py Anomalies.tsx monitor.yml",
  ],
  [
    t("Investigar anomalias", "Investigate anomalies"),
    t(
      "O mesmo tipo de variação volta em outro setor?",
      "Does the same type of variation return in another sector?",
    ),
    t(
      "Reunimos por estrela e direção os trechos com índice de anomalia a partir de 1. Comparamos a duração da sequência acima de quatro vezes o ruído, o formato, os horários em outros alvos e, para quedas, a janela prevista pela busca periódica. As coincidências são pistas, sem identificar sozinhas a causa.",
      "We gather, by star and direction, the segments with an anomaly index of 1 or more. We compare the length of the run above four times the noise, the shape, the times in other targets and, for dips, the window predicted by the periodic search. Coincidences are clues and do not identify the cause on their own.",
    ),
    t(
      "Um caso ganha prioridade se o principal trecho de cada um de dois setores alcançar índice 2 e três medições consecutivas. Só mudanças de evidência ou avaliação geram revisões. Apenas uma revisão humana documentada pode explicar ou descartar um caso. Novos dados reabrem a análise. O e-mail privado é enviado após publicação quando um caso passa a ser prioritário.",
      "A case gains priority if the main segment of each of two sectors reaches an index of 2 and three consecutive measurements. Only changes in evidence or assessment create revisions. Only a documented human review can explain or rule out a case. New data reopens the analysis. The private email is sent after publication when a case becomes a priority.",
    ),
    t(
      "A cada análise TESS · protocolo 18.1",
      "On every TESS analysis · protocol 18.1",
    ),
    "casos",
    "investigations.py pipeline.py alerts.py Investigations.tsx monitor.yml alerts.yml",
  ],
  [
    t("Cruzar com a literatura", "Cross-check the literature"),
    t(
      "Há publicações sobre esta estrela e o mesmo tipo de variação?",
      "Are there publications about this star and the same type of variation?",
    ),
    t(
      "Para cada estrela com caso ativo, procuramos no Crossref até 30 artigos por identificador TIC e por nome de estrela com associação única no catálogo da NASA. Conferimos o nome no título, reunimos registros com o mesmo DOI e destacamos temas conforme a direção do sinal.",
      "For each star with an active case, we search Crossref for up to 30 articles by TIC identifier and by star name with a unique match in the NASA catalog. We check the name in the title, merge records with the same DOI and highlight topics according to the direction of the signal.",
    ),
    t(
      "A coincidência de setor exige uma fonte revisada. O horário do evento precisa de verificação separada. Se uma consulta falha, mantemos o resultado anterior identificado como pendente. A classificação científica e os alertas continuam independentes.",
      "A sector match requires a reviewed source. The time of the event needs a separate check. If a query fails, we keep the earlier result marked as pending. The scientific classification and the alerts remain independent.",
    ),
    t(
      "A cada análise TESS · protocolo 19.1",
      "On every TESS analysis · protocol 19.1",
    ),
    "literatura",
    "literature.py pipeline.py Literature.tsx Investigations.tsx monitor.yml",
  ],
  [
    t("Ampliar o monitor TESS", "Expand the TESS monitor"),
    t(
      "Quantas estrelas conseguimos observar de novo?",
      "How many stars can we observe again?",
    ),
    t(
      "Ampliamos a amostra de 12 para até 24 TICs por setor e incorporamos o setor 101. A ordem pelo SHA-256 do identificador é determinada antes de consultar o brilho. Mantemos os alvos de referência e acompanhamos os já monitorados disponíveis na lista. Os 24 podem incluir repetições.",
      "We expand the sample from 12 to up to 24 TICs per sector and add sector 101. The order by the SHA-256 of the identifier is set before looking at the brightness. We keep the reference targets and follow the already monitored ones available in the list. The 24 can include repeats.",
    ),
    t(
      "A comparação usa a cobertura anterior à etapa 20 como base fixa. Cada estrela conta uma vez e cada par de estrela e setor contribui com uma curva válida. O mapa separa ausência de observação no monitor e exclusão por qualidade. As curvas extras do arquivo histórico entram na análise multissetorial, fora desses totais.",
      "The comparison uses the coverage before stage 20 as a fixed baseline. Each star counts once and each star and sector pair contributes one valid curve. The map separates no observation in the monitor from exclusion for quality. The extra curves from the historical archive go into the multi-sector analysis, outside these totals.",
    ),
    t(
      "Novos setores a cada atualização · protocolo 20.1",
      "New sectors on every update · protocol 20.1",
    ),
    "ampliacao",
    "monitor.py expansion.py pipeline.py Growth.tsx Coverage.tsx monitor.yml",
  ],
  [
    t("Cruzar com as listas do TESS", "Cross-check the TESS lists"),
    t(
      "Alguém já encontrou este sinal?",
      "Has anyone already found this signal?",
    ),
    t(
      "Comparamos cada estrela do monitor com as listas públicas de candidatos TOI e CTOI. Um período igual, ou um múltiplo simples dele, indica um sinal conhecido. A consulta acontece depois da busca e não alimenta os modelos.",
      "We compare each star in the monitor with the public lists of TOI and CTOI candidates. An equal period, or a simple multiple of it, indicates a known signal. The lookup happens after the search and does not feed the models.",
    ),
    t(
      "O alerta privado separa sinal forte, quedas para revisar e outras variações de brilho. O sinal forte precisa passar em todas as checagens automáticas, com as duas listas consultadas. Mesmo assim, ainda é um candidato e depende de revisão humana.",
      "The private alert separates strong signals, dips to review and other brightness variations. A strong signal must pass every automatic check, with both lists consulted. Even so, it is still a candidate and depends on human review.",
    ),
    t(
      "Consulta a cada coleta · protocolo 21.1",
      "Lookup on every collection · protocol 21.1",
    ),
    "monitoramento",
    "known.py alerts.py monitor.py candidates.yml alerts.yml monitor.yml",
  ],
  [
    t("Provar a busca", "Prove the search"),
    t(
      "O Asteria acharia um planeta se ele estivesse ali?",
      "Would Asteria find a planet if it were there?",
    ),
    t(
      "Escondemos planetas simulados em curvas reais e repetimos a busca sem informar a resposta. Fazemos o mesmo com candidatos que o TESS já publicou. Só depois comparamos o período e a época.",
      "We hide simulated planets in real curves and repeat the search without giving the answer. We do the same with candidates TESS has already published. Only then do we compare the period and the epoch.",
    ),
    t(
      "O treino mensal usa sinais confirmados ou descartados por astrônomos. Cada estrela fica sempre no treino ou sempre no teste. O modelo novo só entra em uso se for melhor nas estrelas de teste. O alerta privado segue as regras medidas aqui.",
      "The monthly training uses signals confirmed or ruled out by astronomers. Each star stays always in training or always in the test. The new model goes into use only if it does better on the test stars. The private alert follows the rules measured here.",
    ),
    t(
      "Todo mês · protocolos 22.1 a 22.3",
      "Every month · protocols 22.1 to 22.3",
    ),
    "prova",
    "recovery.py benchmark.py evidence.py learning.py alerts.py Proof.tsx proof.yml",
  ],
  [
    t("Ampliar a busca", "Widen the search"),
    t(
      "E se olharmos vinte mil estrelas por dia?",
      "What if we looked at twenty thousand stars a day?",
    ),
    t(
      "Sorteamos estrelas com pelo menos dois setores, fora das listas de candidatos. Cada curva passa pela mesma busca da prova. Depois unimos setores vizinhos para achar períodos longos e procuramos quedas únicas.",
      "We draw stars with at least two sectors, outside the candidate lists. Each curve goes through the same search used in the proof. Then we join neighboring sectors to find long periods and look for single dips.",
    ),
    t(
      "A mesma busca roda com as curvas invertidas, onde nenhum planeta pode aparecer. Isso mede os avisos falsos. O nome de uma estrela com sinal inédito não entra no site nem no repositório.",
      "The same search runs with the curves inverted, where no planet can appear. That measures the false alarms. The name of a star with an unlisted signal does not go on the site or in the repository.",
    ),
    t(
      "Todo dia · protocolos 23.1 e 27.5",
      "Every day · protocols 23.1 and 27.5",
    ),
    "ampla",
    "wide.py dips.py sky.py evidence.py alerts.py Wide.tsx wide.yml",
  ],
  [
    t("Conferir nos pixels", "Check the pixels"),
    t(
      "E se a queda vier da estrela vizinha?",
      "What if the dip comes from the star next door?",
    ),
    t(
      "Subtraímos a imagem durante a queda da imagem fora dela. O que sobra mostra onde a luz sumiu. Depois ajustamos um trânsito realista para estimar o tamanho e calculamos a chance de ser um alarme falso.",
      "We subtract the image during the dip from the image outside it. What remains shows where the light was lost. Then we fit a realistic transit to estimate the size and calculate the chance of a false alarm.",
    ),
    t(
      "Medimos o acerto em planetas confirmados e em alarmes falsos já conhecidos. Um sinal só é forte se a luz sumir na própria estrela. Mesmo assim, ele ainda é um candidato.",
      "We measure how often it is right on confirmed planets and on known false alarms. A signal is strong only if the light is lost on the star itself. Even then, it is still a candidate.",
    ),
    t("Todo dia · protocolo 24.1", "Every day · protocol 24.1"),
    "pixels",
    "vet.py pixels.py transit.py odds.py trials.py Pixels.tsx",
  ],
  [
    t("Montar o dossiê", "Build the dossier"),
    t("O que um especialista precisa ver?", "What does an expert need to see?"),
    t(
      "Medimos o centro de cada queda e calculamos o período com a sua margem de erro, unindo setores distantes quando não há dúvida na contagem das voltas. Depois montamos um PDF com medidas, curvas, pixels, checagens e limites.",
      "We measure the center of each dip and calculate the period with its margin of error, joining distant sectors when the count of orbits leaves no doubt. Then we build a PDF with measurements, curves, pixels, checks and limits.",
    ),
    t(
      "O dossiê de um sinal inédito segue só no e-mail privado, com um texto para cada destino. O envio aos especialistas depende da revisão de uma pessoa.",
      "The dossier of an unlisted signal goes only in the private e-mail, with a text for each recipient. Sending it to the experts depends on a person's review.",
    ),
    t("A cada sinal · protocolo 25.1", "For each signal · protocol 25.1"),
    "dossie",
    "dossier.py transit.py alerts.py vet.py Submission.tsx",
  ],
  [
    t("Somar os setores", "Add up the sectors"),
    t(
      "Como ver uma queda menor que o ruído?",
      "How do you see a dip smaller than the noise?",
    ),
    t(
      "O TESS voltou às mesmas estrelas várias vezes desde 2018. Medimos a queda e o erro em cada trecho de cada setor e sobrepomos tudo em centenas de milhares de órbitas possíveis. As passagens de um planeta só se somam na órbita certa.",
      "TESS has returned to the same stars many times since 2018. We measure the dip and its error in every stretch of every sector and fold everything on hundreds of thousands of possible orbits. The passages of a planet add up only on the right orbit.",
    ),
    t(
      "O sinal precisa aparecer nas duas metades dos dados e em uma só parte da órbita. Medimos o ganho com planetas conhecidos e simulados, e os avisos falsos com as curvas invertidas.",
      "The signal has to appear in both halves of the data and in only one part of the orbit. We measure the gain with known and simulated planets, and the false alarms with the curves inverted.",
    ),
    t("Todo dia · protocolo 26.1", "Every day · protocol 26.1"),
    "soma",
    "stack.py gain.py wide.py vet.py Stack.tsx stack.yml",
  ],
  [
    t("Atualizar o site", "Update the site"),
    t("O que roda sozinho?", "What runs on its own?"),
    t(
      "A verificação diária procura mudanças no catálogo e no piloto, além de novos setores do TESS. Toda segunda-feira às 10h41 UTC, ou quando há um setor novo, o GitHub coleta os dados, recalcula os painéis dinâmicos e executa os testes. A publicação inclui os arquivos de código da versão compilada.",
      "The daily check looks for changes in the catalog and in the pilot, as well as new TESS sectors. Every Monday at 10:41 UTC, or when there is a new sector, GitHub collects the data, recalculates the dynamic panels and runs the tests. The publication includes the code files of the compiled version.",
    ),
    t(
      "Se ambos os índices do TESS estiverem fora do ar, a rotina mantém as curvas anteriores e avisa no relatório. Uma falha de validação bloqueia a nova publicação.",
      "If both TESS indexes are down, the routine keeps the earlier curves and says so in the report. A validation failure blocks the new publication.",
    ),
    t(
      "Código sincronizado a cada publicação",
      "Code synchronized on every publication",
    ),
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
    document.title = t(
      "Asteria · Método e código",
      "Asteria · Method and code",
    );
    say(
      code
        ? ""
        : t(
            "Arquivo indisponível nesta versão.",
            "File unavailable in this version.",
          ),
    );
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
        <a href={location.pathname}>
          <i className="spectrum" /> ASTERIA
        </a>
        <a
          href={
            en
              ? "./?codigo=" + sectionNumber(id)
              : "./en.html?codigo=" + sectionNumber(id)
          }
          hrefLang={en ? "pt-BR" : "en"}
        >
          {en ? "Português" : "English"}
        </a>
        <a href={repo}>{t("Repositório ↗", "Repository ↗")}</a>
      </div>
      <h1>{t("Método e código", "Method and code")}</h1>
      <p>
        {t(
          "Da luz da estrela à análise da IA. Escolha uma etapa para conhecer o método e consultar os arquivos desta versão.",
          "From the star's light to the AI analysis. Choose a stage to learn the method and see the files of this version.",
        )}
      </p>
      <div className="bookgrid">
        <aside aria-label={t("Etapas do projeto", "Project stages")}>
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
          aria-label={t("Etapa do projeto", "Project stage")}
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
              ? t("Automação", "Automation")
              : t("Etapa ", "Stage ") + pad(id) + " / " + title}
          </small>
          <h2>{question}</h2>
          <p>{how}</p>
          <p>{what}</p>
          <div className="booklinks">
            <strong>{when}</strong>
            <a href={location.pathname + "#" + link}>
              {t("Abrir no site ↗", "Open on the site ↗")}
            </a>
          </div>
          <h3>{t("Arquivos da etapa", "Files of this stage")}</h3>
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
                  say(t("Código copiado.", "Code copied."));
                } catch {
                  say(
                    t(
                      "Selecione o texto para copiar.",
                      "Select the text to copy.",
                    ),
                  );
                }
              }}
            >
              <Copy size={15} />
              {t("Copiar", "Copy")}
            </button>
            {code && (
              <a
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(code)
                }
                download={name}
              >
                <Download size={15} />
                {t("Baixar", "Download")}
              </a>
            )}
          </div>
          <div role="status">{msg}</div>
          <pre
            key={name}
            tabIndex={0}
            aria-label={t("Código de ", "Code of ") + name}
          >
            <code>{code || (!msg ? t("Carregando…", "Loading…") : "")}</code>
          </pre>
          <p>
            {t(
              "Os módulos Python trabalham juntos. Para reproduzir os estudos, use o ambiente e os dados do projeto completo.",
              "The Python modules work together. To reproduce the studies, use the environment and data of the full project.",
            )}
          </p>
          <div className="booklinks">
            <a href={repo + "/blob/main/" + folder(name) + name}>
              {t("Arquivo no GitHub", "File on GitHub")}{" "}
              <ArrowUpRight size={15} />
            </a>
            <a href={repo + "/blob/main/RUNBOOK.md"}>
              {t("Guia de execução ↗", "Runbook ↗")}
            </a>
          </div>
        </article>
      </div>
    </main>
  );
}
