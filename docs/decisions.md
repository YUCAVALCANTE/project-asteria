# Decisões do piloto

- O manifesto introduz a observação antes da simulação. A direção visual vem dos cartazes enviados pelo usuário. As artes são composições vetoriais originais. O leque colorido é ilustrativo e não representa um espectro medido.
- As três curvas são observações reais. Os parâmetros do catálogo controlam somente a ilustração e a comparação posterior. A busca não recebe a resposta. A simulação virtual é opcional e identificada. A estrela totalmente sintética permanece restrita a ensaios no terminal.
- Download limitado a três FITS públicos pelo índice do MAST em vez de descoberta irrestrita de produtos. O Astropy sinalizou inconsistências em extensões do primeiro FITS sem DATASUM. A soma em complemento de um dos bytes originais, incluindo o preenchimento, foi válida em todos os blocos. O teste de corrupção modifica um byte e exige rejeição.
- React, TypeScript, Canvas e SVG dispensam WebGL. O serviço Python é local. A interface não envia dados a terceiros. O modo de desenvolvimento Vite encaminha /api para a porta 8765.
- A órbita é uma representação esquemática, com escala ampliada e hipótese circular. A vista frontal usa separação projetada. O piloto não infere massa, atmosfera ou habitabilidade a partir do trânsito.
- Próximos marcos de pesquisa dependem da seleção de controles reais e falsos positivos com rótulos revisados, uma amostra maior e validação independente. Ficam pendentes a modelagem de escurecimento de bordo, a avaliação das janelas de tendência, M2/M3, TESS, Gaia, os laboratórios adicionais e a publicação. O piloto não justifica operar downloads em massa.


## Ampliação em 20/12/2026

O segundo lote adiciona três produtos Q2 ao piloto inicial e uma cópia pesquisável da solução padrão de cada planeta na tabela PS. O protocolo BLS continua o mesmo. A seleção privilegia trânsitos conhecidos, o que limita o uso destes exemplos para avaliar sensibilidade. As verificações automatizadas comparam as seis estrelas e o catálogo. A publicação continua separada da geração de candidatos.



## Pesquisa com observações reais

Os seis cenários interativos ficam fora do treino. A nova seção Pesquisa usa um lote fixo e separado de 216 curvas Kepler e 24 TESS. As decisões de seleção, exclusões e resultados estão em DATA_SOURCES.md e MODEL_CARD.md. O teste real foi aberto após o congelamento da versão kepler-v1. O teste fictício permanece independente. Os escores são exibidos para revisão científica e não alteram o catálogo. O modelo não é promovido devido à alta aceitação de falsos positivos.


## Validação v2

Preservamos os resultados da versão 1. O lote novo separa a triagem de eventos TCE, os modelos de curva e o diagnóstico de impulsos. A seleção por estrela é anterior às injeções. Cada braço usa limiar escolhido com a validação. O teste v2 já foi aberto e não deve orientar a escolha de novos hiperparâmetros. Não houve promoção automática nem construção da fila de revisão.

## Universo interativo

A ligação entre as tabelas PS e gaiadr3.gaia_source usa o identificador DR3 exato em texto, sem arredondar para número de ponto flutuante. A coleta inicial retornou 4.535 fontes Gaia. Excluímos fontes compartilhadas entre nomes de hospedeiros diferentes, distâncias acima de 100 pc, erros relativos de paralaxe maiores que 10% e RUWE acima de 1,4. Os cortes são escolhas do projeto. Podem excluir sistemas múltiplos. A inversão simples da paralaxe não corrige o ponto zero e não substitui uma inferência de distância com incertezas.

O mapa usa a época J2016.0. Para ascensão reta α, declinação δ e paralaxe em mas, usamos d = 1000 / paralaxe e posição d × (cos δ cos α, cos δ sen α, sen δ). A projeção ortográfica gira em dois eixos em torno do Sol. Os anéis estão no plano equatorial. Cor e tamanho distinguem profundidade e seleção. O gráfico de comparação usa escala linear comum para os raios.

Exigimos período positivo e semieixo conhecido ou estimável. Valores publicados como limites não viram medidas pontuais. Em 158 órbitas da primeira coleta, estimamos a em UA pela raiz cúbica de M × (P / 365,25)² com massa estelar em massas solares e período em dias. Em 278 órbitas faltava excentricidade e adotamos o círculo explicitamente. Para 0 ≤ e < 1 resolvemos E − e sen E = 2π (t mod P) / P por bisseção. As coordenadas no plano são a × (cos E − e, √(1 − e²) sen E). A estrela fica no foco. As fases iniciais e orientações são comuns por convenção didática. Não calculamos efemérides nem estabilidade dinâmica.

O atlas e as fichas de referência ficam separados da inferência. Nenhuma posição calculada entra nos modelos ou altera a validação v2.

## Triagem de sinais observados · etapa 5

O painel usa o primeiro pico BLS de cada produto do lote de pesquisa e as pontuações individuais kepler-v1. O processamento v2 produz métricas agregadas e não substitui essas pontuações. As simulações do laboratório ficam de fora. O código exige vínculo por identificador, igualdade do SHA-256 da curva entre manifesto e detecção e igualdade entre o escore BLS e o sinal sobre ruído do pico. Omite registros sem as três pontuações e limites finitos.

Cada método (BLS, RF e CNN) contribui uma vez se atingir seu limite v1. As medições são dependentes. Não interpretamos a contagem como probabilidade. Com menos de três passagens, a classe é Poucas passagens. Em seguida avaliamos os alertas par/ímpar e secundário. Na ausência de alertas, três votos dão Sinal consistente, dois dão Resultado dividido e zero ou um dão Baixo suporte.

A fila prioriza Sinal consistente. A prioridade média reúne os demais com pelo menos três passagens e ao menos dois votos. Os demais recebem prioridade baixa. Em cada nível, ordenamos por votos decrescentes, sinal sobre ruído decrescente e identificador crescente. O lote inicial produz 46, 150 e 44 registros nos três níveis, respectivamente. Esses cortes são escolhas operacionais sem validação como classificador independente. Treino, referência da estrela e controles estão disponíveis para inspeção e filtragem, fora da regra de triagem.

O histórico local é uma sequência de decisões com instante UTC, estado e nota. Sua chave combina versão, alvo, SHA-256 da curva, período e época. O estado atual corresponde à última decisão salva para essa chave. Um produto diferente não herda revisões. O histórico não alimenta a inferência. O JSON exportado contém também as notas pessoais e deve ser revisado antes de compartilhamento.

## Monitoramento de setores TESS

O monitor lê os nomes de produtos SPOC de dois minutos nas listagens públicas do MAST. As listagens são tratadas como texto. A amostra começa no setor 95 para comparação com o lote histórico e nos três setores regulares mais recentes na primeira execução. A cada consulta procura setores posteriores, os três últimos e pendências. Uma vez processado, o setor é fechado. O programa não detecta reedições de um produto já processado. O índice considera os setores regulares de até três dígitos.

A lista de acompanhamento contém os 24 TICs do lote original. Em cada setor selecionado entram os que estiverem disponíveis e até três outros TICs com menor SHA-256 da representação decimal, antes de examinar o brilho. O tamanho limita rede e armazenamento. As primeiras observações da amostra adicional podem ser de objetos já conhecidos em catálogos externos.

