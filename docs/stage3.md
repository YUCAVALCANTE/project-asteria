# Etapa 3 · Validação da IA

O painel [Validação da IA](http://127.0.0.1:8765/#validacao) lê [este arquivo de resultados](../web/public/stage3.json). Os modelos continuam experimentais. O ensaio híbrido não demonstrou melhora consistente nas duas missões.

## Eventos previamente detectados pelo Kepler

Cruzamos os 34.032 registros TCE e 8.054 KOI DR25 por KIC, número do evento e entrega, exigindo período compatível a menos de 1% e época a até meia duração KOI. Excluímos os alvos do laboratório, da v1 e do novo lote de curvas. Os 5.901 eventos restantes pertencem a 5.053 estrelas. A divisão agrupou 3.537 estrelas no treino, 758 na validação e 758 no teste.

O classificador ExtraTrees usa 18 medidas prévias do pipeline, incluindo profundidade, duração, significância, estatística par/ímpar e deslocamento do brilho. Os campos estão em [vetting-lock.json](../experiments/v2/vetting-lock.json). A mediana para campos faltantes foi aprendida no treino. Identificadores, período conhecido, época, classes, flags de decisão e predições externas não entram no modelo. A validação é retrospectiva e pode refletir os critérios usados pela própria missão.

A classe de maior pontuação coincidiu com a referência em 755 de 896 eventos do teste. Por classe de origem, foram 365/378 planetas, 182/242 indícios de eclipse estelar, 102/150 sinais sem forma de trânsito e 106/126 outros falsos positivos. A categoria de eclipse usa a flag SS e tem prioridade sobre NT para falsos positivos com ambas. A matriz completa e o ensaio binário com limiar próprio ficam em [vetting.json](../experiments/v2/vetting.json). Esses resultados não são uma taxa de descoberta nas curvas.

## Busca nas curvas e treino híbrido

As [divisões](../experiments/v2/split.json) foram congeladas antes do processamento. Dos 200 novos KIC selecionados no trimestre 2, 36 não tinham produto no endereço consultado e um tinha apenas 672 exposições válidas. Restaram 91 estrelas adicionais de treino, 24 de validação e 48 de teste. Os 50 novos TIC do setor 1 têm uma única linha elegível na seleção TOI. São 25 planetas CP/KP e 25 FP/FA. Os alvos do TESS estão no hemisfério sul e o campo Kepler usado está no norte. Os eventos do TESS foram comparados após converter BJD para BTJD. Agrupamos de 10 a 15 exposições consecutivas de dois minutos sem atravessar lacunas. O erro combinado assume amostras independentes.

A busca recebeu apenas tempo, fluxo, incerteza e máscara. Conservamos a regra de associação v1 e os cinco maiores picos. Reaproveitamos somente as divisões de treino e validação das estrelas rotuladas da v1. Dos eventos reais associados, 168 entraram no treino e 30 na validação. A rede usa duas vistas mascaradas, global e local, e sete atributos da curva. A vista global usa 200 grupos de dez bins dos primeiros 2.000 bins da representação v1.

As redes M2 e M3 receberam o mesmo orçamento de 180 atualizações e a mesma semente. O melhor estado na validação ocorreu nas atualizações 72 e 144. A M3 incluiu mais 35 trânsitos recuperados e 29 falhas simuladas associadas. As cópias de cada controle permanecem em sua divisão original. Cada controle recebeu duas injeções circulares e duas quedas abruptas com recuperação exponencial em cópias distintas. As injeções adotam estrela solar, período de 2 a 12 dias, inclinação de 90° e raio de 2 a 8 raios terrestres.

Os limiares foram definidos com no máximo 10% de aceitação dos negativos de validação. Com apenas 15 negativos na validação real, isso admite no máximo um falso alarme. O teste não ajustou os limiares.

| Teste do primeiro pico | Modelo | Sinais positivos recuperados | Negativos aceitos | Positivos com pico errado aceito |
|---|---|---:|---:|---:|
| Kepler | Árvores | 3/28 | 2/20 | 1 |
| Kepler | CNN real | 4/28 | 2/20 | 3 |
| Kepler | CNN híbrida | 2/28 | 0/20 | 3 |
| TESS | Árvores | 1/25 | 2/25 | 1 |
| TESS | CNN real | 2/25 | 2/25 | 1 |
| TESS | CNN híbrida | 3/25 | 3/25 | 1 |
| Injeções | CNN real | 0/10 | 0/10 | 0 |
| Injeções | CNN híbrida | 4/10 | 0/10 | 0 |

O BLS associou 34 dos 48 eventos do Kepler e 28 dos 50 do TESS entre cinco picos. O painel permite separar a classificação desses eventos da busca completa. Os 20 ensaios sintéticos usam cinco controles, logo não são 20 estrelas independentes. A melhora nas injeções não estabelece ganho nos dados reais.

## Ruído impulsivo

Usamos SAP_FLUX de abertura e janelas de 21 exposições. As épocas catalogadas e a flag de qualidade 2048 servem para selecionar e rotular os exemplos. O detector recebe só o formato do fluxo normalizado, recentrado no mínimo local. As 772 janelas de treino, 155 de validação e 474 de teste estão separadas por estrela. Nas 44 estrelas de teste, o modelo reconheceu 347/364 janelas de trânsito e rejeitou 92/110 impulsos. Os trechos pré-selecionados não representam a frequência natural dos sinais. O resultado não cobre toda a variedade de ruídos e não identifica a causa física de uma anomalia.

## Limites de uso

A avaliação v2 foi aberta após o congelamento de cada modelo. Outra rodada de seleção exige estrelas inéditas. Os resultados v1 da seção Pesquisa permanecem identificados. Não há promoção automática, divulgação de novos planetas nem fila de candidatos nesta etapa.
