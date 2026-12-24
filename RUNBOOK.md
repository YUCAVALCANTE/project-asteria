# Operação local

Use a raiz do repositório e o ambiente descrito no README. Os dados reduzidos acompanham o pacote. A execução local dispensa consultas e credenciais. Se a porta 8765 estiver ocupada pelo Asteria, use a aba existente ou inicie com outra porta via --port 8766.

## Conferir a coleta

```powershell
$py = ".\.venv\Scripts\python.exe"
& $py -m asteria pilot --target 11904151
& $py -m asteria.maintenance audit
& $py -m asteria pilot --target 10874614
& $py -m asteria pilot --target 5780885
& $py -m asteria pilot --target 8191672
& $py -m asteria pilot --target 6922244
& $py -m asteria pilot --target 11804465
```

Cada comando pilot limita-se a um FITS. O cache fica em cache/ para Kepler-10 e em cache/KIC/ para as outras estrelas. Sem --refresh, hashes idênticos evitam nova coleta. O conector repete falhas transitórias até três vezes. Se a verificação falhar, examine quarantine.fits. A gravação do manifesto ocorre por último. Preserve o último manifesto válido e seus produtos antes de atualizar.

Os dados da interface são congelados em src/asteria/samples/. Após revisar as seis coletas, gere as reduções em uma cópia de trabalho com `python -c "from asteria.data import freeze; freeze()"` dentro da venv. Confira os JSON, revise as diferenças e execute todos os testes. Para restaurar uma edição, recupere os pares JSON e NPZ validados da mesma versão. A simples atualização do cache não troca os dados da página.

## Automações

Os seis arquivos locais em .github/workflows usam permissões de leitura. A CI testa build, Python e Chromium. refresh consulta diariamente a tabela PS e os registros PS e DR25 das seis estrelas, verifica a presença dos produtos Q2 e compara com as versões locais. process gera um pacote candidato apenas quando há mudanças ou acionamento manual. audit compara os seis FITS com as reduções aos sábados. train é manual e produz pesos candidatos e relatório do Kepler real. publish prepara um pacote manual para revisão local. Nenhum workflow foi enviado ao GitHub ou disparado nesta instalação. Não há implantação, credenciais ou armazenamento remoto configurados.

O servidor Python é local e de usuário único. Não o exponha à internet. O identificador da resposta de uma simulação dura até reiniciar o servidor ou atingir o limite de 256 respostas. Exporte o JSON antes de encerrar.


## Atualização do catálogo

Na raiz e com o ambiente ativado, execute `python -m asteria.maintenance check` para consultar mudanças sem gravar arquivos. O comando `python -m asteria.maintenance audit` verifica as cópias locais. A opção `remote` baixa os seis FITS temporariamente e compara cada vetor de tempo, fluxo e erro com a amostra local.

Para atualizar só o catálogo, use `python -m asteria.catalog` e depois `npm.cmd run build --prefix web`. A consulta preserva a cópia anterior em caso de truncamento ou erro. Para reprocessar o conjunto em uma cópia isolada, use `python -m asteria.maintenance process`. Ele escreve no diretório de trabalho e reexecuta a análise das seis estrelas. Revise o pacote candidato antes de incorporar os arquivos de web/public e src/asteria/samples e refazer o build. O fluxo não faz push nem publica a página.



## Reproduzir a pesquisa

As 240 curvas e as pontuações já acompanham o repositório. O navegador lê a versão empacotada por Vite e a API local confere o hash antes de entregar uma série. Para repetir o treino em uma cópia isolada, use os comandos abaixo. O teste desta versão já foi avaliado e não deve orientar a seleção de novos modelos.

```powershell
python -m uv sync --frozen --extra ml
$py = ".\.venv\Scripts\python.exe"
& $py -m asteria.research
& $py -m asteria.observed_ml
& $py -m pytest -q
npm.cmd run build --prefix web
```