O leitor confere TIC, setor, cadência, checksum, qualidade e referência temporal BTJD. Preserva lacunas, sem juntar setores. Uma mediana não positiva em trecho contínuo impede a correção da curva e fica documentada nas exclusões. Falhas transitórias ficam pendentes. As curvas são analisadas com a mesma busca cega e parâmetros da v1. O arquivo experiments/monitor-v1.npz contém matrizes das árvores e os tensores da CNN originais, carregados sem pickle. Os limites permanecem iguais aos de research/scores.json. O nome e período de referência entram somente depois da inferência.

A comparação por TIC usa o período do primeiro pico de cada setor. A razão em relação a qualquer período principal anterior precisa diferir de 1 por menos de 0,01 para indicar semelhança. Não há correção de harmônicos nem teste de coerência de fase entre setores. A mudança de classe usa o setor anterior disponível. A contagem dessas mudanças se sobrepõe à comparação por período. Os relatórios registram a visão de cada execução. A ausência de associação não é evidência de ineditismo astronômico.

Os relatórios e as curvas reduzidas persistem em web/public/research/watch, com cópia para o servidor. O lote científico original e as avaliações ficam intactos. As notas humanas seguem somente no armazenamento do navegador.

## Dossiês de sinais · protocolo 1.0

Cada análise usa o pico principal observado de uma curva, normalizada com a mesma rotina da pesquisa. Usamos as séries reduzidas validadas por SHA-256, sem preencher lacunas e preservando a referência TDB de cada missão. Os rótulos de catálogo entram somente na apresentação. A triagem e o treinamento permanecem inalterados.

Para cada centro previsto dentro do intervalo observado, medimos a mediana do fluxo corrigido entre −0,5 e +0,5 durações. A referência é a média das medianas entre −1,75 e −0,75 e entre +0,75 e +1,75 durações. Os intervalos incluem a borda esquerda e excluem a direita. Cada um precisa de pelo menos duas exposições e 50% do número esperado pela cadência nominal. A diferença entre a referência e o centro, multiplicada por um milhão, é a queda local em ppm. Janelas insuficientes permanecem nulas. O total de centros pode diferir da contagem de eventos do BLS, que usa exposições dentro da passagem.

Calculamos a mediana das quedas locais. Com três ou mais janelas válidas também retiramos a maior queda e recalculamos a mediana para avaliar a dependência de um único evento. Qualquer diferença positiva conta como perda de brilho. Isso não avalia significância estatística. Repetimos o cálculo a meia órbita para apoiar a investigação de eclipses secundários. Os alertas par/ímpar e secundário vêm da busca BLS original. A curva sobreposta mostra medianas em 32 intervalos de largura igual entre −2 e +2 durações, omitindo intervalos vazios.

Para cada outro setor do mesmo TIC, comparamos o período P do relatório com os cinco picos independentes Pj. Aceitamos |fP/Pj − 1| < 0,01 para f em {1, 2, 3, 4, 1/2, 1/3, 1/4}. Também repetimos o teste de queda local com época, período e duração fixos no outro setor. A projeção não otimiza efemérides. O acúmulo de erro entre setores pode esconder uma repetição real. A semelhança de período também pode ocorrer ao acaso. Não excluímos contaminação de outras estrelas, atividade estelar ou sistemáticas instrumentais. Não atribuímos probabilidade de confirmação.

A assinatura por estrela inclui versão do protocolo, produtos e picos. Quando entra um novo setor, o monitor recalcula os dossiês da mesma estrela em ambas as direções. O arquivo público contém apenas observações e verificações derivadas, sem notas de usuário.

## Verificação multissetorial

A etapa 8 é um estudo fixo das cinco mudanças de período sem correspondência simples na etapa 7. O [protocolo 8.1](multissetorial.md) especifica a divisão entre ajuste e teste, a regra de cobertura e o complemento de setores de TOI-1052 feito antes da análise. O setor 1 não participa da avaliação. Os setores históricos têm manifesto próprio e não entram nas estatísticas anteriores do monitor. A avaliação dos cinco períodos já foi aberta. Novas hipóteses ou critérios precisam de outros dados reservados para verificação independente.

## Etapa 9 · expansão e prioridade de revisão

O protocolo 9.1 usa todos os eventos Q1_Q17_DR25_TCE do NASA Exoplanet Archive. O ranking é exploratório e não participa de treino ou avaliação de modelos. As tabelas Q1_Q17_DR25_KOI, cumulative e keplernames servem somente para remover por KIC estrelas com registro, inclusive falsos positivos. Não há verificação de todos os identificadores alternativos ou de publicações externas. A seleção não demonstra novidade científica.

Exigimos período, profundidade, sinal sobre ruído, número de passagens e duração positivos e finitos, com duração inferior ao período. Cada um dos cinco cortes vale um ponto. Exigimos pelo menos cinco passagens, sinal sobre ruído do modelo de pelo menos 10, profundidade de até 2.000 ppm, valor absoluto de tce_bin_oedp_stat abaixo de 3 e impacto entre zero inclusive e 0,9 exclusive. Campos opcionais ausentes não pontuam. Usamos o maior total por estrela, depois o maior sinal sobre ruído e, para desempatar, KIC e número do evento em ordem crescente. Esses cortes favorecem eventos rasos, frequentes e bem definidos. Podem descartar planetas reais e favorecer artefatos.

A amostra TESS é independente da fila Kepler. O monitor mantém os TICs adicionais nas próximas consultas. Para cada estrela fora do conjunto de referência usamos o pico principal da primeira observação incorporada. O período, o instante e a duração ficam fixos. Buscamos curvas SPOC de dois minutos nos setores 13, 27, 28, 67, 68, 94, 102 e 103 e nos demais setores já incorporados para o mesmo TIC. O setor original fica fora da verificação. Reutilizamos os 199 controles e os cortes da etapa 8 sem ajustar períodos. Não há levantamento de todos os setores históricos. Sem cobertura suficiente, o resultado permanece inconclusivo. Falhas ficam registradas para nova tentativa. O relatório mantém URLs, hashes, referências temporais e janelas sem dados.

## Etapa 10 · revisão dos trimestres

Fixamos os cinco primeiros eventos do ranking de 20 de dezembro de 2026 antes da análise. O protocolo 10.1 usa 78 arquivos de longa cadência do MAST e 248.096 medições Kepler aceitas em tempo BKJD/TDB. O relatório identifica cada arquivo por URL, versão, campanha e SHA-256. A análise é exploratória. A escolha usou os mesmos dados da busca DR25 e não há amostra independente de confirmação.

O BLS roda por trimestre com tempos, fluxos, incertezas e máscaras, sem receber período, época ou código de classificação. Mantemos o mínimo de um dia das etapas anteriores e usamos meio dia exclusivamente nesta revisão para incluir os sinais curtos. O limite superior é o menor entre 30 dias e metade da extensão temporal. Comparamos os cinco picos com a previsão após a busca. Exigimos diferença relativa inferior a 1%, pelo menos três eventos e razão sinal/ruído de pelo menos sete. A comparação de período não exige fase idêntica. Não excluímos alertas de eclipses.

Na segunda leitura usamos o centro previsto por tce_time0bk e o período publicado, sem realinhamento. A janela central tem uma duração do evento. As referências laterais começam a 0,75 duração e terminam no menor entre 1,75 duração e meio período menos 0,51 duração. O limite foi adaptado após constatar que as referências iniciais se sobrepunham em um evento curto. Cada parte precisa de metade das amostras esperadas ou duas, o que for maior. Intervalos maiores que 1,5 cadência invalidam a janela. Não preenchemos lacunas nem contamos trimestres ausentes. Medimos as medianas da luz de abertura e da luz corrigida em relação à média das medianas laterais. A quantidade de quedas positivas não é uma medida de significância. Ambos os fluxos compartilham a observação. Comparamos também pares e ímpares, a retirada da maior queda e a medição deslocada em meio período.

