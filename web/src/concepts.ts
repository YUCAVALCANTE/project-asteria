// The short definition and the worked example are shared by help popovers and the glossary.
export const concepts = {
  doi19: [
    "DOI",
    "É um identificador permanente de uma publicação. Funciona como um endereço que acompanha o artigo mesmo quando o site da revista muda.",
    "Se duas buscas devolvem o mesmo DOI, mostramos uma só referência. Um DOI não garante que o artigo explique o sinal.",
  ],
  caseAlert: [
    "Critério de alerta",
    "O TESS observa o céu em períodos chamados setores. O trecho principal de cada um de dois setores diferentes precisa apresentar a mesma direção, índice de pelo menos 2 e três ou mais medições seguidas acima de quatro vezes o ruído.",
    "Três picos no mesmo setor contam como um único setor. A prioridade pede revisão humana e não confirma uma descoberta.",
  ],
  autoencoder: [
    "Autoencoder",
    "É uma rede que resume uma sequência de medições e tenta refazer a sequência usando só esse resumo.",
    "Aqui, 31 medições viram cinco números. Se a curva refeita fica distante da entrada, o trecho merece uma revisão.",
  ],
  oddity: [
    "Índice de anomalia",
    "Comparamos o erro de reconstrução com um valor que supera cerca de 99% dos erros em janelas de outras estrelas usadas na calibração.",
    "Um índice 2 significa o dobro desse valor. Muitas janelas da mesma curva se sobrepõem. Isso não dá uma probabilidade de descoberta.",
  ],
  btjd17: [
    "Tempo BTJD",
    "É o relógio usado nestas curvas do TESS. O horário é corrigido em relação ao centro de massa do Sistema Solar e expresso em dias.",
    "Para obter BJD na escala TDB, some 2.457.000 ao número mostrado. O gráfico usa minutos desde o início do trecho.",
  ],
  noise17: [
    "Escala de ruído",
    "Estimamos quanto o brilho costuma variar entre medições consecutivas, sem atravessar intervalos sem dados. Usamos a maior entre essa estimativa robusta e a incerteza mediana informada pelo instrumento.",
    "Uma variação quatro vezes maior chama atenção. Mesmo uma sequência de pontos pode ter origem instrumental.",
  ],
  sensitivity16: [
    "Sensibilidade",
    "De todos os trânsitos que sabemos que existem nesta amostra, qual fração o modelo encontrou?",
    "Se havia dez e o modelo recuperou dois, a sensibilidade foi de 20%.",
  ],
  false16: [
    "Falsos positivos",
    "São sinais aceitos pelo modelo em estrelas do grupo negativo, que contém fenômenos confundidos com trânsitos.",
    "Uma estrela passando à frente de outra pode produzir uma queda de brilho parecida com a de um planeta.",
  ],
  wrong16: [
    "Pico errado",
    "A estrela tem um trânsito conhecido, mas o modelo aceitou outra repetição de brilho.",
    "Mesmo que a estrela tenha um planeta, precisamos acertar quando o trânsito aparece e a frequência com que se repete.",
  ],
  residual: [
    "CNN residual",
    "Essa rede aprende a modificar a representação do sinal aos poucos. Um atalho soma a informação anterior à transformação aprendida.",
    "A rede compara a curva de um ciclo inteiro com uma visão ampliada da queda de luz.",
  ],
  multiscale: [
    "CNN multiescala",
    "Essa rede procura padrões usando janelas de três tamanhos ao mesmo tempo.",
    "Uma janela estreita pode destacar uma borda rápida e uma janela larga pode captar a forma de toda a queda de luz.",
  ],
  tessField: [
    "Setor do TESS",
    "Durante uma parte da missão, o telescópio observa uma região do céu e mede repetidamente a luz das estrelas. Cada período de observação recebe um número.",
    "Uma estrela pode voltar ao campo de visão em outro setor. As duas curvas mostram épocas diferentes da mesma estrela.",
  ],
  sbone: [
    "SB1 · Binária espectroscópica",
    "As linhas na luz de uma estrela se deslocam quando ela se aproxima e se afasta de nós. O Gaia detectou um conjunto de linhas, compatível com uma estrela em órbita.",
    "É como ouvir só uma das vozes de uma dupla. A outra pode ser fraca demais para aparecer separadamente.",
  ],
  arcsecond: [
    "Segundo de arco",
    "É uma medida de ângulo no céu. Um grau contém 3.600 segundos de arco.",
    "Dois pontos próximos na imagem ainda podem estar muito distantes um do outro no espaço.",
  ],
  aiScore: [
    "Pontuação do modelo",
    "Cada uma das 300 árvores compara as medidas com exemplos de treino. A média das respostas distribui 100 pontos entre quatro grupos. O maior valor indica a classe escolhida.",
    "Se um grupo recebe 40 pontos e os demais recebem 30, 20 e 10, ele fica em primeiro. Isso não significa que haja 40% de chance de um planeta.",
  ],
  blindQuarter: [
    "Busca cega por trimestre",
    "O programa recebe só a curva de luz daquele trecho e procura um intervalo regular entre quedas. Só depois comparamos o resultado com o período registrado pelo Kepler.",
    "Se o catálogo indica 10 dias e a busca encontra 10,04 dias, a diferença é menor que 1%. A coincidência sozinha não identifica a causa.",
  ],
  reviewQuarter: [
    "Trimestres do Kepler",
    "O Kepler dividiu as observações em campanhas numeradas de 0 a 17, identificadas pela letra Q. A maioria durou cerca de três meses.",
    "Q4 é uma dessas campanhas. Uma estrela pode ficar fora de alguns arquivos ou ter poucos dados em um trimestre.",
  ],
  sapPair: [
    "Duas medidas da mesma luz",
    "O fluxo de abertura soma a luz dos pixels escolhidos para acompanhar a estrela. O fluxo corrigido tenta retirar efeitos do telescópio. Usamos as mesmas passagens nas duas leituras quando disponíveis.",
    "Se a queda só aparece após a correção, vale olhar o processamento com mais cuidado. As duas versões vêm do mesmo telescópio.",
  ],
  resistance: [
    "Sem a maior queda",
    "Recalculamos a mediana depois de retirar a queda mais profunda. Isso ajuda a perceber se um único episódio pesa muito no resultado. Exigimos três passagens úteis.",
    "Com quedas de 10, 30 e 500 ppm, a mediana é 30. Sem a maior, passa a 20 ppm.",
  ],
  archiveEvent: [
    "Evento do Kepler · TCE",
    "Quando uma série de quedas de brilho passa pelos critérios do detector do Kepler, ela ganha um número dentro daquela estrela. É uma pista que ainda precisa ser investigada.",
    "O evento 3 é a terceira série registrada para a estrela. Um único evento pode reunir dezenas de passagens. Ruído e eclipses também podem produzir eventos.",
  ],
  reviewPoints: [
    "Prioridade de revisão",
    "Somamos um ponto para cada uma das cinco condições atendidas. Uma medida ausente não ganha ponto. Os limites são escolhas exploratórias deste projeto.",
    "Um sinal com 5 de 5 atende aos cinco filtros e ainda pode ser uma falha do instrumento. A nota não é uma porcentagem de certeza.",
  ],
  transitPath: [
    "Parâmetro de impacto",
    "Indica por onde o objeto passaria na frente da estrela, segundo o modelo. Medimos a distância até o centro usando o raio da estrela como unidade.",
    "Zero indica que a passagem cruzaria o centro. Perto de um, passaria junto à borda. O valor depende do ajuste feito pelo Kepler.",
  ],
  refit: [
    "Período ajustado",
    "É a duração da volta que melhor alinha as quedas nas curvas usadas para o ajuste. Testamos intervalos próximos do valor inicial antes de abrir as curvas reservadas.",
    "Um erro de um minuto por volta desloca a previsão em cem minutos depois de cem voltas. Encontrar um bom alinhamento em um grupo de dados não garante que ele se repita em outro.",
  ],
  offsets: [
    "Deslocamentos de horário",
    "Mantemos o intervalo entre passagens e deslocamos a sequência inteira para outros horários. Assim podemos verificar se quedas parecidas também aparecem em momentos diferentes do previsto.",
    "Se uma previsão supera 60% dessas comparações, cerca de 40% produziram quedas iguais ou maiores. Os horários usam a mesma curva e podem compartilhar medições.",
  ],
  localDepth: [
    "Queda mediana local",
    "Em cada passagem prevista, comparamos o brilho típico do centro com o brilho logo antes e depois. Depois ordenamos as diferenças e usamos o valor do meio, chamado mediana.",
    "Se três quedas forem de 20, 40 e 900 ppm, a mediana será 40 ppm. Um valor negativo significa que, nessa comparação, a estrela ficou mais brilhante.",
  ],
  watch: [
    "Período diferente",
    "Comparamos o intervalo entre quedas de brilho com os picos principais já guardados para a mesma estrela. Uma diferença de pelo menos 1% em relação a todos eles recebe esta marca.",
    "Por exemplo, uma repetição de 6 dias após uma de 3 dias pode ser o mesmo sinal com passagens perdidas. O corte serve para triagem e não identifica sozinho um planeta.",
  ],
  queue: [
    "Fila de sinais",
    "Cada linha representa a repetição mais forte em uma curva de luz. Uma estrela observada em vários setores pode ter várias linhas. A mesma estrela pode ter outros sinais.",
    "O programa calcula um pico mesmo em medições ruidosas. Entrar na fila não significa que encontramos um planeta.",
  ],
  priority: [
    "Prioridade de revisão",
    "É a ordem sugerida para a leitura das curvas. O programa conta quantas passagens foram medidas, procura alertas e compara três resultados com seus limites.",
    "Um sinal com prioridade alta merece inspeção. Pode ser um planeta conhecido, uma estrela dupla ou outro fenômeno.",
  ],
  agreement: [
    "Concordância dos métodos",
    "Comparamos a busca BLS e dois modelos da versão 1 com os limites escolhidos na validação. Todos olham para o mesmo sinal e podem errar juntos.",
    "3 de 3 significa que todos atingiram o limite. Esse número não mede a chance de existir um planeta.",
  ],
  depth: [
    "Profundidade do sinal",
    "É a fração do brilho que parece desaparecer durante uma passagem, estimada aqui pela busca BLS.",
    "Uma queda de 1.000 partes por milhão (ppm) corresponde a 0,1% da luz da estrela.",
  ],
  review: [
    "Revisão humana",
    "É a sua decisão de trabalho sobre uma curva. Você pode acompanhar um sinal, arquivá-lo ou voltar a analisá-lo.",
    "Arquivar mantém a observação e suas notas. Nenhuma decisão aqui altera o catálogo ou treina os modelos.",
  ],
  gaia: [
    "Gaia DR3",
    "Gaia é uma missão da Agência Espacial Europeia que mediu onde ficam as estrelas e como elas se movem. DR3 é a terceira publicação de dados.",
    "O número longo identifica uma fonte nessa edição. Ele liga a ficha da NASA ao ponto correspondente no mapa.",
  ],
  coords: [
    "Coordenadas no céu",
    "A ascensão reta e a declinação funcionam como longitude e latitude no céu. Juntas dão a direção em que vemos a estrela.",
    "Imagine apontar uma lanterna. As coordenadas dizem para onde apontar. A distância indica quanto a luz precisa percorrer.",
  ],
  parallax: [
    "Paralaxe",
    "Feche um olho e depois o outro olhando para seu dedo. Ele parece mudar de posição em relação ao fundo. A Terra, ao girar em torno do Sol, permite fazer algo parecido com as estrelas.",
    "Quanto menor o deslocamento, mais distante a estrela. Aqui dividimos 1.000 pela paralaxe em milésimos de segundo de arco (mas) para estimar a distância em parsecs.",
  ],
  ruwe: [
    "Qualidade do ajuste (RUWE)",
    "Indica se o movimento de uma estrela simples explica bem as posições medidas por Gaia. Um valor perto de 1 costuma indicar boa concordância.",
    "Por cautela, o mapa omite valores acima de 1,4. Uma estrela dupla pode complicar essa medição.",
  ],
  light: [
    "Ano-luz",
    "É a distância que a luz percorre em um ano. É uma medida de comprimento, como o quilômetro.",
    "Se uma estrela fica a 40 anos-luz, nós a vemos como era há cerca de 40 anos.",
  ],
  axis: [
    "Semieixo maior",
    "É metade da maior largura da órbita. Se ela for circular, é a distância do planeta à estrela. Em uma órbita alongada, essa distância varia.",
    "Uma unidade astronômica (UA) equivale a cerca de 150 milhões de quilômetros. A órbita da Terra tem semieixo maior de aproximadamente 1 UA.",
  ],
  ecc: [
    "Excentricidade",
    "Mede quanto uma órbita se afasta da forma de um círculo. Zero indica uma órbita circular. Quanto mais perto de 1, mais alongada é a elipse.",
    "Quando o valor é desconhecido, usamos um círculo para ilustrar o período. Isso não significa que a órbita real seja circular.",
  ],
  planet: [
    "Exoplaneta",
    "Um planeta que fica fora do Sistema Solar. Os que aparecem aqui giram ao redor de outras estrelas.",
    "Em Kepler-6 b, Kepler-6 é o nome da estrela. A letra b identifica um planeta daquele sistema.",
  ],
  star: [
    "Estrela",
    "Uma esfera quente de gás que produz luz. O Sol é a estrela mais próxima de nós.",
    "No Asteria, o telescópio mede a luz da estrela. Uma pequena mudança nessa luz pode dar pistas sobre um planeta que passa à frente dela.",
  ],
  orbit: [
    "Órbita",
    "É o caminho que um planeta percorre ao redor da estrela, mantido pela gravidade.",
    "A animação simplifica esse caminho e amplia o planeta para você conseguir vê-lo. Girar a vista só muda o ponto de observação.",
  ],
  period: [
    "Período orbital",
    "É o tempo que o planeta leva para dar uma volta completa em torno da estrela. É quanto dura um ano naquele planeta.",
    "A Terra leva cerca de 365 dias. Se a ficha mostra 3,2 d, cada volta dura pouco mais de três dias terrestres. Uma passagem pela frente da estrela dura bem menos.",
  ],
  radius: [
    "Raio do planeta",
    "É a distância do centro do planeta até sua borda. O símbolo R⊕ usa o raio da Terra como unidade.",
    "Um planeta com 2 R⊕ tem o dobro do raio da Terra. Diante da mesma estrela, pode esconder cerca de quatro vezes mais luz que um planeta com 1 R⊕. O raio sozinho não revela a massa.",
  ],
  distance: [
    "Distância até o sistema",
    "É a distância entre nós e a estrela do planeta. O catálogo usa pc, abreviação de parsec. Um parsec equivale a cerca de 3,26 anos-luz.",
    "Se aparece 10 pc, a luz que recebemos hoje viajou cerca de 33 anos para chegar aqui. A separação entre o planeta e sua estrela é outra medida.",
  ],
  discovery: [
    "Descoberta",
    "Reúne o ano, a técnica e, quando informado, o observatório ou a missão que descobriu o planeta.",
    "Por exemplo, “2010 · Trânsito · Kepler” indica que a descoberta foi divulgada em 2010 com base em pequenas quedas no brilho vistas pelo Kepler. O planeta já existia antes disso.",
  ],
  uncertainty: [
    "Incerteza da medida",
    "Toda medição tem uma margem de incerteza. O símbolo ± mostra quanto o valor pode variar para cima ou para baixo, segundo a fonte.",
    "Se o raio é 2 ± 0,1 R⊕, a faixa indicada vai de 1,9 a 2,1. Duas margens diferentes indicam que a incerteza é maior para um dos lados.",
  ],
  missing: [
    "Valor ausente ou limitado",
    "O traço indica que a fonte selecionada não informa esse valor. A quantidade pode existir mesmo sem uma medição publicada.",
    "O sinal < indica um limite superior e > indica um limite inferior. Por exemplo, < 3 R⊕ significa que o raio estimado fica abaixo de três raios terrestres.",
  ],
  solution: [
    "Solução padrão",
    "Uma equipe pode recalcular as propriedades de um planeta quando chegam novas observações. A NASA escolhe uma das análises como referência principal na tabela PS, de sistemas planetários.",
    "O nome e o ano ao lado identificam a fonte dessa análise. Uma ficha do catálogo e uma análise antiga do Kepler podem apresentar valores um pouco diferentes.",
  ],
  catalog: [
    "Catalogado",
    "Uma informação registrada em uma base científica. O catálogo organiza medições e indica de onde vieram.",
    "Se a ficha mostra um período e o detector encontra outro, os dois valores continuam visíveis. Uma análise nova no Asteria não altera o registro da NASA.",
  ],
  confirmed: [
    "Planeta confirmado",
    "Os pesquisadores reuniram evidências suficientes para aceitar que o sinal vem de um planeta. Aqui, essa classificação é a publicada no catálogo.",
    "Uma queda no brilho também pode vir de outra estrela. Para confirmar um planeta, os astrônomos precisam avaliar explicações alternativas. Uma pontuação alta da IA não basta.",
  ],
  eclipse: [
    "Indício de eclipse estelar",
    "Duas estrelas podem girar uma em torno da outra. Vistas daqui, uma pode passar na frente da outra e bloquear parte da luz. A queda de brilho pode parecer a passagem de um planeta.",
    "Uma pista é uma queda profunda seguida por outra mais rasa, em sequência. Isso pode acontecer porque as duas estrelas têm brilhos diferentes. O indício pede investigação e não confirma a existência do par.",
  ],
  nontransit: [
    "Sinal sem forma de trânsito",
    "O brilho mudou, mas o desenho dessa mudança não se parece com a passagem regular de um planeta diante da estrela.",
    "Uma queda muito rápida seguida de uma volta lenta ao normal pode vir do instrumento. A própria estrela também pode variar. Só a forma não identifica a causa.",
  ],
  false: [
    "Falso positivo",
    "Um sinal chamou atenção por parecer um planeta, mas a investigação indicou outra explicação.",
    "Uma estrela próxima pode perder brilho durante um eclipse e afetar a medição. “Outros falsos positivos” reúne os casos fora das duas categorias específicas mostradas acima.",
  ],
  alarm: [
    "Falso alarme",
    "O detector aceitou um sinal como possível planeta, embora a referência do teste o classifique como negativo.",
    "Se a tabela diz 2 de 20, o modelo se enganou em dois dos vinte casos negativos. Para saber quantos planetas ele deixou passar, olhe também a coluna de recuperados.",
  ],
  transit: [
    "Trânsito",
    "Acontece quando um planeta passa entre nós e sua estrela, escondendo uma pequena parte da luz dela.",
    "Imagine uma bolinha passando diante de uma lâmpada distante. O brilho diminui por algum tempo e volta ao normal. Se o planeta passa acima ou abaixo da estrela na nossa visão, não vemos essa queda.",
  ],
  duration: [
    "Duração do trânsito",
    "Quanto tempo passa entre o início e o fim de uma única passagem do planeta pela frente da estrela.",
    "Uma passagem pode durar 3 horas e se repetir a cada 5 dias. As 3 horas são a duração. Os 5 dias são o período orbital.",
  ],
  inclination: [
    "Inclinação da órbita",
    "Mostra de que ângulo vemos a órbita. Perto de 90°, vemos o caminho de lado, o que favorece a passagem do planeta diante da estrela.",
    "Ao diminuir o ângulo no simulador, a trajetória pode deixar de cruzar o disco da estrela. O planeta continua em órbita, mas deixa de produzir um trânsito visível.",
  ],
  curve: [
    "Curva de luz",
    "É um gráfico do brilho de uma estrela ao longo do tempo. Cada ponto vem de uma medição. Da esquerda para a direita, o tempo avança. Quanto mais baixo o ponto, menos luz chegou ao telescópio.",
    "Procure pequenos vales que se repetem com o mesmo intervalo. Eles podem indicar um planeta. Um espaço vazio significa que não há medição válida ali.",
  ],
  flux: [
    "Fluxo de luz",
    "É a quantidade de luz recebida pelo telescópio por área e por tempo. Aqui comparamos cada medida com o brilho habitual da estrela.",
    "A linha zero representa esse brilho de referência. Um ponto abaixo de zero significa que chegou menos luz do que de costume, e não que a estrela apagou.",
  ],
  ppm: [
    "Partes por milhão · ppm",
    "É uma forma de expressar mudanças muito pequenas no brilho. Imagine que o brilho habitual está dividido em um milhão de partes iguais.",
    "Uma queda de 1.000 ppm esconde mil dessas partes, ou 0,1% do brilho. No gráfico, essa queda aparece em −1.000 ppm.",
  ],
  corrected: [
    "Fluxo original e corrigido",
    "O fluxo original aqui já passou pelo processamento da missão e foi colocado numa escala relativa. Na versão corrigida, o Asteria ainda reduz variações lentas para destacar quedas curtas.",
    "Uma estrela pode clarear aos poucos por vários dias. Remover essa tendência ajuda a enxergar um trânsito de poucas horas. Em trechos curtos, a correção também pode enfraquecer o sinal.",
  ],
  aperture: [
    "Fluxo de abertura",
    "O telescópio mede a luz em pequenos quadrados da imagem, chamados pixels. A abertura é o conjunto desses quadrados escolhido para medir uma estrela.",
    "Somar a luz desses pixels permite acompanhar o brilho. Parte da luz também pode vir do fundo do céu ou de uma estrela vizinha.",
  ],
  exposure: [
    "Exposição",
    "É uma medição feita enquanto o detector acumula luz durante um intervalo. Uma exposição válida geralmente vira um ponto no gráfico.",
    "Se houver uma falha de apontamento, a medição pode ser descartada. Por isso o total de exposições utilizáveis pode ser menor que o total registrado.",
  ],
  cadence: [
    "Cadência",
    "É o intervalo típico entre duas medições consecutivas.",
    "Com uma medição a cada dois minutos, podemos ver cerca de 30 pontos em uma hora. Com uma a cada meia hora, vemos só dois. Uma passagem curta fica mais difícil de detalhar.",
  ],
  time: [
    "Tempo e dia zero",
    "Nesta curva, o primeiro ponto válido é o dia zero. Os números seguintes contam os dias terrestres que se passaram desde então.",
    "O dia 2,5 indica dois dias e doze horas depois da primeira medição. O controle de tempo move o marcador sem alterar as observações.",
  ],
  bjd: [
    "BKJD e BTJD",
    "São duas formas de contar os dias usadas pelos telescópios. Ambas levam em conta o tempo que a luz demora para chegar ao centro de massa do Sistema Solar.",
    "Kepler e TESS começam a contagem em datas diferentes. Para comparar as duas escalas em dias julianos, some 2.454.833 ao BKJD do Kepler ou 2.457.000 ao BTJD do TESS.",
  ],
  phase: [
    "Órbita completa e trânsito ampliado",
    "O programa coloca várias voltas do planeta umas sobre as outras. Assim, medições feitas na mesma parte da órbita aparecem juntas, mesmo que tenham ocorrido em dias diferentes.",
    "O centro da passagem estimada fica na hora zero. Valores negativos vêm antes do centro, positivos vêm depois. A faixa amarela marca a duração estimada da passagem.",
  ],
  epoch: [
    "Época do trânsito",
    "É o instante escolhido como referência para o centro de uma passagem. Junto com o período, ajuda a prever quando as próximas devem ocorrer.",
    "Se uma passagem está centrada no dia 2 e a volta dura 5 dias, os centros seguintes devem ocorrer perto dos dias 7, 12 e 17.",
  ],
  bls: [
    "Busca de trânsitos · BLS",
    "O algoritmo testa muitas combinações de intervalos e durações. Para cada uma, compara o brilho dentro e fora das possíveis passagens.",
    "Se o brilho cai por duas horas a cada três dias, uma repetição de três dias pode se destacar. Na busca cega, o programa recebe só as medições, sem saber o período esperado.",
  ],
  peak: [
    "Pico principal",
    "É a repetição que mais se destacou na busca. O pico mede a força da hipótese de repetição. Na curva de luz, o que procuramos são quedas de brilho.",
    "Um pico de 4 dias quer dizer que o programa encontrou um padrão que parece se repetir a cada 4 dias. Pode haver outras explicações além de um planeta.",
  ],
  event: [
    "Evento observado",
    "É uma possível passagem ou outra mudança de brilho que o programa consegue localizar nas medições.",
    "Uma única passagem pode cobrir vários pontos do gráfico. Se a passagem ocorreu durante uma lacuna nas medições, o detector pode não conseguir contá-la.",
  ],
  snr: [
    "Relação sinal/ruído · S/R",
    "Compara a intensidade da queda detectada com a incerteza que acompanha a medição. É como tentar ouvir uma voz em uma sala cheia.",
    "Quanto maior o número, mais o padrão se destaca do ruído estimado. Um eclipse de estrelas também pode produzir um número alto.",
  ],
  harmonic: [
    "Harmônico",
    "Às vezes o detector encontra um intervalo relacionado ao verdadeiro período, como metade ou o dobro dele.",
    "Se o planeta passa a cada 3 dias, mas o telescópio perde uma passagem a cada duas, o programa pode sugerir 6 dias. O padrão é parecido, mas a volta dura 3 dias.",
  ],
  coverage: [
    "Cobertura das observações",
    "Indica quais partes do tempo foram observadas com qualidade suficiente para a análise.",
    "Se uma estrela foi observada por 20 dias e o planeta leva 15 dias para dar uma volta, pode haver poucas passagens para confirmar a repetição.",
  ],
  odd: [
    "Diferença entre eventos pares e ímpares",
    "O detector separa as quedas em dois grupos, uma sim e outra não, e compara quanto brilho se perdeu em cada grupo.",
    "Se as quedas 1, 3 e 5 são mais profundas que as quedas 2, 4 e 6, uma possibilidade é que duas estrelas estejam se eclipsando alternadamente.",
  ],
  secondary: [
    "Possível eclipse secundário",
    "Além da queda principal, aparece outra em uma parte diferente da volta, aqui testada perto de meia órbita depois.",
    "Isso pode acontecer quando um corpo iluminado passa atrás de outro e deixa de contribuir com luz. É uma pista para investigar o sistema.",
  ],
  injection: [
    "Injeção simulada",
    "O Asteria calcula a queda de brilho de um planeta virtual e a acrescenta a uma cópia das observações reais. O arquivo original fica intacto.",
    "Como sabemos o período e o tamanho escolhidos, podemos testar se o detector encontra o sinal escondido no ruído real.",
  ],
  recovery: [
    "Sinal recuperado",
    "O sistema conseguiu encontrar o evento procurado com período e horário suficientemente próximos dos valores de referência.",
    "Se havia 20 planetas conhecidos e o sistema identificou 8 deles, recuperou 8 de 20. Não encontrar os demais não significa que eles não existam.",
  ],
  wrong: [
    "Pico errado",
    "O sistema aceitou uma repetição, mas ela não corresponde ao evento esperado naquela estrela.",
    "Se procuramos uma passagem a cada 5 dias e o sistema aceita outra a cada 8, registramos um pico errado. É diferente de não detectar nada.",
  ],
  stage: [
    "Busca completa e classificação",
    "A busca completa parte de todas as curvas e avalia o primeiro pico. A classificação considera apenas os eventos que conseguimos associar à referência entre os cinco melhores picos.",
    "Na segunda opção, os casos que a busca perdeu ficam fora da conta. Por isso o total muda e o desempenho pode parecer melhor.",
  ],
  precision: [
    "Precisão",
    "Entre os sinais que o sistema aceitou como planetas, quantos realmente correspondem a planetas no teste?",
    "Se o sistema aceitou dez sinais e oito estavam certos, a precisão foi de 80%. Isso não conta quantos planetas ele deixou passar.",
  ],
  model: [
    "Modelo de inteligência artificial",
    "É um programa que aprende padrões com exemplos já estudados. Depois tenta reconhecer padrões parecidos em dados novos.",
    "Aqui ele compara características das quedas de brilho. A resposta é uma ajuda para investigação, não uma confirmação científica.",
  ],
  split: [
    "Treino, validação e teste",
    "No treino o modelo aprende com exemplos. Na validação escolhemos ajustes e o limite para aceitar um sinal. O teste é uma prova final com estrelas que ficaram de fora das duas etapas.",
    "Separar por estrela evita que o programa veja quase a mesma curva no treino e no teste. A amostra de teste é o conjunto reservado para essa prova.",
  ],
  classes: [
    "Classe e pontuação",
    "Uma classe é uma categoria, como planeta ou indício de eclipse. O modelo atribui números a cada opção para indicar qual combina melhor com o sinal.",
    "Na tabela de quatro classes, usamos a de maior pontuação. Um resultado de 0,8 não quer dizer 80% de chance de existir um planeta.",
  ],
  threshold: [
    "Limiar",
    "É a nota mínima decidida na validação para o sistema aceitar um sinal.",
    "Ao subir o limite, costumamos reduzir falsos alarmes, mas também podemos perder planetas com sinais fracos.",
  ],
  trees: [
    "Árvores de decisão",
    "Cada árvore é uma sequência de perguntas sobre o sinal. Por exemplo, a queda dura muito tempo? As quedas alternam de profundidade?",
    "Uma floresta reúne as respostas de muitas árvores. O resultado combinado ajuda a reduzir a dependência de uma única sequência de perguntas.",
  ],
  cnn: [
    "Rede convolucional · CNN",
    "É um modelo que examina pequenos trechos da curva em busca de formas que se repetem. Ele aprende com exemplos em vez de receber um desenho fixo de trânsito.",
    "Aqui a rede vê a volta inteira e uma ampliação da passagem. “CNN real” usa somente eventos observados no treino.",
  ],
  hybrid: [
    "CNN híbrida",
    "É uma rede treinada com observações reais e exemplos que o laboratório acrescentou de propósito.",
    "Além de planetas virtuais, incluímos falhas simuladas para ensinar a diferença. O teste em estrelas novas mostra se esses exemplos realmente ajudaram.",
  ],
  control: [
    "Estrela de controle",
    "É uma estrela usada como referência para verificar quantos sinais aparecem mesmo sem um planeta indicado no catálogo consultado.",
    "Não ter um evento registrado no catálogo KOI não prova que a estrela esteja sozinha. Os sinais encontrados ainda precisam ser investigados.",
  ],
  noise: [
    "Ruído e impulsos",
    "Ruído é a variação que dificulta enxergar o sinal procurado. Um impulso é uma mudança brusca que dura pouco e pode confundir o detector.",
    "Imagine um único ponto muito abaixo dos vizinhos. O sistema compara o trecho ao redor dele com exemplos de trânsitos. A forma sozinha não revela o que causou a mudança.",
  ],
  window: [
    "Janela de luz",
    "É um pequeno trecho da curva, escolhido para examinar o que acontece antes, durante e depois de uma mudança de brilho.",
    "Aqui cada janela contém 21 medições próximas. Uma estrela observada por vários dias pode fornecer muitas janelas, por isso o número é maior que o de estrelas.",
  ],
  missions: [
    "Kepler e TESS",
    "São telescópios espaciais da NASA que mediram o brilho de estrelas para procurar planetas. O Kepler acompanhou um mesmo campo por muito tempo. O TESS observa diferentes regiões do céu, chamadas setores.",
    "O trimestre indica um bloco de observações do Kepler. O setor indica uma região e uma campanha do TESS. Os dois telescópios podem medir o brilho em ritmos diferentes.",
  ],
  ids: [
    "KIC, TIC e KOI",
    "KIC e TIC são identificadores de estrelas nos catálogos do Kepler e do TESS. KOI identifica um evento de interesse observado pelo Kepler.",
    "Uma estrela pode ter vários eventos. Os números ajudam a localizar a estrela correta e a conferir se duas análises estão falando do mesmo alvo.",
  ],
  dr25: [
    "KOI DR25",
    "É uma edição do catálogo de sinais de interesse do Kepler. Reúne informações sobre as quedas de brilho e a classificação publicada para cada evento.",
    "O 25 indica a versão dos dados. O Asteria usa esse registro para comparar a repetição encontrada com a que outros pesquisadores mediram.",
  ],
  fits: [
    "FITS e MAST",
    "FITS é um formato de arquivo usado na astronomia. MAST é o arquivo científico onde essas observações estão guardadas.",
    "O link permite baixar as medições originais, com horários, brilho e marcas de qualidade. O arquivo de análise do Asteria usa outro formato, chamado JSON.",
  ],
  velocity: [
    "Velocidade radial",
    "A gravidade do planeta também movimenta a estrela. Os astrônomos observam pequenas mudanças na luz que indicam quando a estrela se aproxima ou se afasta de nós.",
    "Uma oscilação que se repete pode revelar a presença de um planeta mesmo quando ele não passa diante da estrela.",
  ],
  imaging: [
    "Imagem direta",
    "Os astrônomos tentam separar a luz do planeta da luz muito mais intensa de sua estrela.",
    "É como tentar enxergar um ponto fraco ao lado de um farol. Instrumentos especiais ajudam a esconder o brilho da estrela.",
  ],
  lens: [
    "Microlente gravitacional",
    "A gravidade de uma estrela que passa na frente de outra pode ampliar a luz da estrela mais distante.",
    "Um planeta ao redor da estrela da frente pode causar uma pequena alteração extra nessa ampliação.",
  ],
  timing: [
    "Variações de tempo",
    "Alguns sinais funcionam como relógios, como pulsos de uma estrela, eclipses ou trânsitos repetidos. Um planeta pode fazer esses sinais chegarem um pouco antes ou depois do esperado.",
    "Comparar os horários previstos com os observados pode revelar um planeta mesmo sem vê-lo diretamente.",
  ],
  astrometry: [
    "Astrometria",
    "É a medição precisa da posição de uma estrela no céu. A gravidade de um planeta pode deslocar a estrela bem pouco de um lado para o outro.",
    "O desenho dessa oscilação ao longo do tempo pode revelar a órbita de um companheiro.",
  ],
  disk: [
    "Cinemática do disco",
    "Em volta de estrelas jovens pode existir um disco de gás. Os astrônomos medem como esse gás se movimenta.",
    "Uma mudança localizada na velocidade do gás pode indicar a ação gravitacional de um planeta em formação.",
  ],
  modulation: [
    "Modulação do brilho orbital",
    "O brilho total de um sistema pode mudar ao longo da órbita mesmo sem uma passagem pela frente da estrela.",
    "Em algumas posições vemos mais da parte iluminada do planeta, como nas fases da Lua. Esse padrão repetido ajuda a estudar a órbita.",
  ],
} as const;
export type Concept = keyof typeof concepts;