O comando research refaz o BLS com os NPZ locais. observed_ml grava os modelos em runs/kepler-v1, o registro de congelamento em frozen.json e as pontuações em web/public/research/scores.json. O site exibe as pontuações pré-calculadas. Os modelos não são carregados pelo servidor. O workflow manual train usa os picos versionados e treina um candidato em CPU.

A coleta é separada do ciclo diário das seis estrelas. Para reconstruir a partir dos arquivos originais, asteria.batch usa a lista Kepler e asteria.tess usa a lista SPOC. Esses módulos podem acessar a rede. Revise a divisão, os erros, as correspondências em web/src/curve-index.json e as contagens das métricas antes de promover uma nova edição.


## Reprodução offline da etapa 3

Em uma cópia de trabalho isolada, na raiz, use o ambiente com o extra ml. Execute nessa ordem os comandos abaixo. As entradas reduzidas, as divisões e os resultados originais ficam em experiments/v2. A execução grava novos pesos em cache/v2 e substitui relatórios na cópia de trabalho.

```powershell
python -m uv sync --frozen --extra ml
$py = ".\.venv\Scripts\python.exe"
& $py -m asteria.vetting
& $py -m asteria.impulses
& $py -m asteria.hybrid
& $py -m pytest -q
npm.cmd run build --prefix web
```

O workflow manual train gera candidatos v1 e v2 sem promoção. A coleta de FITS é separada. Os módulos stage3_data e stage3_features podem reconstruir as curvas e as vistas em uma cópia isolada usando o manifesto de alvos. O primeiro faz acesso externo. Reproduzir um teste já aberto não produz outra avaliação independente.

## Reconstruir o atlas

Na raiz, execute `.venv/Scripts/python.exe -m asteria.universe` com acesso à NASA e à ESA. A coleta substitui web/public/universe.json após validação das respostas e grava a data UTC. Confira as contagens, rode os testes e reconstrua a interface. A consulta diária do catálogo dispara o processamento quando há mudança detectada na fonte monitorada. A execução manual de process.yml também gera o atlas. O artefato candidato exige revisão local e não atualiza uma publicação automaticamente.

## Monitoramento local

Instale com uv sync --frozen --extra ml. O lançador usa o argumento --monitor. A cada hora o servidor verifica se a coleta completou 24 horas desde o término da última execução. A primeira verificação ocorre ao iniciar. O computador precisa estar ligado e conectado no momento da consulta. Para uma execução isolada com o servidor encerrado, rode .venv/Scripts/python.exe -m asteria.monitor na raiz. Não rode duas coletas simultâneas.

O diretório web/public/research/watch deve ser preservado junto com experiments/monitor-v1.npz. O arquivo index.json guarda produtos, diagnósticos, exclusões e relatórios. As séries em curves ficam vinculadas por SHA-256. Uma falha de rede não remove o histórico. Confira pending e failures no índice. O cache de arquivos originais está em cache/watch. O fluxo monitor.yml prepara um artefato semanal ou manual a partir do estado versionado no GitHub. Ele não envia as notas do navegador, não faz commit e não substitui o histórico do computador. Repetições remotas podem encontrar os mesmos dados até a integração do artefato revisado.

## Dossiês

Para reconstruir a análise local, execute .venv/Scripts/python.exe -m asteria.dossiers na raiz e depois npm.cmd --prefix web run build. O arquivo web/public/research/watch/dossiers.json acompanha o índice do monitor. Na rotina diária, a geração e a cópia para o site são automáticas. Alterações no método exigem incremento da versão em src/asteria/dossiers.py e repetição dos testes. O relatório docs/nove-sinais.md descreve exclusivamente a coleta inicial.

## Reproduzir a etapa 8

Na raiz, execute .venv/Scripts/python.exe -m asteria.multisector para processar a cópia local verificada das curvas. Para reconstruir também a amostra histórica com as listas do MAST e o cache local, use o argumento --collect. O script depende das observações originais de referência do setor 95 no índice do monitor. Execute npm.cmd --prefix web run build após alterações. Para os testes específicos use .venv/Scripts/python.exe -m pytest -q tests/test_multisector.py. A análise permanece fixa para evitar que cada coleta reabra a avaliação.