## Etapa 11 · triagem de falsos positivos

O módulo screen.py reconstitui o estimador ExtraTrees do estudo de validação usando exclusivamente o treino original. Antes de aplicar o modelo, exige que as pontuações para os 896 eventos de teste coincidam com a referência, com tolerância absoluta de 1e-9. O teste serve apenas para conferir a reprodução e não define novos limites. O programa recusa estrelas compartilhadas entre o estudo anterior e o ranking. A entrada tem 18 medidas DR25 e exclui identificadores e classificações do catálogo. Campos ausentes recebem a mediana do treino.

A maior pontuação entre quatro grupos indica semelhança com exemplos rotulados. A distribuição do ranking pode diferir da amostra de referência. A classe sem trânsito não distingue ruído instrumental e variabilidade da estrela. As pontuações não são probabilidades calibradas e não alteram o ranking. A aplicação semanal exige o mesmo retrato do ranking e verificações de integridade.

A página Método e código usa os arquivos reais do projeto importados como texto durante a compilação. O teste de interface compara cada arquivo exibido com sua fonte, em duas larguras. Trabalhos fixos e atualizações agendadas têm indicações próprias.

## 12.1 — Comparação independente com Gaia DR3

Amostra fixa da investigação Kepler, sem realimentar a triagem. Conferir o hash FITS, buscar em 3,6″ e exigir uma única fonte até 1″ sem propagar movimento próprio. Registrar todas as soluções, diferença absoluta dividida pelo período Kepler e respostas tabulares. SB1 motiva revisão, sem decisão automática. Reproduzir com python -m asteria.gaia_check.

## 14.1 — Validação antes da publicação

O fluxo Pages chama a CI com a revisão exata, inclusive para o commit de dados semanais. O manifesto de nove JSONs é gerado na compilação. A verificação é opcional no navegador e não altera conclusões científicas. A etapa 13 navega apenas entre medições disponíveis.

## 15.1 — Ampliação observacional do TESS

A seleção de referência continua com 24 alvos TESS do setor 1. A cota adicional por setor sobe de três para doze TICs, mantendo a ordenação crescente pelo SHA-256 do número decimal e incluindo os alvos acompanhados disponíveis. A lista e o hash do índice do MAST ficam em coverage, com uma entrada por setor concluído. A seleção independe do brilho, dos rótulos e das pontuações. A amostra não é representativa de todo o catálogo.

Revisitamos os setores 95, 107, 108 e 109 do monitor, sem alterar os dados de avaliação. Dos 36 produtos adicionais, 30 passaram e seis tiveram mediana de fluxo não positiva em trecho contínuo. O total histórico do monitor passou de 32 para 62 curvas e de 32 para 59 TICs únicos. Há 911.075 medições válidas. Cada par TIC e setor entra no máximo uma vez. Curvas auxiliares para confrontar épocas ficam fora da contagem. As comparações atuais consideram a ordem dos setores, enquanto os relatórios preservam a interpretação de cada execução.

Os testes validam o encaixe da amostra antiga na nova, a reconciliação dos selecionados com curvas e exclusões, a continuidade da referência temporal e a reprodução com o modelo congelado. O protocolo não reclassifica qualquer sinal como planeta confirmado.

## 16.1 — Comparação de redes sem mudança operacional

