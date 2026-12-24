# Project Asteria

O site tem três páginas: [Aprender](https://yucavalcante.com/project-asteria/), [Explorar](https://yucavalcante.com/project-asteria/#explorar) e [Investigar](https://yucavalcante.com/project-asteria/#investigar). Também existe [em inglês](https://yucavalcante.com/project-asteria/en.html) (English version). Cada texto da interface fica em `t(português, inglês)`. Rótulos que vêm dos dados são traduzidos por `say()` em `web/src/i18n.ts`.

[Etapa 17 · Fora do padrão](https://yucavalcante.com/project-asteria/#anomalias) · [Código e método](https://yucavalcante.com/project-asteria/?codigo=17)

O detector explora trechos de uma hora nas curvas do TESS, incluindo o acompanhamento histórico. Compare o brilho observado, a entrada limitada e a reconstrução do autoencoder. A fila é exploratória. Não identifica a causa física de uma variação e não modifica as decisões do monitor.

[Etapa 16.1 · Rotina científica](https://yucavalcante.com/project-asteria/#rotina) · [Método e código](https://yucavalcante.com/project-asteria/?codigo=16.1)

Na segunda-feira, o fluxo semanal analisa as curvas do monitor TESS e as curvas auxiliares do acompanhamento histórico. Aplica as redes experimentais separadamente, consulta o Gaia para novos produtos e repete consultas pendentes. Na primeira execução mensal do fluxo, revisita as cinco posições Kepler e repete o treino em dados fixos revisados. O painel registra as métricas por mês. Nenhum modelo é promovido automaticamente.

[Etapa 16 · Redes neurais](https://yucavalcante.com/project-asteria/#redes) · [Código e protocolo](https://yucavalcante.com/project-asteria/?codigo=16) · [Treino no GitHub Actions](https://github.com/YUCAVALCANTE/project-asteria/actions/runs/50710681568)

As duas redes experimentais não substituem o monitor. A comparação usa dados reais do Kepler e um teste externo no TESS. O relatório separa a busca completa da classificação de sinais já associados.

[Etapa 15 · Cobertura TESS](https://yucavalcante.com/project-asteria/#cobertura) · [Código da coleta](https://yucavalcante.com/project-asteria/?codigo=15)

O monitor ampliado conta alvos distintos por TIC, curvas por par TIC e setor e medições que passaram pelos controles de qualidade. Os totais do painel não incluem o lote inicial nem os arquivos auxiliares de comparação.

**Versão 1.0.0** · [Guia de leitura](https://yucavalcante.com/project-asteria/#guia) · [Método e código](https://yucavalcante.com/project-asteria/?codigo=1) · [Triagem Kepler](https://yucavalcante.com/project-asteria/#ia) · [Gaia DR3](https://yucavalcante.com/project-asteria/#gaia) · [Conferir arquivos](https://yucavalcante.com/project-asteria/#versao)

O GitHub verifica fontes e procura setores novos do TESS diariamente. Às segundas, às 10h41 UTC, ou quando há setor novo, o fluxo coleta dados, executa a triagem, testa e publica as mudanças aprovadas. Os relatórios originais do Gaia DR3 e da avaliação da IA ficam fixos para comparação com as novas execuções. Consulte o [histórico](CHANGELOG.md) e o [guia de reprodução](RUNBOOK.md).

[Abrir o laboratório](https://yucavalcante.com/project-asteria/) · [Ranking de sinais](https://yucavalcante.com/project-asteria/#expansao) · [Open source](https://yucavalcante.com/#project-asteria)

A edição pública usa os mesmos dados observados e resultados calculados na preparação da página. A simulação interativa usa Python no navegador com Pyodide 0.29.3, Astropy, SciPy e NumPy. O navegador baixa essas bibliotecas do próprio site apenas ao iniciar a simulação. O monitor contínuo e o treino permanecem disponíveis em Python. O fluxo semanal valida e publica a atualização dos dados. O histórico do Git registra cada versão. A [revisão dos trimestres](https://yucavalcante.com/project-asteria/#revisao) preserva as cinco estrelas do primeiro ranking para permitir reprodução.

O Asteria permite investigar como o brilho das estrelas varia ao longo do tempo. A seção **Pesquisa** reúne 240 estrelas do Kepler e do TESS com 1.205.978 exposições reais. O laboratório interativo mantém separadamente seis estrelas do Kepler com 21.278 exposições. O primeiro gráfico usa o fluxo PDCSAP normalizado. As amostras reduzidas acompanham o código e funcionam sem rede.

## Abrir no Windows

Na instalação já preparada, execute **Abrir-Asteria.cmd**. Se o servidor estiver ativo, acesse [o laboratório local](http://127.0.0.1:8765/). Encerre o servidor com Ctrl+C.

Para instalar em uma cópia nova, use Python 3.13, Node 24 e PowerShell na raiz do projeto.

```powershell
python -m pip install uv==0.14.0
python -m uv sync --frozen --extra ml
npm.cmd ci --prefix web
npm.cmd run build --prefix web
.\.venv\Scripts\python.exe -m asteria serve --monitor --open
```

## Investigar uma estrela

1. Em **Explorar observações**, escolha uma das seis estrelas disponíveis. Em **Catálogo**, pesquise entre 6.488 planetas por nome, estrela, TIC ou KIC local e filtre pelo método de descoberta. A curva pertence à estrela. Em sistemas múltiplos, a órbita ilustrada representa o evento KOI .01. Compare fluxo original e corrigido. Use o controle de tempo para pausar e mover o cursor.
2. Clique em **Analisar sinal**. A busca sempre corrige o fluxo antes do BLS, independentemente da camada exibida. Compare o resultado com o catálogo e abra os cinco picos.
3. Em **Dados e procedência**, verifique o FITS e os eventos KOI. Exporte o JSON para reproduzir a busca.
4. Opcionalmente, **Simular um planeta** adiciona um trânsito virtual à curva real. Escolha a geometria, execute a busca e revele a resposta. A escolha de outra estrela sempre desativa a simulação.

## Pesquisa com dados reais

Acesse [Pesquisa](http://127.0.0.1:8765/#pesquisa) e selecione a missão e o grupo. Alterne entre série temporal, órbita completa e trânsito ampliado. A área amarela indica a duração estimada pelo BLS. Nas duas vistas em fase o eixo horizontal mostra horas desde o centro previsto. O botão **Baixar análise** exporta os dados, as incertezas, os cinco picos, as pontuações e a identificação da fonte.

Em **Como os modelos se saíram no teste?**, confira as métricas da floresta aleatória e da CNN. Ambas produziram muitos falsos alarmes. Os resultados são experimentais. Consulte o [relatório](MODEL_CARD.md) antes de interpretar qualquer pontuação.

## Piloto observado

| Estrela | KIC | Exposições válidas | Período KOI .01 em dias | Pico BLS em dias | Eventos |
|---|---|---:|---:|---:|---:|
| Kepler-5 | 8191672 | 3.734 | 3,548465 | 3,548268 | 24 |
| Kepler-6 | 10874614 | 3.456 | 3,234699 | 3,235242 | 26 |
| Kepler-7 | 5780885 | 3.637 | 4,885489 | 4,884081 | 17 |
| Kepler-8 | 6922244 | 3.390 | 3,522498 | 3,522656 | 25 |
| Kepler-10 | 11904151 | 3.396 | 0,837491 | 1,675145 | 50 |
| Kepler-12 | 11804465 | 3.665 | 4,437963 | 4,438116 | 19 |

Em cinco estrelas, o pico principal ficou próximo do período publicado. Os alertas par/ímpar e de eclipse exigem revisão. Kepler-10 b está abaixo do limite de 1 dia. Seu pico próximo de 2P é compatível com um harmônico. Kepler-10 c fica acima do limite de 30 dias. Uma busca mais ampla exige um novo protocolo. Seis estrelas previamente selecionadas não fornecem uma taxa de descoberta.

## Reproduzir no terminal

```powershell
$py = ".\.venv\Scripts\python.exe"
& $py -m asteria observe --target 10874614
& $py -m asteria observe --replay "$HOME\Downloads\asteria-10874614-observado.json"
& $py -m pytest -q
npm.cmd test --prefix web
```

O teste de interface usa o servidor ativo na porta 8765 e o Edge no Windows. O arquivo de replay precisa estar no caminho indicado. Resultados ficam em runs/. A consulta externa só é necessária para renovar as fontes.

### Ensaios sintéticos separados

```powershell
& $py -m asteria demo --seed 42
& $py -m asteria survey --seed 42 --repeat 3
python -m uv sync --frozen --extra ml
& $py -m asteria train --seed 42
```

Leia [fontes](DATA_SOURCES.md), [modelos](MODEL_CARD.md), [operação](RUNBOOK.md) e [decisões](docs/decisions.md).





## Validação da IA · etapa 3

Acesse [o painel de validação](http://127.0.0.1:8765/#validacao) pelo link em Pesquisa. As cinco abas separam a análise de eventos do catálogo, a busca em curvas inéditas do Kepler e do TESS, as injeções controladas e o diagnóstico de impulsos. Os resultados da versão 2 são experimentais. As pontuações individuais na área Pesquisa continuam identificadas como v1.

A comparação entre redes foi inconclusiva. A híbrida recuperou menos planetas nas curvas Kepler e um a mais nas do TESS. Os dados de teste, contagens e limitações estão no [relatório da etapa 3](docs/stage3.md).

## Universo interativo · etapa 4

Abra [Universo](http://127.0.0.1:8765/#universo). Arraste o mapa ou use as setas com o mapa em foco. Escolha uma estrela na lista por distância ou toque num ponto. A aba Órbitas permite animar o sistema e isolar o planeta escolhido. Quando há dados suficientes, a ficha do catálogo abre a órbita diretamente.

A primeira coleta reúne 950 sistemas e 1.423 planetas. Há 554 raios disponíveis para comparação com Terra, Marte e Vênus. O mapa representa uma amostra local com filtros de qualidade. As órbitas são calculadas e as posições iniciais são ilustrativas. Consulte [as decisões de modelagem](docs/decisions.md).

O Glossário no cabeçalho reúne 71 explicações com exemplos. Passe o mouse, use Tab ou toque nos termos sublinhados para ler no contexto. Escape fecha a explicação.

## Central de descobertas · etapa 5

Abra [Descobertas](http://127.0.0.1:8765/#descobertas) ou use o link Fila de sinais em Pesquisa. A central exibe um pico por estrela do lote observado. A primeira versão contém 216 estrelas do Kepler e 24 do TESS. Os filtros de missão, amostra, referência, prioridade e classificação podem ser combinados com a busca por nome, KIC ou TIC.

Selecione o sinal e abra Evidências e referência para ver os limites aplicados. Examinar curva leva à observação correspondente. Volte pelo link Fila de sinais em Pesquisa. Escolha uma decisão, escreva uma nota se quiser e pressione Salvar revisão. Arquivar não remove a observação. Para reabrir, filtre por Arquivado e altere a decisão.

O histórico fica neste navegador, neste endereço local. Exportar fila e histórico grava um JSON com todos os sinais, os parâmetros e as notas, inclusive os registros fora dos filtros. Guarde o arquivo antes de limpar os dados do navegador. Não há sincronização entre dispositivos. O glossário inclui os termos de revisão e monitoramento.


## Monitoramento · etapa 6

Abra [Monitoramento](http://127.0.0.1:8765/#monitoramento) para consultar as coletas TESS e baixar os relatórios em JSON. O painel mostra por padrão a última coleta com entradas e informa separadamente a verificação mais recente, mesmo se ela não adicionou curvas. Selecione Classe alterada e use Ver anterior ou Revisar sinal. Na Central, a aba Coletas TESS mantém as análises novas separadas das 240 estrelas do lote inicial.

O lançador Windows inicia o servidor com monitoramento. A verificação é diária enquanto o processo estiver aberto. Se estiver fechado, o monitor verifica na próxima abertura se já passaram 24 horas. A página busca o relatório local a cada dois minutos. Isso não implica que o TESS publique observações diariamente.

A primeira coleta adicionou 32 curvas nos setores 95, 107, 108 e 109. Destas, 23 permitem comparação com o setor 1 e nove são primeiras observações locais. Houve 14 períodos semelhantes, nove diferentes e 11 mudanças de classe, com sobreposição entre os critérios. Outras três curvas foram excluídas por qualidade. As classes experimentais usam os modelos v1 congelados. [Protocolo e limites](docs/decisions.md).

## Investigação científica · etapa 7

Abra os [dossiês de sinais](http://127.0.0.1:8765/#investigacao) ou selecione Abrir dossiê na Central de descobertas. O grupo inicial reúne os períodos diferentes do monitor. Os outros grupos dão acesso à fila inteira, aos alertas e às prioridades altas. A primeira análise cobre 272 curvas, uma por produto, de 249 estrelas. As 23 estrelas com dois setores do TESS permitem comparar observações distintas.

Cada dossiê mostra as janelas de medição, a queda típica com e sem a passagem mais profunda, o perfil de brilho, os alertas de eclipse e a referência do catálogo quando disponível. A comparação procura também múltiplos entre os cinco picos de outros setores e projeta os horários sobre as medições originais. Use Baixar dossiê para obter o JSON ou Imprimir para uma cópia de leitura.

Veja a [comparação dos nove períodos diferentes](docs/nove-sinais.md) e o [protocolo](docs/decisions.md). A investigação ajuda a escolher o que revisar e não altera pontuações, classificações ou notas da fila.

## Teste entre setores · etapa 8

Abra [Teste entre setores](http://127.0.0.1:8765/#multissetorial). O painel investiga os cinco sinais do setor 95 que ficaram sem relação direta ou harmônica nos cinco primeiros picos do setor 1. Escolha uma estrela para comparar o período original com o ajuste e abrir as medições de cada setor. Cada dossiê desses cinco sinais também inclui o resultado e um link para o teste.

Acrescentamos 26 curvas históricas a este estudo separado da fila. Os períodos ajustados não atingiram o critério de repetição nas observações reservadas. Consulte a [tabela comparativa e o protocolo](docs/multissetorial.md).

## Etapa 18 · Central de Investigações

Abra a [Central](https://yucavalcante.com/project-asteria/#casos) ou o [caso dos aumentos de brilho de AU Mic](https://yucavalcante.com/project-asteria/#casos/441420236-up). O painel agrupa os trechos observados por estrela e direção, permite inspecionar medições, baixar a investigação em JSON e consultar o FITS original. A etapa 18 do [caderno de código](https://yucavalcante.com/project-asteria/?codigo=18) explica as regras.

A rotina semanal reconstrói a Central depois da análise de anomalias e da consulta Gaia. Para reavaliar apenas os produtos locais, execute `python -m asteria.investigations` antes de compilar o site. A rotina preserva revisões anteriores em `web/public/research/watch/investigations.json`. Consulte o protocolo em [decisões](docs/decisions.md) antes de registrar uma revisão humana.

## Etapa 19 · Literatura científica

A [bibliografia das investigações](https://yucavalcante.com/project-asteria/#literatura) reúne referências da Crossref para cada estrela ativa. Escolha um caso, filtre pelo tema ou setor e abra o DOI para consultar a publicação. O JSON da investigação inclui as referências da mesma versão, quando disponíveis. A consulta compara metadados e não estabelece ineditismo.

A rotina do monitor atualiza a bibliografia depois da etapa 18. Para repetir somente as consultas pendentes, execute `python -m asteria.literature --pending-only`. O comando sem essa opção atualiza todas as consultas. O [caderno da etapa 19](https://yucavalcante.com/project-asteria/?codigo=19) contém o método e o código.

## Etapa 20 · Ampliação da amostra TESS

O [mapa de cobertura](https://yucavalcante.com/project-asteria/#ampliacao) compara a referência anterior à fase 20 com o monitor atual. Permite escolher uma estrela e examinar as curvas de diferentes setores. A contagem do monitor não inclui produtos complementares do arquivo histórico, nem a amostra fixa de validação.

O protocolo 20.1 amplia a amostra para até 24 identificadores por setor, preserva os alvos acompanhados e incorpora o setor 101. O monitor semanal aplica o novo limite aos setores seguintes. Para preencher apenas setores históricos ausentes ou abaixo do limite, execute `python -m asteria.monitor --backfill` com as dependências de aprendizado de máquina. Consulte o [método e código](https://yucavalcante.com/project-asteria/?codigo=20) e as [decisões de protocolo](docs/decisions.md).

## Etapa 21 · Candidatos conhecidos e alertas por nível

O monitor cruza cada estrela com as listas públicas TOI e CTOI depois da busca. O resultado fica em `web/public/research/watch/candidates.json`. Para repetir somente a consulta, execute `python -m asteria.known`.

O alerta privado tem três níveis: sinal forte, quedas para revisar e outras variações de brilho. O sinal forte traz os parâmetros, as checagens, o que conferir antes de enviar, os destinos e um texto pronto em inglês. Nenhum envio a terceiros é automático. Consulte os critérios em [decisões](docs/decisions.md) e o [código da etapa](https://yucavalcante.com/project-asteria/?codigo=21).

## Etapa 22 · Prova da busca e treino mensal

A [prova da busca](https://yucavalcante.com/project-asteria/#prova) mostra quantos planetas o Asteria consegue achar. Escondemos planetas simulados em curvas reais do TESS e repetimos a busca em candidatos já publicados, sem informar a resposta. O mesmo teste define as regras do alerta privado.

No dia 3 de cada mês, o GitHub inclui estrelas novas com classificação confirmada, treina o modelo e compara com o que está em uso em estrelas separadas. A troca só acontece se o novo for melhor. Para repetir as etapas, execute `python -m asteria.benchmark`, `python -m asteria.learning`, `python -m asteria.recovery` e `python -m asteria.evidence`, nesta ordem e com o extra ml. O método está em [decisões](docs/decisions.md) e no [código da etapa](https://yucavalcante.com/project-asteria/?codigo=22).

## Etapa 23 · Busca ampla

A [busca ampla](https://yucavalcante.com/project-asteria/#ampla) examina até 20.000 estrelas de cinco setores por dia, fora das listas TOI e CTOI. Ela usa as curvas de 2 minutos dos setores novos e as curvas TESS-SPOC, que incluem estrelas mais fracas. Também une setores vizinhos para alcançar períodos acima de 13 dias e procura quedas únicas.

O repositório guarda somente contagens. A estrela de um sinal inédito segue apenas no e-mail privado, com imagem, medidas, destinos e texto pronto. Para repetir a busca, instale também `.github/plots.txt`, defina `ASTERIA_PRIVATE` com uma pasta fora do repositório e execute `python -m asteria.wide plan PASTA`, `python -m asteria.wide part PASTA 0` e `python -m asteria.wide merge PASTA`. O método está em [decisões](docs/decisions.md) e no [código da etapa](https://yucavalcante.com/project-asteria/?codigo=23).

## Etapa 24 · Checagem nos pixels, tamanho e chance de engano

A [checagem nos pixels](https://yucavalcante.com/project-asteria/#pixels) compara a imagem do TESS fora e durante a queda para achar de onde a luz sumiu. Depois o Asteria ajusta um trânsito realista, estima o tamanho do objeto e calcula a chance de falso positivo com o [TRICERATOPS](https://github.com/stevengiacalone/triceratops), publicado por Giacalone e colaboradores em 2021. A queda também precisa ser maior que a onda causada por manchas da estrela. O sinal forte precisa passar por essas provas, e o e-mail traz os resultados e a imagem dos pixels.

O TRICERATOPS pede bibliotecas antigas e roda em um ambiente próprio de Python 3.12, com `.github/odds.txt`. Aponte `ASTERIA_ODDS` para o Python desse ambiente. Sem ele, a busca continua e a mensagem avisa que a chance não foi calculada. Para medir as checagens em candidatos já classificados, execute `python -m asteria.trials`. O método está em [decisões](docs/decisions.md) e no [código da etapa](https://yucavalcante.com/project-asteria/?codigo=24).

## Etapa 25 · Dossiê do candidato

Cada sinal enviado no e-mail privado leva um [dossiê em PDF](https://yucavalcante.com/project-asteria/#dossie), em inglês, com medidas, curvas, pixels, checagens e limites. O e-mail também traz um texto particular para a equipe do TESS e outro para o fórum público do Planet Hunters TESS. Nenhum envio a terceiros é automático.

O site mostra um exemplo com um planeta conhecido. Para refazê-lo, instale `.github/plots.txt`, defina `ASTERIA_ODDS` e execute `python -m asteria.dossier`. O método está em [decisões](docs/decisions.md) e no [código da etapa](https://yucavalcante.com/project-asteria/?codigo=25).

## Etapa 26 · Soma de setores

A [soma de setores](https://yucavalcante.com/project-asteria/#soma) junta todas as observações da mesma estrela desde 2018. Quedas pequenas demais para um setor aparecem quando dezenas de passagens se somam na órbita certa. A fila diária examina até 2.400 estrelas com pelo menos oito setores e órbitas de 2 a 100 dias.

Para repetir, instale `.github/plots.txt` e `.github/stack.txt`, defina `ASTERIA_PRIVATE` e execute `python -m asteria.stack part PASTA 0` e `python -m asteria.stack merge PASTA`. O comando `python -m asteria.gain` mede o ganho com planetas conhecidos e simulados. O método está em [decisões](docs/decisions.md) e no [código da etapa](https://yucavalcante.com/project-asteria/?codigo=26).

## Licença

O código está sob a [licença Apache 2.0](LICENSE). Os dados da NASA, do MAST, do Gaia e das demais fontes seguem os termos e créditos de cada arquivo, descritos em [Dados e créditos](DATA_SOURCES.md).