## Expansão da busca

Abra [o ranking local](http://127.0.0.1:8765/#expansao). Execute `python -m asteria.expansion` na raiz com o ambiente ativo para renovar os cruzamentos com Kepler Names e KOI cumulativa e verificar o acompanhamento. As duas tabelas DR25 são reutilizadas do cache após a primeira coleta. Rode `npm.cmd --prefix web run build` para distribuir o novo ranking no servidor local. Consulte o [protocolo 9.1](docs/decisions.md).

O monitor TESS atualiza automaticamente research/watch/follow.json ao incorporar curvas ou repetir consultas pendentes. O ranking Kepler em research/expansion.json é uma fotografia datada e independente do monitor. O arquivo JSON guarda os hashes das tabelas usadas.


## Publicação semanal

Às segundas, às 10h41 UTC, `monitor.yml` busca o catálogo PS, a vizinhança Gaia, novos produtos TESS e os cruzamentos Kepler. Nos outros dias, no mesmo horário, a tarefa check executa `python -m asteria.monitor --check` e só inicia a coleta completa se houver setor novo ou pendente. O fluxo também aceita disparo manual em main. A coleta não tem permissão de escrita. Após as verificações dos dados, os testes Python, a compilação e os testes de interface, outra tarefa grava somente os arquivos de dados autorizados. O Git rejeita avanços concorrentes em main. O fluxo chama `pages.yml` com a revisão gravada, pois envios feitos pelo bot não ativam automaticamente os demais fluxos. Falhas antes da publicação mantêm o site anterior. Consulte o histórico de execuções e repita a coleta após resolver o problema.

A verificação diária de alterações no catálogo e no piloto continua em `refresh.yml`. As amostras fixas de pesquisa, o estudo 10.1 e os pesos dos modelos não são substituídos pela rotina semanal.

## Revisão do Kepler

Execute `python -m asteria.investigation` para repetir a etapa 10 com os cinco alvos registrados em `web/public/research/investigation.json`. A primeira execução em um ambiente novo consulta o MAST e o arquivo da NASA. A reprodução verifica os hashes originais, o período, a época e a duração antes de gravar o relatório. Recompile o site com `npm.cmd --prefix web run build`. Abra [a revisão](https://yucavalcante.com/project-asteria/#revisao/7199010).

Se o diretório do MAST falhar, o monitor consulta a lista de produtos em lote do mesmo arquivo. A rotina semanal usa `--keep-offline` exclusivamente quando a falha é de conexão com o índice e já existem curvas anteriores. Nesse caso há um aviso no Actions e um registro de falha no monitor, sem remoção das curvas anteriores. Regressões no índice, arquivos inválidos e erros de análise continuam bloqueando a publicação.

## Falsos positivos e código

Acesse [Método e código](https://yucavalcante.com/project-asteria/?codigo=11). Para atualizar localmente, rode primeiro `python -m asteria.expansion`, depois `python -m asteria.screen` com o extra ml instalado e por último `npm.cmd --prefix web run build`. O fluxo semanal inclui essas etapas. Os módulos, a interface e as rotinas do GitHub aparecem no caderno ao recompilar a página.

## Reproduzir a versão 1.0 e recuperar uma publicação

Use uma cópia separada do código da tag v1.0.0 ou da revisão indicada no painel de conferência. Prepare o ambiente do README, incluindo o extra ml. Para conferir os dados arquivados, execute os testes antes de qualquer nova coleta.

```powershell
uv sync --frozen --python 3.13 --extra ml
npm ci --prefix web
npm run build --prefix web
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m asteria serve
```

Em outro terminal, com o Microsoft Edge instalado no Windows, rode `npm test --prefix web`. No GitHub a mesma suíte roda em Chromium. A CI compara duas execuções do exemplo controlado e verifica os escores de teste do modelo de referência.

Para refazer a triagem use `python -m asteria.screen` no ambiente ativado. Para repetir a consulta independente use `python -m asteria.gaia_check` com acesso à rede em cópia de trabalho separada. Confira as consultas, respostas e hashes em web/public/research/gaia-check.json. Novas consultas podem devolver respostas e horários diferentes. A identificação histórica do gerador de curvas permanece asteria-0.1.0.

O painel #versao compara os bytes servidos com integrity.json da própria compilação. Verifique a revisão do Git ao comparar publicações. A lista não cobre todos os FITS ou o pacote de simulação. Um monitor local em execução pode alterar os dados após a compilação.

Se a validação falhar, a implantação fica bloqueada. Consulte a etapa que falhou em Actions e repita a execução em caso de falha transitória. Se uma publicação apresentar regressão, reverta a alteração em um novo commit revisado, preservando o histórico. Aguarde a validação e confira a revisão e os arquivos listados em #versao. Evite substituir arquivos avulsos no site.

## Ampliar a cobertura do monitor

Em uma cópia separada com os dados da versão 1.0.0 e o código da etapa 15, execute `python -m asteria.monitor --backfill` com o extra ml instalado e rede disponível. Esse modo consulta as listas dos setores já concluídos que ainda não têm cobertura 15.1. Usa os índices locais cache/sectorN.txt quando presentes. Em caso de falha parcial, repita o comando. Repetir o processamento preserva os pares já indexados. A execução gera outro relatório com horário próprio.

Confira em web/public/research/watch/index.json os campos coverage, reports, records e excluded. O hash em coverage corresponde aos bytes da lista de produtos, enquanto raw_sha256 identifica o FITS e sha256 identifica a curva reduzida. Um arquivo da missão atualizado pode mudar o resultado de uma nova coleta. Rode os testes e recompile a interface para atualizar a lista de integridade. A rotina semanal usa o novo limite nos setores seguintes sem repetir a ampliação histórica.

## Reproduzir o experimento 16.1

No ambiente com o extra ml, execute `python -m asteria.deep` na raiz. A ação “Treinar redes da etapa 16” também pode ser iniciada manualmente. A saída em runs/deep16 contém seis arquivos NPZ, lock.json e deep.json. A ação disponibiliza um artefato e não altera a publicação. A verificação semanal mantém o experimento fixo, sem treinar com detecções não revisadas.

O modelo publicado para inspeção é o conjunto de pesos de experiments/deep16. O relatório está em web/public/research/deep.json e integra a conferência dos arquivos do site. Execute `python -m pytest tests/test_deep.py -q` com o extra ml para conferir hashes, separação das estrelas, métricas e pontuações dos testes. Diferenças numéricas pequenas entre processadores são possíveis. O teste de reprodução usa tolerância absoluta de 0,000001 para as pontuações.

## Operar a etapa 16.1

A ação Atualizar observações e publicar dados validados chama `python -m asteria.monitor --keep-offline --monthly` com o extra ml. A coleta manual do monitor e o monitor diário local rodam as análises em paralelo à classificação de referência, sem treino mensal por padrão. O treino ocorre na primeira execução com --monthly de cada mês UTC. Uma falha antes do registro no Git permite nova tentativa. O disparo manual da ação no mesmo mês não gera uma segunda linha mensal.

Para reprocessar somente as curvas arquivadas, use `python -m asteria.pipeline` e depois recompile a interface. Consulte web/public/research/watch/pipeline.json e orbits.json. Se a ESA estiver indisponível, os identificadores pendentes são consultados na próxima rodada. Confira os arquivos de origem e os hashes antes de investigar uma divergência. Para recuperar uma versão anterior, use a revisão indicada no histórico Git. A troca dos pesos publicados exige revisão explícita, novo protocolo e avaliação separada.

## Reproduzir a etapa 17

No ambiente com o extra ml, execute `python -m asteria.anomaly` para ler as curvas locais da última rodada. O campo at referencia a rodada do pipeline, inclusive na reprodução local. Execute `python -m pytest tests/test_anomaly.py -q` e depois `npm run build --prefix web`. O relatório web/public/research/watch/anomaly.json inclui o protocolo, as partições, a escala de cada grupo, índices, tempos, valores observados e reconstruções. Os pesos temporários são refeitos no processamento de cada lote. Pequenas diferenças numéricas entre processadores são possíveis.

A rotina semanal e o monitor local executam essa etapa dentro de asteria.pipeline. A classificação de trânsitos e o histórico de treinos mensais permanecem independentes. O relatório integra a conferência dos 13 arquivos em #versao. A lista skipped identifica as curvas sem janelas contíguas válidas. Falhas de hash impedem publicar a análise.

## Operar a etapa 22

A ação “Medir a busca e treinar com exemplos confirmados” roda no dia 3 de cada mês e pode ser iniciada manualmente. Ela depende do NASA Exoplanet Archive e do MAST. Se mais da metade das coletas falhar, a execução para sem alterar os dados. O treino registra uma linha por mês UTC. Para repetir no mesmo mês, execute `python -m asteria.learning --force` em uma cópia local e revise o resultado antes de publicar.

O modelo em uso está em experiments/tess-model.json, em texto simples. Para voltar a uma versão anterior, restaure esse arquivo pelo histórico do Git, execute `python -m asteria.evidence` e publique em um commit revisado.

## Busca ampla

O fluxo `wide.yml` roda todo dia às 3h07 UTC e aceita disparo manual em main. Ele envia o e-mail antes de guardar o artefato, e o artefato contém só `wide.json`. Nunca imprima o conteúdo de `ASTERIA_PRIVATE`, que tem os nomes das estrelas. Se a etapa de envio falhar, confira os segredos do Resend e repita a rodada. Nenhum resultado dessa parte é registrado.

A busca roda em cinco máquinas ao mesmo tempo. O passo `plan` escolhe os setores, cada `part` examina até 2.000 estrelas e envia o próprio e-mail, e `merge` junta as contagens que terminaram. Para mudar o ritmo, altere `PARTS` e `LIMIT` em `src/asteria/wide.py` e a lista `part` no fluxo. As máquinas padrão são gratuitas em repositório público, com até 20 ao mesmo tempo e 6 horas cada. Os termos do GitHub pedem uso proporcional ao benefício do projeto, portanto não use o limite inteiro.

## Checagens da etapa 24

A ação local `.github/actions/odds` prepara os desenhos e o TRICERATOPS em um ambiente separado. Se a instalação falhar, a rodada mostra um aviso e segue sem a chance de falso positivo. O programa consulta o catálogo do TESS no MAST e o modelo TRILEGAL em Pádua. Cada estrela tem no máximo 15 minutos.

Para atualizar as versões, gere de novo a lista com `uv pip compile --python-version 3.12 --python-platform x86_64-manylinux_2_28 --generate-hashes` e rode `python -m asteria.trials` antes de publicar. O teste mensal grava `trials.json`, que contém apenas nomes da lista pública TOI.

## Dossiê da etapa 25

O arquivo `TIC-…-dossier.pdf` só existe em `ASTERIA_PRIVATE` e no e-mail. Não o anexe a uma issue nem ao repositório. Para mudar o formato, edite `src/asteria/dossier.py`, rode os testes e refaça o exemplo com `python -m asteria.dossier`. Uma checagem nova precisa da tradução na lista `CHECKS`.

## Soma de setores da etapa 26

O fluxo `stack.yml` roda todo dia às 5h37 UTC, com as mesmas regras de sigilo da busca ampla, e grava apenas contagens em `stack.json`. O campo `cursor` guarda o ponto do sorteio onde a rodada parou. Ele não identifica estrelas com sinal. Para recomeçar a lista, deixe o campo vazio.

A soma usa o numba, instalado à parte por `.github/stack.txt`. Sem ele, o código funciona, porém muito devagar, o que serve só para os testes. Para atualizar a versão, gere o arquivo de novo com `uv pip compile --python-version 3.13 --generate-hashes`. A medida mensal roda em `proof.yml` e grava `gain.json`.