O treino [50710681568](https://github.com/YUCAVALCANTE/project-asteria/actions/runs/50710681568) usou o protocolo do commit 1b71701. Os 168 eventos de treino e os 30 de validação são reais, separados por estrela e associados entre os cinco primeiros picos. Rótulos definem os grupos e a perda. As entradas são as visões local e global com cobertura e os sete atributos do pico gerados na etapa 3. Catálogo, identificador, classificação e ordem de associação não entram como variáveis. As curvas novas do monitor não têm rótulos de referência validados e ficaram de fora.

Testamos dois codificadores por rede, um para cada visão. Uma arquitetura soma atalhos residuais e a outra usa filtros paralelos de 3, 7 e 15 posições. Cada configuração repete 180 atualizações com lotes de 32 e sementes 731, 732 e 733. A cada seis atualizações medimos a perda de validação e mantemos o mínimo por execução. A decisão usa a média das três pontuações com limite fixado antes dos testes, admitindo até 10% de falsos positivos na validação. Ambas aceitaram um negativo e nenhum positivo entre 15 de cada classe. Os cortes permaneceram intactos.

O relatório separa a classificação de picos associados da busca completa, que exige o pico mais forte com período e época corretos. Na busca completa, precisão é o número de acertos dividido pela soma de acertos, falsos positivos e picos errados. Sem aceitações ela é indefinida. A sensibilidade divide os acertos pelo número de planetas de referência.

No Kepler, em 48 estrelas, as duas redes recuperaram um dos 28 trânsitos cada. A residual aceitou só esse sinal. A multiescala aceitou ainda dois picos errados. No TESS, em 50 estrelas do setor 1, recuperaram zero e dois dos 25 trânsitos, respectivamente. Cada uma aceitou ainda três negativos. A multiescala também aceitou um pico errado. Os resultados da etapa 3 já eram públicos, portanto a comparação é exploratória. Não houve promoção de modelo nem alteração dos limites do monitor. A referência híbrida inclui dados simulados no treino.

## 16.1a — Orquestração e repetição mensal

A análise automática inclui cada produto distinto do monitor TESS e do acompanhamento auxiliar. A rotina relê o NPZ com verificação SHA-256. Preserva as pontuações originais da busca a cada dois minutos. Para as curvas auxiliares executa a mesma busca e os mesmos modelos congelados. A análise experimental repete o BLS após o agrupamento da etapa 3, com as mesmas sete entradas, visões e máscaras do treino. Pode identificar outro período. Quando não há pico utilizável, a ausência fica explícita. Pontuações, controles ou rótulos não cruzam de uma análise para a outra.

Os pesos de experiments/deep16 são verificados em cada execução. As duas médias de três redes não alteram o ranking ou a classificação operacional. Na primeira rodada semanal de cada mês UTC repetimos o treino em dados revisados, sem reaproveitar previsões como rótulos. O histórico inclui métricas dos dois testes, limiares e hash de entrada. A primeira linha veio de execução local. A repetição no conjunto fixo verifica estabilidade e não substitui uma nova avaliação externa.

O cruzamento usa coordenadas dos cabeçalhos FITS verificados, com cones de 3,6 segundos de arco e uma única associação até 1 segundo de arco, sem correção de movimento próprio. Uma consulta com várias posições pode conter vizinhos de outros alvos. Recalculamos a separação para cada posição antes da associação. A ausência de solução na tabela Gaia DR3 não descarta um sistema múltiplo. A resposta é reutilizada por produto e hash. As cinco posições do estudo Kepler são consultadas mensalmente, preservando o estudo original. Falhas de rede ficam pendentes e a última consulta válida permanece identificada.

O histórico de arquivos no Git preserva os relatórios anteriores. Falhas de integridade nas curvas reduzidas ou nos pesos interrompem a execução. A conferência do site inclui os dois novos relatórios, totalizando doze arquivos.

A linha do tempo registra o início de cada análise em UTC e exibe o horário de Brasília. As três primeiras entradas vieram das revisões b27986a, 7a0a0ea e e76fdf9. O histórico separa a reavaliação das curvas do treino mensal. O horário de disparo do GitHub pode diferir do agendamento.

## 17.1 — Anomalias sem rótulos em curvas observadas do TESS

O módulo anomaly.py lê somente a curva verificada e seus identificadores de produto. O número TIC define a divisão por estrela via SHA-256 módulo cinco. Em cada rodada, avaliamos um grupo, calibramos com o seguinte e treinamos com os outros três. Setores e produtos históricos da mesma estrela ficam juntos. Nenhum catálogo, classe, pontuação supervisionada ou injeção é usado no ajuste. Para equilibrar o peso das estrelas, amostramos por posição 512 janelas por TIC no treino e na calibração, com repetição em caso de escassez.

Usamos 31 amostras por janela, cerca de 60 minutos de ponta a ponta, e passo de cinco amostras. Descartamos janelas com fluxo não positivo ou intervalos fora de um a três minutos. Os tempos BTJD são preservados. No fluxo relativo à mediana da curva, subtraímos a mediana da janela. Dividimos pelo maior entre o erro mediano informado e 1,4826 vezes o desvio absoluto mediano das primeiras diferenças consecutivas dividido pela raiz de dois. Limitamos a entrada a ±12 nessa escala. O gráfico permite inspecionar as duas versões em ppm.

Treinamos cinco autoencoders 31–20–5–20–31 com GELU, AdamW, taxa 0,003, perda Smooth L1, lotes de 128 e 400 passos. As sementes vão de 1701 a 1705. O índice é a raiz do erro quadrático médio da reconstrução da entrada limitada, dividida pelo percentil 99 de erros de calibração. Guardamos até três janelas sem sobreposição por curva, por seleção gulosa em ordem decrescente do índice. Registramos a sequência em torno do maior desvio absoluto do brilho observado, com mesmo sinal e amplitude de pelo menos quatro vezes a escala de ruído. Este filtro descritivo não determina a origem de um evento.

O primeiro processamento avaliou 253.727 janelas sobrepostas em 97 curvas de 59 TICs. Uma posição alta pode resultar da atividade estelar, do instrumento, de uma curva longa ou de outra fonte de variabilidade. O índice não é uma probabilidade ou um teste de significância corrigido por múltiplas comparações. O protocolo não altera rótulos, decisões ou pesos do monitor. A entrada de novas estrelas pode mudar a calibração e a ordem.

## Alertas privados após publicação

O monitor compara o lote TESS publicado com o commit imediatamente anterior. O aviso é para revisão humana. Os limiares são heurísticas de triagem e não medem a probabilidade de descoberta.

- Anomalias observadas, incluindo arquivo. O evento principal de cada um de pelo menos dois setores do mesmo TIC deve ter o mesmo sentido, escore normalizado pelo percentil 99 de calibração de pelo menos 2 e sequência de pelo menos três pontos. Isso indica repetição do tipo de variação, sem estabelecer periodicidade.
- Quedas periódicas. Exigimos classificação consistente sem alertas, alvo sem rótulo e ausente do catálogo por TIC, uma única associação Gaia próxima sem órbita registrada e outro setor com período direto a menos de 1% de diferença. Em ambos exigimos três quedas positivas e profundidade positiva após remover a maior.
- Um resumo por atualização com novas combinações de TIC e tipo. Um caso que desaparece e retorna pode gerar novo aviso. Em falha de envio, reexecute o job de alerta da mesma execução. O Resend deduplica requisições idênticas por 24 horas. A publicação já terminou nesse ponto.
- Configure os segredos de Actions RESEND_API_KEY (somente envio) e ASTERIA_ALERT_TO (um único endereço da conta Resend). Para produção, use ASTERIA_FROM com remetente de domínio verificado. O padrão onboarding@resend.dev serve para teste pessoal. Sem os dois segredos obrigatórios o envio fica desligado, sem recuperação retroativa.
- Em Actions → Alertas privados → Run workflow na main, simulate lê os dados sem credenciais e test envia apenas um teste. O alerta e o destinatário não são publicados. Os dados científicos continuam públicos. Não há comunicação automática com pesquisadores.

## 18.1 · Investigações persistentes de anomalias TESS

A cada análise de curvas observadas, use os três trechos retidos por produto na etapa 17.1. Abra um caso por TIC e sentido do pico se o índice normalizado for pelo menos 1 e o pico for diferente de zero. A unidade é uma hipótese por direção de variação, não um evento individual. O conjunto não é um levantamento exaustivo. O limiar é uma escolha operacional e não uma probabilidade de descoberta.

- Detectada indica que nenhum pico do caso chegou a quatro vezes a escala de ruído. Inconclusiva indica uma ou duas medidas consecutivas acima desse limite ou ausência na nova seleção. Em investigação exige ao menos três.
- Promissora exige o trecho principal de um setor com índice de pelo menos 2 e sequência de pelo menos três pontos. Prioritária exige isso em dois setores distintos. O e-mail de anomalia mantém a comparação com o lote anterior e inclui o link permanente do caso. A triagem periódica separada mantém seus critérios.
- O tempo até o pico e o tempo de retorno são contados na sequência contígua acima de quatro vezes o ruído. Uma subida mais curta que a descida, com retorno observado abaixo do limite, sugere possível erupção. Para quedas, compare o horário do pico com a meia duração de cada lado do centro do trânsito previsto pelo melhor período da mesma curva. Essa coincidência não é validação independente.
- Compare os picos selecionados em outras estrelas do setor em uma janela de ±2 minutos. A coincidência pode ser casual e a ausência de coincidência não exclui interferência. Registre separadamente o resultado da consulta de órbitas Gaia. Não extrapole o nome AU Mic para outro TIC. A referência de contexto sobre erupções no setor 95 é https://doi.org/10.1093/mnras/stag1463 e não identifica automaticamente o evento.
- O histórico registra a primeira análise e as mudanças de evidências, status, revisão ou presença. O horário da revisão é distinto do tempo BTJD da medição. O resumo anterior permanece na Central e os lotes completos permanecem no Git. Um caso ausente conserva os últimos trechos rotulados como históricos.
- Para concluir manualmente um caso, registre em `docs/investigation-reviews.json` uma entrada indexada pelo campo `id` do arquivo baixado, com os campos `fingerprint` copiado dessa versão, `status` igual a Explicada ou Descartada, `reason` com a justificativa e `source` com um endereço HTTPS da fonte. O registro é público. Reexecute o módulo de investigações e os testes. A assinatura reúne os arquivos medidos da estrela, os setores fortes e a versão do protocolo. Uma curva nova ou reprocessada ou um novo setor forte exige outra revisão. Pequenas variações da rede entre treinos não reabrem o caso. O sistema não declara descobertas.

## 19.1 · Cruzamento bibliográfico por estrela

A análise roda depois da classificação de evidências e não fornece atributos aos modelos. Não altera a fila ou as condições dos alertas. A única identificação enviada à API pública da [Crossref](https://api.crossref.org/works) é o nome público pesquisado ou o DOI da referência de contexto.

1. Selecione os TICs de casos ativos. Acrescente os nomes de hospedeiras associados a um único TIC entre os registros com identificador do catálogo local da NASA. Nunca estime a identidade por semelhança de nome.
2. Para cada identificador, consulte até 30 resultados por relevância com query.title e filtro de artigos de periódico. Confira o identificador no título, admitindo separadores tipográficos e sufixos planetários. Descarte correspondências parciais de números, títulos de correção e retratação identificados pelo filtro e registros sem DOI utilizável. Não é uma verificação completa de retratações ou de arbitragem.
3. Agrupe por DOI, normalize caixa e retire marcação do título. Termos ingleses de erupção ou atividade são pistas para aumentos de brilho. Trânsito ou eclipse são pistas para quedas. A classificação usa o título e não resolve o evento nem determina a causa. Os resultados são ordenados por setor, tema, ano e DOI.
4. As marcações de setor são feitas por leitura humana. A lista CONTEXT guarda a relação entre TIC, DOI e setores. A seção 3.1 de [Dal, 2026](https://academic.oup.com/mnras/article/551/1/stag1463/8750561) descreve os setores 1, 27 e 95 para AU Mic. Só marcamos a interseção com os setores dos trechos do caso. A proximidade temporal ainda requer comparação independente com tempos, incertezas e curva original.
5. Guarde consultas, data da coleta, resultados anteriores em falha e pendências em literature.json. Interrompa novas chamadas se o serviço negar acesso ou limitar a taxa. A próxima execução prioriza os alvos pendentes. A assinatura do caso impede associar a bibliografia de uma versão a outra. Ausência de resultados pode refletir o limite de títulos, nomes alternativos ou menções só no corpo do artigo. Não há conclusão sobre novidade.

## 20.1 · Mais estrelas e observações repetidas

- A base fixa em index.json, growth.baseline e growth.before, guarda as contagens e seleções anteriores à primeira ampliação. O limite passa de 12 para 24 TICs fora do lote original por setor, na ordem SHA-256 do identificador decimal. Incluímos o setor histórico 101 e revisitamos 95, 107, 108 e 109. A mesma regra se aplica aos setores seguintes. Mantemos os alvos de referência e os alvos já monitorados quando disponíveis na lista processada. Repetições e cortes de qualidade reduzem o número de novas estrelas. Uma troca de lista que remova a seleção anterior interrompe a atualização.
- Os pares TIC e setor já coletados não são duplicados. As comparações cronológicas são recalculadas mesmo para curvas antigas quando se encontra um setor anterior. A amostra de teste congelada permanece isolada. Curvas adicionais de acompanhamento em follow.json não aumentam as contagens do mapa. Uma mediana não positiva em intervalo contínuo é uma exclusão auditável. Guardamos o motivo, o produto e seu hash. Falhas de rede continuam como pendências. O arquivo já baixado só é reutilizado após conferir o nome do produto e a integridade da curva.
- O mapa mostra diferenças em relação à base, não em relação à última semana. No primeiro lote, 59 estrelas passaram a 115, 62 curvas a 128 e 3 estrelas repetidas a 13. Das 147 seleções do monitor, 19 foram excluídas por qualidade, incluindo 9 exclusões anteriores. Outras 98 curvas históricas válidas entram na análise, com 5 exclusões no arquivo. A rede de anomalias avalia apenas janelas contínuas. A mudança de composição altera a calibração e pode mudar índices mesmo com medições idênticas. As revisões anteriores não são apagadas.
- No Gaia DR3, dois produtos do mesmo TIC com coordenadas exatamente iguais nos dois cabeçalhos FITS verificados podem compartilhar a consulta. O registro derivado mantém o hash do próprio FITS e identifica a consulta original em reusedFrom. Se as posições diferirem ou o alvo mudar, é necessária nova consulta. A opção --pending-literature da rotina pipeline reaproveita consultas bibliográficas já concluídas em uma retomada local. A atualização semanal continua realizando a pesquisa completa.
- Para uma queda periódica, a segunda curva precisa conferir com o dossiê em TIC, setor, hash, posição no ranking e período. Um pico com alerta de eclipse não serve de confirmação independente. A verificação de sinais novos roda depois de publicação bem-sucedida, tanto na atualização programada quanto em publicações diretas na main. As duas rotas são mutuamente exclusivas. Somente o destinatário privado configurado pode receber o resumo.

### 20.1 · Correção de segmentos curtos e retomada da publicação

Quatro curvas do monitor continham grupos contínuos de duas ou oito medições, com metade dos valores não positivos. Em grupos mais curtos que a janela de correção e com exatamente metade dos pontos não positivos, usamos a mediana positiva do próprio grupo como referência constante. Isso evita extrapolar uma tendência por reflexões repetidas dos mesmos pontos. Continuamos rejeitando medianas e tendências não positivas ou não finitas. Nenhuma amostra foi interpolada ou transferida entre intervalos. Recalculamos os períodos, os escores e os dossiês afetados. As anomalias usam diretamente a série observada, que permaneceu intacta.

Depois de uma compilação interrompida, o commit anterior pode não corresponder à versão publicada. Em atualizações diretas da main consultamos a última implantação bem-sucedida do GitHub Pages antes de publicar e comparamos os sinais com essa revisão. O monitor agendado continua comparando o lote validado com o pai imediato.

## 21.1 · Candidatos conhecidos e níveis de alerta

A consulta às listas TOI (NASA Exoplanet Archive) e CTOI (ExoFOP) ocorre depois da busca e não fornece atributos aos modelos. O arquivo candidates.json guarda todas as estrelas consultadas do monitor, inclusive as que não aparecem nas listas. Uma resposta incompleta é rejeitada e preserva a consulta anterior. Uma estrela ausente do arquivo conta como não verificada.

Os critérios anteriores para quedas periódicas continuam obrigatórios. Se o período estiver nas listas, ou for um múltiplo simples com diferença inferior a 1%, o sinal é conhecido e não gera aviso. Os demais entram em um destes níveis:

- Sinal forte. Exige as listas consultadas sem registro para a estrela, queda em pelo menos 80% das passagens de todos os setores disponíveis, com no mínimo seis passagens, profundidade entre metade e o dobro no segundo setor, queda a meia órbita de até um terço da principal, profundidade de até 2,5% e duração abaixo do limite de 6 horas da grade.
- Queda para revisar. Falhou em pelo menos um desses critérios. O aviso mostra qual.
- Outras variações de brilho. São as anomalias 17.1 e 18.1, apresentadas separadamente porque não são candidatos a planeta.

Os cortes são escolhas operacionais e não medem a probabilidade de um planeta. O teste em pixels e a probabilidade de falso positivo ainda não existem, e o aviso informa essa ausência. O texto para envio é um rascunho. O sistema não contata pesquisadores.

O registro de um CTOI no ExoFOP exige publicação em periódico revisado por pares, conforme a [ajuda oficial](https://exofop.ipac.caltech.edu/tess/help.php) consultada em 23/12/2026. Por isso, o aviso indica primeiro o fórum do Planet Hunters TESS e o contato científico da missão.

A procura por setores é diária. A coleta completa ocorre às segundas ou quando há setor novo ou pendente.

## 22 · Prova da busca, evidências e treino mensal

### 22.1 · Planetas simulados

Escondemos um planeta em duas curvas reais da mesma estrela, com a mesma órbita, e repetimos a busca do monitor sem informar os parâmetros. São sete faixas de tamanho e quatro de período, com 80 planetas em cada combinação. As estrelas têm pelo menos dois setores, sem rótulo e fora do catálogo de planetas e das listas TOI e CTOI. A ordem das estrelas, o período, a época e a altura da passagem vêm de uma semente fixa. Todas as estrelas entram antes de qualquer repetição na mesma combinação.

Um planeta conta como encontrado se um dos cinco picos tiver pelo menos três passagens, sinal/ruído de 7, período a menos de 1% e época a até meia duração. Conta como avisado se o par de setores passar pelas regras 22.3. O tamanho em raios da Terra supõe uma estrela com o raio e a massa do Sol. O sinal é aplicado ao fluxo já corrigido pela missão, com órbita circular e disco uniforme. A probabilidade geométrica do trânsito não entra na conta. As mesmas estrelas sem planeta medem os avisos falsos.

### 22.2 · Candidatos conhecidos

Usamos estrelas com um único registro TOI de período entre 1 e 13 dias e curva SPOC de dois minutos nos setores já consultados pelo projeto. O período publicado só é usado depois da busca. Se a incerteza da época acumulada até o setor superar meia duração, comparamos somente o período. A cada mês entram até 60 estrelas novas de cada grupo: planetas (CP e KP), falsos (FP e FA) e em análise (PC e APC). Uma mudança de classificação atualiza o rótulo da estrela já medida.

Esses alvos foram descobertos em dados do próprio TESS ou de outros levantamentos. A taxa de acerto não estima a chance de achar planetas que ninguém viu.

### 22.3 · Regras do alerta e modelo TESS

A primeira medição mostrou três defeitos nas regras anteriores. O alarme de eclipse usava o erro formal da fotometria, que ignora a variação da estrela, e descartava cerca de metade dos planetas simulados que a busca encontrava. A previsão da época em setores distantes acumulava o erro do período e errava a posição da queda. Os modelos treinados no Kepler ordenavam os sinais do TESS quase ao acaso. As regras novas foram ajustadas somente com estrelas de treino:

- Duas detecções independentes, em setores diferentes, com período a menos de 1% e profundidade entre metade e o dobro. Cada uma precisa de três quedas positivas, sinal/ruído de 7 e mediana positiva sem a maior queda. Não encadeamos datas entre setores.
- Quedas pares e ímpares só reprovam se a diferença superar 30% da profundidade e quatro vezes o erro medido na dispersão das próprias quedas. A queda a meia órbita reprova acima de 10% da principal e três vezes o seu erro.
- A média das notas do modelo nos dois setores precisa superar o corte de revisão. O sinal forte exige ainda o corte mais alto, as listas TOI e CTOI sem registro, queda em 80% de pelo menos seis passagens, queda a meia órbita de até um terço, profundidade de até 2,5% e duração abaixo de 6 horas.

O modelo é uma floresta aleatória de 200 árvores com 14 medidas do sinal. Os rótulos vêm do grupo de acompanhamento do TESS. Nenhuma previsão do projeto vira rótulo. Cada estrela pertence ao treino ou ao teste de forma permanente, conforme o SHA-256 do identificador. Os cortes vêm de validação cruzada por estrela dentro do treino. O corte de revisão aceita 90% dos planetas e o corte forte aceita no máximo 10% dos falsos.

Uma vez por mês treinamos de novo com os rótulos atuais. O modelo novo substitui o anterior somente se o limite inferior de 95% do ganho em precisão média, com reamostragem de estrelas, for maior que zero no teste. O teste é consultado todo mês, portanto uma sequência longa de comparações reduz a sua independência. O modelo não vê os pixels e não distingue uma estrela vizinha em eclipse.

Estas regras substituem as condições de quedas periódicas das seções Alertas privados e 21.1. A classificação v1 e os seus limites continuam publicados como referência histórica.

## 23 · Busca ampla

### 23.1 · Amostra, busca e sigilo

Uma rodada diária examina até 1.000 estrelas de um setor. A fila começa pelas curvas de 2 minutos, do setor mais novo até o 107, e segue pelas curvas TESS-SPOC de 200 segundos, do setor mais novo até o 56. Depois da primeira passagem por todos os setores, a fila volta para mais 1.000 estrelas de cada um. Um setor inédito passa na frente. A ordem das estrelas vem do SHA-256 do setor e do identificador. Entram somente estrelas com pelo menos dois setores, fora das listas TOI e CTOI e do catálogo de planetas. Os arquivos vêm da cópia pública do MAST na AWS, mantida pelo STScI.

Para cada estrela usamos o setor sorteado e os dois mais próximos. São três procuras:

- Quedas repetidas, com a busca e as regras 22.3.
- Períodos de 10 a 40 dias em setores vizinhos unidos, até metade do intervalo observado. Exigimos três quedas, cada uma com quatro vezes o ruído da curva, dez vezes no conjunto, profundidades entre si de até o dobro e nenhuma outra queda com 60% dessa força.
- Quedas únicas com 12 vezes o ruído, lados parecidos e nenhuma outra queda com 60% dessa força. Uma mudança simultânea no fundo ou na posição da luz reprova o evento. Pelo menos 65% da janela precisa estar abaixo de 40% da profundidade, porque uma erupção ou poucos pontos ruins podem simular uma queda média funda. A média das passagens longas segue a mesma regra.

O ruído de cada janela vem da dispersão da própria curva, não do erro formal. A profundidade máxima das quedas longas e únicas é de 2,5%. Objetos acima de 22 raios da Terra saem da conta, com o raio da estrela no catálogo do TESS. Sem esse raio, o sinal não pode ser forte. O sinal forte exige ainda uma única fonte Gaia a até um segundo de arco e nenhuma órbita dupla registrada. A posição do Gaia volta de 2016 para 2000, a época do catálogo do TESS, pois estrelas próximas se movem mais que isso.

Toda curva também é examinada de cabeça para baixo. Como nenhum planeta aumenta o brilho, os achados medem os avisos falsos, embora erupções e pulsações possam torná-los diferentes dos falsos reais. Até 40 planetas conhecidos do mesmo setor entram como controle e contam como reencontrados se um dos cinco picos tiver o período publicado a menos de 1%.

Quedas repetidas que falham em alguma checagem só entram na contagem, porque nas curvas invertidas elas aparecem na mesma proporção. O e-mail traz os sinais fortes, os períodos longos e as quedas únicas, no máximo dez por rodada.

O repositório, os logs e os artefatos públicos guardam apenas contagens. Os dados da estrela seguem somente no e-mail, enviado pela mesma máquina da busca. Se o envio falhar, a rodada para antes de registrar e o setor é examinado de novo. O sigilo evita anunciar um sinal antes da revisão, mas não impede que outra pessoa repita a busca, pois o código e os dados são públicos. A mesma regra passa a valer para sinais do monitor semanal sem registro TOI ou CTOI, que ficam em `evidence.json` só como contagem.

## 24 · Checagem nos pixels, tamanho e chance de engano

### 24.1 · Origem da queda

Para cada setor com o sinal, lemos o arquivo de pixels calibrados. Em cada passagem, a média das imagens dos dois lados da queda menos a média das imagens do centro mostra a luz que sumiu. Ajustamos uma mancha circular a essa diferença e comparamos o centro com a posição do catálogo, corrigida pelo movimento da estrela. Setores se combinam pela média ponderada, com um erro mínimo de 1,7 segundo de arco, porque o mapa e a forma da estrela não são perfeitos.

- Outra estrela: distância de pelo menos 10,5 segundos de arco, meio pixel, e 3,5 vezes o erro.
- A própria estrela: distância menor que essa e erro de até 7,5 segundos de arco.
- Sem resposta: os demais casos, sinais fracos na diferença e estrelas com magnitude abaixo de 6,8, que transbordam na câmera.

Os limites foram escolhidos com 80 planetas confirmados e 79 alarmes falsos, um setor cada. O teste publicado usa até 100 estrelas por grupo e inclui essas, portanto não é uma medida independente. Os alarmes falsos vêm da lista TOI, de onde os casos mais óbvios já saíram.

Um sinal só é forte se a luz sumir na própria estrela. Um período longo ou uma queda única sem resposta continua no e-mail, com aviso. Quando a queda é de outra estrela, o sinal sai do e-mail e entra apenas na contagem.

### 24.2 · Tamanho e chance de falso positivo

O ajuste usa órbita circular, brilho menor na borda da estrela com coeficientes aproximados de Claret (2017) e média durante a exposição. A massa e o raio do catálogo do TESS fixam o tamanho da órbita com folga de 15%. A incerteza vem de um passeio aleatório de 6.000 passos e soma 6% do raio da estrela. Não corrigimos a luz de vizinhas. Quedas únicas não têm ajuste, porque o período é desconhecido. Um sinal forte precisa de raio de até 22 vezes o da Terra também no ajuste.

A chance de falso positivo vem do TRICERATOPS 1.1.0, com 200 mil sorteios por cenário e três repetições. Retiramos as vizinhas que a checagem nos pixels excluiu. Limitamos a precisão informada a um quinto da profundidade. Sem esse teto, quase nenhum sorteio combinava com curvas muito precisas e o resultado mudava a cada tentativa, inclusive para planetas confirmados. O teto deixa o cálculo estável e em geral mais cauteloso, portanto o valor não equivale ao de um artigo de validação. Ele foi escolhido em 31 estrelas da mesma lista usada no teste publicado.

Uma chance de 50% ou mais impede o sinal forte. O limite de 1,5%, usado em estudos para validar um planeta, aparece no e-mail apenas como referência, pois muitos planetas confirmados não o alcançam com estes dados. Se o cálculo falhar, o sinal ainda pode ser forte e a mensagem informa a ausência.

As mesmas provas valem para os sinais reservados do monitor semanal. O TRICERATOPS envia a posição da estrela aos serviços públicos do MAST e do TRILEGAL. Nenhum nome entra nos logs, no repositório ou nos artefatos.

## 25 · Dossiê do candidato

### 25.1 · Medida do período e conteúdo

O centro de cada passagem vem do trânsito ajustado, deslocado até o menor resíduo. Uma reta entre o número da volta e o horário dá o período e a época, com erros que nunca ficam abaixo da dispersão observada. Setores distantes só entram quando a incerteza acumulada, multiplicada por três, fica abaixo de um quarto de volta e os horários concordam. Em 25 curvas simuladas, os desvios foram compatíveis com os erros informados. No TOI-2384.01, o resultado foi 2,1357030 ± 0,0000005 dias, para 2,1357026 ± 0,0000009 publicados.

O PDF tem três páginas em inglês: medidas e checagens, curvas com o modelo, e pixels com limites e arquivos. Se a montagem falhar, o e-mail segue sem ele. Uma queda única não tem período nem ajuste, e o dossiê informa isso.

O e-mail traz dois textos. O particular segue para o contato científico oficial do TESS, e o público segue para o fórum do Planet Hunters TESS, com o aviso de que publicar revela a estrela. O ExoFOP vem por último, porque exige artigo revisado por pares. Os quatro dados que ele pede, período, época, profundidade e duração, estão na primeira página. Asteria não envia nada a terceiros.

O exemplo público usa um planeta confirmado e passa pelo mesmo código. Duas checagens falham nele: o planeta está na lista TOI, e o Gaia mostra uma segunda estrela a menos de um segundo de arco.

### 25.2 · Lições do primeiro e-mail real

A primeira rodada com e-mail trouxe quatro sinais, e a revisão reprovou todos. Um era uma estrela que pulsa, outro um salto da câmera em uma estrela muito brilhante, e dois se repetiam sem que a busca percebesse, com características de estrelas duplas. Mudamos três regras:

- Uma queda única precisa ter as duas metades parecidas. A parte assimétrica pode ter até 10% da energia da queda. Em 515 quedas de planetas confirmados, 95% ficaram abaixo de 8,8%.
- Procuramos quedas do mesmo tamanho na luz bruta, porque a marcação de qualidade da NASA pode esconder repetições verdadeiras. Se elas existem, a queda não é única, e o e-mail informa o período provável.
- Um período longo ou uma queda única que falha em qualquer checagem chega como queda para revisar, sem destinos nem textos prontos.

## 26 · Soma de setores

### 26.1 · Todas as passagens em uma só conta

A busca comum olha até três setores e perde planetas pequenos ou de órbita longa. Aqui entram as estrelas com pelo menos oito setores de 2 minutos, até 30 setores cada, espalhados por toda a missão. Reduzimos cada curva a intervalos de 10 minutos e retiramos variações com mais de dois dias.

Para janelas de 2, 3, 4, 6 e 8 horas, cada ponto da curva recebe uma profundidade e um erro, medido no próprio setor. Dobramos essas medidas em órbitas de 2 a 100 dias, com passo de um quarto da janela ao longo de todo o intervalo observado. O valor de cada órbita é a soma das profundidades ponderada pelos erros. Uma única queda conta no máximo cinco vezes o erro, para que um defeito isolado não carregue a soma. Durações incompatíveis com o tamanho da estrela não são testadas.

Um sinal precisa de:

- Força de pelo menos 8 e destaque de 7,5 sobre as outras órbitas da mesma estrela.
- Pelo menos 75% dessa força sem a melhor passagem, e queda em 75% das passagens.
- Força de pelo menos 3 em cada metade dos dados. O sinal forte exige 5.
- Nenhuma outra parte da órbita, para baixo ou para cima, com metade da força. Isso reprova manchas e pulsações.
- Passagens pares e ímpares parecidas, e nada relevante a meia órbita. Isso reprova estrelas duplas.
- Profundidade de até 2,5% e tamanho de até 22 raios da Terra.

Depois valem as provas da etapa 24, nos seis setores em que as quedas são mais claras. Se passar em todas, o sinal é forte.

O período e a época são medidos de novo sem o limite por queda. Os erros vêm de repetir a conta oito vezes, cada vez sem um oitavo das passagens. Em 62 planetas conhecidos, 84% dos períodos ficaram a até dois erros do valor publicado e 90% a até três. O erro informado é, portanto, um pouco otimista.

### 26.2 · Medida

As regras foram escolhidas em 140 estrelas com planetas conhecidos e 120 sem. A medida publicada usa outras estrelas: 106 planetas conhecidos e 300 simulados, escondidos em 100 estrelas. A busca em três setores achou 65 dos conhecidos, e a soma achou 100. Entre as órbitas de 13 a 100 dias, passou de 1 para 21 em 25. Nos simulados de 1 a 4 raios da Terra, passou de 23 para 102. A comparação favorece a busca antiga, que conta qualquer queda repetida, enquanto a soma precisa passar em todas as regras acima. Muitos planetas conhecidos foram descobertos justamente com vários setores, portanto essa taxa não vale para planetas ainda ocultos. A repetição mensal usa todas as estrelas disponíveis e inclui as da escolha das regras.

Em 200 estrelas novas e fora das listas, as curvas invertidas deram um aviso falso. Na busca diária, uma em cada quatro estrelas é examinada também de cabeça para baixo.

A ordem das estrelas vem do SHA-256 do identificador, e a rodada seguinte continua de onde a anterior parou. Repositório, logs e artefatos seguem a regra de sigilo da etapa 23.

## 27 · Mais estrelas por dia

### 27.1 · Divisão, prioridade e e-mail

A busca ampla passa de 1.000 para até 10.000 estrelas por dia, em cinco máquinas que examinam um setor cada. A soma de setores usa três máquinas de 800 estrelas. As máquinas padrão do GitHub são [gratuitas em repositório público](https://docs.github.com/billing/managing-billing-for-github-actions/about-billing-for-github-actions), com [até 20 trabalhos simultâneos e seis horas cada](https://docs.github.com/en/actions/reference/limits). Usamos uma parte desse limite, porque os [termos](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) excluem cargas desproporcionais e tarefas alheias ao projeto.

Um setor novo passa na frente. Depois vêm as estrelas das imagens gerais, começando pelas que nunca tiveram uma observação de 2 minutos em nenhum setor. Elas passaram por menos buscas dedicadas, e cada setor tem mais de 100 mil. Esse critério mede atenção, não a chance de haver um planeta.

Com dez vezes mais estrelas, os avisos falsos também aumentam. O e-mail agora traz somente os sinais que passaram em todas as checagens, além daqueles em que uma checagem não pôde ser feita, por exemplo quando o Gaia está fora do ar. Um sinal reprovado entra apenas na contagem.

### 27.2 · Velocidade no Gaia

O Gaia mede a velocidade de muitas estrelas brilhantes várias vezes. Uma variação maior que os erros sugere uma estrela dupla. Usamos o critério de Katz e colaboradores (2023): pelo menos dez medidas, probabilidade abaixo de 0,01 e ajuste renormalizado acima de 4. A regra vale para a estrela e para vizinhas a até 10,5 segundos de arco, que os pixels não separam.

Em amostras da lista TOI, ela marcou 47 de 148 alarmes falsos e 10 de 185 planetas confirmados com medida disponível. Perder cerca de 5% dos planetas é o preço de retirar quase um terço dessas estrelas duplas.

### 27.3 · Uma vez por estrela

A primeira rodada dividida examinou 9.998 estrelas em 16 minutos, e nenhuma passou em todas as checagens. As imagens gerais têm 805 mil estrelas com pelo menos dois setores, mas elas somam 2,6 milhões de aparições. Agora cada estrela é sorteada somente no seu setor mais novo, e o limite sobe para 20.000 por dia. Nesse ritmo, a primeira passagem leva cerca de seis semanas. Um setor novo muda a vez das estrelas que ele contém, porque traz dados novos.

As estrelas já examinadas nas primeiras rodadas podem ter outra ordem na lista nova. Poucas serão repetidas ou puladas.

### 27.4 · Manchas e estrelas vizinhas

Examinamos à mão os três primeiros sinais fortes da soma de setores. Nenhum serve para enviar, e cada um mostrou uma falha das regras.

Dois eram manchas de uma estrela que gira. O filtro da busca retira a onda lenta, mas sobra a parte mais funda, parecida com uma queda. Agora medimos a onda na luz sem esse filtro, no mesmo período e com as quedas cobertas. Se a onda, do ponto mais alto ao mais baixo, for maior que a queda, o sinal é reprovado. Medimos a regra em 209 planetas conhecidos de até 13 dias: ela perde sete, todos em estrelas muito ativas. Nos períodos maiores, um setor não mostra a onda inteira e a checagem não é feita.

O terceiro tinha 24% de chance de vir de uma estrela vizinha, segundo o TRICERATOPS. Giacalone e colaboradores (2021) já tratam como alarme falso o que passa de 10%, e passamos a usar esse limite. Nos nossos testes, ele não tirou nenhum dos 18 planetas que passavam na regra anterior e tirou um dos seis alarmes falsos. A amostra é pequena.

### 27.5 · Abaixo do brilho normal

A segunda rodada da soma examinou 2.400 estrelas e deu um sinal forte. Era ruído em uma estrela fraca: a luz subia dos dois lados da passagem e quase não caía no meio. A profundidade compara a passagem com a luz logo ao lado, e por isso confundiu as duas coisas.

Agora a luz durante a passagem também precisa ficar abaixo do brilho normal da estrela, medido até 12 horas antes e depois. Essa queda deve ser de pelo menos metade da profundidade. O sinal reprovado tinha um quarto. Em 200 planetas conhecidos, nove ficaram abaixo do limite, contando os que têm período ou horário desatualizado no catálogo.

### 27.6 · Estrelas sem raio no catálogo

Um trânsito raro passou nas checagens sem que o tamanho do objeto fosse testado, porque o catálogo do TESS não traz o raio da estrela. A queda era real, mas a estrela é quente e grande, e o objeto teria mais de 22 raios da Terra. A queda em V, que se repete depois de anos, também indica uma estrela dupla.

Agora, quando falta o raio, ele é estimado com a cor, o brilho e a paralaxe do Gaia, desde que a paralaxe seja pelo menos cinco vezes maior que o erro. A temperatura vem da relação de Mucciarelli e colaboradores (2021), e a correção de brilho, da de Andrae e colaboradores (2018). Comparada com 1.981 estrelas do arquivo de exoplanetas da NASA, a estimativa ficou entre 0,92 e 1,5 vez o raio publicado em 90% dos casos. A poeira é ignorada, e o raio de estrelas muito quentes é menos preciso.

O sinal forte da soma de setores continua exigindo o raio do catálogo.

### 27.7 · Ondas duplas, rampas e Gaia fora do ar

Dois novos sinais fortes da soma foram revisados, e nenhum serve para enviar.

O primeiro era a própria estrela variando, com dois picos por volta. A regra 27.4 media uma onda simples e via só parte dela. Agora ela mede também a onda com metade do período. Em 195 planetas conhecidos de até 13 dias, a regra perde nove, contra sete da versão anterior.

O segundo juntava três passagens diferentes entre si, com rampas de luz perto do fim dos setores. Agora o brilho antes e depois da passagem precisa ser parecido: a diferença deve ser menor que metade da profundidade. Em 260 planetas conhecidos, a regra perde um.

Outros dois sinais chegaram ao e-mail porque o Gaia não respondeu, e ele já indicava que ambos eram estrelas duplas. Agora a consulta é repetida depois de 30 segundos e de mais dois minutos. Se o Gaia continuar fora do ar, o e-mail segue como antes e avisa que falta essa checagem.

### 27.8 · Várias voltas em um período

Mais dois sinais fortes e uma queda para revisar eram a variação contínua da própria estrela. A busca tomou três ou cinco voltas da estrela como um período só. No terceiro caso, havia duas ondas diferentes, e o período era o intervalo em que elas se reencontram.

A regra 27.7 media a onda no período do sinal e na metade dele. Agora ela mede juntas até oito ondas que cabem no período, desde que cada uma dure pelo menos o dobro da queda. Os três sinais passam a ser reprovados. Em 195 planetas conhecidos de até 13 dias, a regra perde 13, contra nove da versão anterior. Todos os perdidos têm quedas menores que 0,2%.

O teste de privacidade falhava às vezes porque o relógio podia mostrar os mesmos números que ele procura. O teste agora usa um horário fixo.

### 27.9 · Uma passagem em rampa

Um novo sinal forte da soma foi revisado e não serve para enviar. A última passagem ficava perto do começo de um setor, e logo depois a luz subia como uma rampa. Sem ela, o sinal ficava abaixo do mínimo da busca, no mesmo nível que a curva invertida da estrela alcança.

A regra 27.7 compara o brilho antes e depois na média de todas as passagens, e uma só passou despercebida. Agora cada passagem é medida separada. Sai da soma aquela em que o brilho antes e depois difere mais do que a profundidade média, e o que sobra precisa manter a força mínima de 8. Em 224 planetas conhecidos que passam nesse mínimo, a regra perde cinco.
