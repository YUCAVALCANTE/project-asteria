# Detecção e validação

O laboratório interativo das seis estrelas executa somente o BoxLeastSquares do Astropy. Ele recebe quatro vetores numéricos. O catálogo e o cenário ficam fora da busca. Durações de 1, 2, 4 e 6 horas, faixa de 1 a 30 dias limitada à metade da cobertura, grade em frequência com refinamento local. Cinco picos separados por pelo menos 1% são candidatos à inspeção. Alertas par/ímpar e secundário usam três desvios padrão formais. Os erros fotométricos não capturam toda a variabilidade estelar.

Nas injeções, exigimos três eventos amostrados, sinal/ruído mínimo de 7, diferença relativa de período inferior a 1%, época a até meia duração e deriva acumulada inferior a uma duração. O limiar 7 é didático. A resposta distingue harmônico, sinal perdido, órbita sem trânsito e cobertura insuficiente. As injeções usam disco uniforme, órbita circular e nove subexposições. Não medem perdas da extração nos pixels.

## Experimentos isolados

[Varredura sintética](docs/survey.json) com semente 42, 90 dias, ruído de 120 ppm, inclinação de 90°, época aleatória e distribuição uniforme dentro das faixas. Cada célula contém apenas três tentativas. Os intervalos binomiais exatos de 95% constam no JSON.

| Raio terrestre | 1–3 dias | 3–10 dias | 10–30 dias |
|---|---:|---:|---:|
| 0,5–1 | 1/3 | 0/3 | 0/3 |
| 1–2 | 3/3 | 3/3 | 2/3 |
| 2–4 | 3/3 | 3/3 | 3/3 |
| 4–8 | 3/3 | 3/3 | 3/3 |

[Treino experimental](docs/validation.json) inteiramente fictício, com 42 estrelas de treino, nove de validação e nove reservadas. O gerador inclui controles sem trânsito, mínimos alternados aproximados e injeções recuperadas. A CNN usa duas vistas mascaradas de 2.001 e 201 intervalos. A floresta usa atributos do BLS. O treino terminou com o melhor estado da CNN na época 47. Na validação de 27 exemplos, a precisão média (AP) foi 0,462 para S/R do BLS, 1,000 para a floresta e 0,980 para a CNN. A amostra minúscula e os controles simplificados favorecem separações fáceis. Os limiares deste ensaio não foram promovidos.

O ensaio fictício é independente do modelo observado. O teste sintético continua reservado.


## kepler-v1 • observações reais

O [manifesto](web/public/research/split.json) fixa as estrelas de cada divisão. Os [picos BLS](web/public/research/detections.json) são calculados sem consultar rótulos, períodos ou épocas de referência. A associação posterior exige pelo menos três eventos, erro relativo de período abaixo de 1%, deriva inferior à duração KOI e época a até meia duração da referência. A regra de associação para dados reais não inclui corte de S/R.

| Grupo | Curvas válidas | Correspondência entre cinco picos | Correspondência no primeiro pico |
|---|---:|---:|---:|
| Confirmados DR25 | 102 | 67 | 65 |
| Falsos positivos DR25 | 84 | 66 | 59 |
| Controles sem KOI DR25 | 30 | Não aplicável | Não aplicável |

Apenas o primeiro pico associado de cada estrela rotulada entra no conjunto supervisionado. São 90 exemplos de treino, 19 de validação e 24 de teste. Os 53 eventos sem correspondência ficam fora da classificação. A CNN usa as duas vistas mascaradas, AdamW a 0,001, lotes de até 32 e parada após sete épocas sem melhora. O melhor estado foi o da época 9. A floresta usa 200 árvores, pesos balanceados e seis atributos do BLS, incluindo profundidade, duração, potência, diferença par/ímpar, sinal/ruído e profundidade em meia fase. Não há identificação do alvo nos tensores.

Escolhemos o limiar de cada modelo pelo maior F1 na validação. Os pesos, limiares e seus hashes foram salvos antes da avaliação do teste. O teste continha 15 planetas e 14 falsos positivos com curva disponível. O BLS localizou 13 e 11, respectivamente. A comparação abaixo é condicional a esses 24 eventos associados. O [relatório completo](web/public/research/scores.json) contém as curvas de precisão e revocação.

| Método | Limiar | VP | FP | VN | FN | Precisão | Revocação | AP | Brier |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| S/R do BLS | 13,4683 | 9 | 8 | 3 | 4 | 52,9% | 69,2% | 0,512 | — |
| Floresta | 0,2321 | 13 | 9 | 2 | 0 | 59,1% | 100% | 0,699 | 0,241 |
| CNN | 0,4725 | 13 | 11 | 0 | 0 | 54,2% | 100% | 0,593 | 0,249 |

A CNN aceitou todos os exemplos nesse limiar. A floresta rejeitou só dois dos 11 falsos positivos. Nenhum modelo está aprovado para decisão automática. A amostra pequena e selecionada não permite estimar uma taxa de descoberta para o céu inteiro. Para uma próxima comparação, reserve um novo conjunto independente e altere o limiar somente com dados de validação.

### Alertas, controles e transferência

No lote completo, o pico principal teve alerta de paridade ou secundário em 52 das 71 estrelas com alerta de eclipse DR25 e em 43 dos 102 sistemas confirmados. São indícios para revisão. Entre os 30 controles sem registro KOI, oito passaram pelo corte didático de três eventos e S/R ≥ 7. Eles não são negativos certificados, portanto isso mede frequência de alertas, sem atribuir os sinais a ruído.

As pontuações individuais em Pesquisa sempre usam o pico principal, mesmo se o evento de referência corresponder a outro pico. A interface identifica a divisão de origem. Escores de treino não medem generalização. O teste de classificação usa o pico associado, que nem sempre é o primeiro.

A aplicação aos 24 alvos TESS é exploratória. Em 16 deles, o período do maior pico ficou a menos de 1% da referência PS selecionada. Essa comparação não verificou época, contaminação ou coincidência astrométrica com o treino. Não é uma validação M5. A cadência, a janela e os produtos são diferentes dos usados no treino. Nenhum alvo TESS participa do ajuste.


## Etapa 3

Consulte [a avaliação v2](docs/stage3.md) para os resultados por classe, missão e tipo de teste. A classificação de eventos medidos pelo pipeline Kepler, a busca nas curvas e a análise de janelas com impulsos são problemas diferentes. Os números dessas tarefas não medem a mesma coisa.


## Modelo TESS da etapa 22

O alerta privado usa uma floresta aleatória treinada com sinais do TESS classificados pelo grupo de acompanhamento da missão. Os números do último treino e do teste estão em [learning.json](web/public/research/watch/learning.json). O modelo responde se um sinal parecido com um trânsito se assemelha mais aos planetas confirmados ou aos falsos já descartados. A nota não é a probabilidade de existir um planeta. O protocolo está em [decisões](docs/decisions.md), seção 22.
