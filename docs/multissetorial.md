# Etapa 8 · Protocolo 8.1

## Seleção anterior à análise

A amostra é fixa. No setor 95, os cinco TICs 150428135, 260708537, 279741379, 299799658 e 317060587 tiveram períodos sem relação simples com os cinco picos do setor 1 no protocolo da etapa 7. O setor 1 foi usado na seleção e fica fora do ajuste e do teste. A referência de catálogo só identifica a estrela na apresentação.

Usamos curvas SPOC de dois minutos, quando disponíveis, em dois conjuntos distintos. Para o ajuste, usamos os setores 67, 68, 94 e 95. Para o teste, reservamos 2, 13, 27 e 28. A divisão usa as épocas de observação e a disponibilidade de produtos. Não é uma busca exaustiva no arquivo nem um teste em estrelas inéditas. Cada setor passa separadamente pela validação FITS e pela mesma correção da pesquisa. Mantemos as lacunas e o tempo BTJD.

### Complemento por cobertura

Antes do ajuste e da avaliação, a consulta das listas mostrou que só o setor 13 incluía um produto elegível de TOI-1052 entre os quatro setores de teste. Para esse alvo, incluímos também os setores 101, 102 e 103 no conjunto reservado, conforme disponibilidade. A regra de decisão permanece igual.

## Ajuste

Usamos o centro e a duração do primeiro pico BLS do setor 95 sem alteração. Exploramos uma grade de períodos de −1% a +1% em torno do original. O passo desloca a previsão mais distante do ajuste em aproximadamente um décimo da duração ou menos. A queda por janela segue o protocolo local da etapa 7. O critério é a mediana das quedas medianas por setor, em ppm, com pesos iguais. Uma solução exige cobertura no setor 95 e em pelo menos mais um setor, com pelo menos três janelas utilizáveis no conjunto. Desempatamos pela proximidade ao período inicial. Uma segunda solução separada por pelo menos meia volta acumulada no intervalo de ajuste documenta a ambiguidade na contagem de voltas. Casas decimais indicam a grade e não a incerteza física.

## Verificação reservada

Aplicamos uma única vez a previsão ajustada aos setores reservados, sem otimizar os horários. Comparamos sua mediana entre setores com 199 deslocamentos uniformes entre duas durações e um período menos duas durações. Em cada deslocamento exigimos cobertura em pelo menos dois setores e três janelas úteis, como no teste. O corte exploratório para destacar um sinal exige ao menos 100 deslocamentos utilizáveis, mediana positiva, queda positiva em pelo menos dois terços das janelas e valor estritamente maior que ao menos 99% dos controles utilizáveis. Os deslocamentos não são independentes e a posição no conjunto de controles não é probabilidade, significância estatística ou confirmação de um planeta. Não usamos os resultados reservados para escolher outra solução.

Ruído correlacionado, variações da estrela, erros de época e voltas perdidas entre setores podem influenciar o resultado. Falta de repetição nesta previsão não descarta outras periodicidades. A análise não altera o detector, a fila nem o treino.



## Resultado da primeira análise

Os cinco alvos têm 31 curvas de luz. Além das cinco curvas do setor 95, foram incorporadas 26 curvas com 397.237 medições utilizáveis. Destas 31 curvas, 15 participaram do ajuste e 16 ficaram reservadas. Cada uma das 199 previsões deslocadas por alvo teve cobertura para a comparação.

| Estrela e painel | Período inicial (d) | Período ajustado (d) | Setores reservados | Janelas com queda / úteis | Mediana no teste (ppm) | Controles superados |
|---|---:|---:|---|---:|---:|---:|
| [TOI-700](http://127.0.0.1:8765/#multissetorial/150428135) | 9,112223 | 9,142909 | 13, 27, 28 | 2/7 | −92,42 | 30,2% |
| [GJ 238](http://127.0.0.1:8765/#multissetorial/260708537) | 9,919024 | 10,017030 | 2, 13, 27, 28 | 4/7 | 12,40 | 68,3% |
| [HD 21749](http://127.0.0.1:8765/#multissetorial/279741379) | 11,045505 | 11,004990 | 2, 28 | 2/4 | 4,76 | 54,3% |
| [TOI-1062](http://127.0.0.1:8765/#multissetorial/299799658) | 3,236229 | 3,258320 | 13, 27, 28 | 8/19 | −11,58 | 31,7% |
| [TOI-1052](http://127.0.0.1:8765/#multissetorial/317060587) | 11,289673 | 11,224652 | 13, 101, 102, 103 | 3/7 | −6,06 | 42,7% |

Nenhum intervalo atingiu os critérios definidos. GJ 238 teve o maior percentual de controles superados. Somente quatro de sete janelas apresentaram queda e cerca de um terço das previsões alternativas produziu queda igual ou maior. Os valores negativos indicam brilho mediano maior no centro das janelas. Este teste avalia apenas as cinco previsões geradas pelo Asteria. Não avalia a existência dos planetas catalogados nessas estrelas.

O [relatório em JSON](../web/public/research/multisector/report.json) documenta os tempos, as medições locais, os controles e os links MAST. O [manifesto dos produtos](../web/public/research/multisector/products.json) identifica as curvas adicionais.
