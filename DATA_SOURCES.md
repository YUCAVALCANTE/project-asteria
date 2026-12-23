# Dados e créditos

O observatório usa dados da missão Kepler, financiada pela NASA Science Mission Directorate, arquivados no Mikulski Archive for Space Telescopes (MAST, STScI), e registros do NASA Exoplanet Archive, operado pelo Caltech/IPAC sob contrato com a NASA.

- [Arquivo público Kepler](https://archive.stsci.edu/missions/kepler/lightcurves/) · curvas de longa cadência, trimestre 2, produto 2009259160929_llc.fits.
- [NASA Exoplanet Archive TAP](https://exoplanetarchive.ipac.caltech.edu/TAP/sync) · ps com default_flag=1 e hostname, Q1_Q17_DR25_KOI por kepid. O conector verifica os nomes de colunas em TAP_SCHEMA antes da coleta. As consultas completas ficam em src/asteria/data.py.
- Manifestos e hashes de origem em [Kepler-6](src/asteria/samples/10874614.json), [Kepler-7](src/asteria/samples/5780885.json) e [Kepler-10](src/asteria/samples/11904151.json). Data da coleta, referências bibliográficas de ps, versão de processamento e links diretos estão em cada JSON.

O leitor valida KIC, trimestre, longa cadência, soma de controle dos blocos FITS originais e referência temporal. Os arquivos Parquet locais preservam SAP_FLUX, PDCSAP_FLUX, PDCSAP_FLUX_ERR, SAP_QUALITY e a máscara. A amostra NPZ distribuída contém somente TIME, PDCSAP_FLUX e PDCSAP_FLUX_ERR aceitos. A máscara elimina qualidade diferente de zero, valores inválidos, erros não positivos e tempos repetidos. A leitura mantém a ordem temporal.

TIME é BKJD em dias TDB. Some 2454833 para obter BJD TDB. No gráfico, dia zero é a primeira exposição aceita. O JSON guarda origin_bkjd. A cadência é 0,02043359821692 dia e o tempo de integração acumulado é 1625,35 s. Em ppm, exibimos um milhão de vezes o fluxo relativo menos um. A correção divide o fluxo por uma tendência mediana de dois dias em segmentos separados por intervalos de mais de 1,5 cadência. Segmentos curtos podem reduzir a profundidade medida e gerar alertas espúrios.

A ilustração do evento .01 usa período, época BKJD, parâmetro de impacto, duração e razão entre semieixo e raio estelar da solução KOI DR25. Adota movimento circular esquemático. A injeção opcional usa massa e raio estelares da mesma linha ps, registrada no manifesto. O catálogo permanece separado da entrada do detector.


## Expansão do catálogo e do piloto

A coleta de 20/12/2026 inclui [Kepler-5](src/asteria/samples/8191672.json), [Kepler-8](src/asteria/samples/6922244.json) e [Kepler-12](src/asteria/samples/11804465.json), além das três estrelas iniciais. Todas têm um produto Q2 validado individualmente.

A [cópia do catálogo PS](web/public/catalog.json) contém 6.488 soluções padrão. Cada linha preserva o nome, o sistema, a referência, o método de descoberta, ano, instalação, distância em parsecs e, quando disponíveis, TIC, período em dias, raio em unidades terrestres, limites e erros assimétricos. A pesquisa por KIC depende das seis associações verificadas com DR25. O catálogo não fornece séries temporais para os demais alvos.

A consulta TAP, a data de coleta e o SHA-256 das linhas normalizadas acompanham os dados. A importação compara a quantidade de registros com uma consulta COUNT independente, rejeita nomes repetidos e conserva campos ausentes como nulos.



## Lote de pesquisa kepler-v1

Os dados de pesquisa ficam em [web/public/research](web/public/research). Os manifestos kepler.json e tess.json identificam a origem, o SHA-256 do FITS e o da redução, os tempos, a versão, a contagem e as rejeições. Os NPZ contêm apenas tempos, fluxos e incertezas das exposições aprovadas. Em 20/12/2026, os três vetores de cada uma das 240 reduções foram comparados com os respectivos FITS em cache com igualdade exata.

### Kepler

Dos 8.054 registros da tabela Q1_Q17_DR25_KOI, selecionamos apenas estrelas com um evento, período entre 1 e 15 dias, profundidade entre 500 e 40.000 ppm, duração entre 1 e 6 horas e época disponível. Excluímos as seis estrelas do laboratório. A seleção inicial contém 120 confirmados, 120 falsos positivos e 40 controles do diretório 0081 do arquivo MAST sem correspondência no DR25. A semente 42 e a divisão 70/15/15 por classe antecedem o processamento.

De 280 alvos, 61 ficaram sem produto Q2 no endereço consultado. Três tiveram menos de mil exposições válidas. Os demais forneceram 768.372 medições. A escolha de apenas um trimestre, controles de um único diretório e eventos fortes favorece certos tipos de estrela. O indicador [koi_fpflag_ss](https://exoplanetarchive.ipac.caltech.edu/docs/API_kepcandidate_columns.html) é um alerta de possível eclipse estelar. Um falso positivo pode ter outras causas.

### TESS

Selecionamos 24 alvos do catálogo PS presentes na [lista de curvas do setor 1 do MAST](https://archive.stsci.edu/missions/tess/download_scripts/sector/tesscurl_sector_1_lc.sh). A lista é lida como texto. O conector somente baixa os produtos SPOC de dois minutos selecionados em src/asteria/tess.py. Cada arquivo é validado por TIC, setor, versão, cadência, tempo e checksum. O filtro exige QUALITY igual a zero, tempo e PDCSAP_FLUX finitos e PDCSAP_FLUX_ERR finito e positivo. Foram preservadas 437.606 medições. A referência BTJD corresponde a BJD TDB menos 2.457.000. Não some o deslocamento BKJD do Kepler a estas medidas. Consulte a [documentação da NASA sobre fotometria e qualidade no TESS](https://heasarc.gsfc.nasa.gov/docs/tess/TESS-CosmicRayPrimer.html).

O catálogo possui links de pesquisa somente para correspondências exatas de nome. Cinco nomes Kepler do DR25 não tiveram correspondência exata na tabela PS. As curvas continuam disponíveis na pesquisa pelo identificador da estrela.


## Etapa 3 · coletas independentes

As consultas TAP usam Q1_Q17_DR25_TCE, Q1_Q17_DR25_KOI e toi. As listas de colunas e os critérios estão em src/asteria/stage3_data.py e src/asteria/vetting.py. Os vínculos e as referências temporais estão em experiments/v2. Para o TESS, consulte as [definições do TOI](https://exoplanetarchive.ipac.caltech.edu/docs/API_TOI_columns.html). Para a anomalia impulsiva, foi usada a máscara 2048 de SAP_QUALITY descrita nas [definições de qualidade do Kepler](https://github.com/lightkurve/lightkurve/blob/main/src/lightkurve/utils.py). Essa marcação indica uma medição atípica, sem provar sua origem física.

## Mapa e material educativo

- [NASA Exoplanet Archive, tabela PS](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) com default_flag=1, nomes, identificadores DR3, período, raio, semieixo, excentricidade, massa estelar e flags de limite.
- [ESA Gaia DR3](https://www.cosmos.esa.int/web/gaia/dr3) via [Gaia Archive](https://gea.esac.esa.int/archive/). Este trabalho usa dados da missão Gaia da Agência Espacial Europeia (ESA), processados pelo Gaia Data Processing and Analysis Consortium (DPAC). O financiamento do DPAC foi fornecido por instituições nacionais, em particular as participantes do Gaia Multilateral Agreement. [Gaia Collaboration et al. 2023, A&A 674, A1](https://doi.org/10.1051/0004-6361/202243940).
- [NASA/JPL, parâmetros físicos](https://ssd.jpl.nasa.gov/planets/phys_par.html) e [elementos orbitais aproximados](https://ssd.jpl.nasa.gov/planets/approx_pos.html) de Terra, Marte e Vênus. Raios médios relativos a 6.371,0084 km, períodos siderais em dias e semieixos arredondados em UA.
- [NASA Science, detecção e confirmação](https://science.nasa.gov/universe/exoplanets/how-do-you-find-and-confirm-a-planet-10-things-about-the-search-for-exoplanets/) como apoio ao glossário. Os exemplos explicativos não são registros de observação.

## Monitoramento TESS

As [listagens de produtos por setor do MAST](https://archive.stsci.edu/missions/tess/download_scripts/sector/) identificam as curvas SPOC analisadas. Cada registro de web/public/research/watch/index.json guarda origem MAST, versão de processamento, identificador TIC, setor, referência temporal e SHA-256. Os créditos TESS, NASA, SPOC e MAST aplicam-se também a esse conjunto.

## Estudo multissetorial

Usamos [as listas por setor do MAST](https://archive.stsci.edu/missions/tess/download_scripts/sector/) e produtos FITS SPOC de dois minutos do TESS. Os 26 produtos históricos adicionais estão identificados no [manifesto](web/public/research/multisector/products.json), com URL, setor, versão SPOC, cadência, referência BTJD, contagem de exposições e SHA-256 dos dados brutos e reduzidos. A data de coleta corresponde ao arquivo em cache. Os cinco produtos de referência do setor 95 estão no índice do monitor. O [relatório](web/public/research/multisector/report.json) reúne as duas origens e os resultados derivados. Créditos NASA, TESS, SPOC e MAST.

## Etapa 24 · Pixels e chance de falso positivo

Usamos os arquivos de pixels SPOC e TESS-SPOC da cópia pública do MAST na AWS. A chance de falso positivo usa o [TRICERATOPS](https://github.com/stevengiacalone/triceratops) (Giacalone et al. 2021, licença MIT), o TESS Input Catalog e o modelo [TRILEGAL](https://stev.oapd.inaf.it/cgi-bin/trilegal) da Via Láctea. Os coeficientes de escurecimento da borda são aproximações de Claret (2017). O raio publicado dos planetas do teste vem da tabela TOI do NASA Exoplanet Archive.
