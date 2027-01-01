# Catálogo oficial Bedrock · PR 3

Fonte fixada: `Mojang/bedrock-samples` `v1.26.70.3` (SHA-256 `e3d60ae6bc1730d70f59a4c943b443d97d31b077662ddc5bba2642a46b90596f`). Nenhum arquivo da Mojang ou captura pessoal foi versionado. A importação gerou `data/catalog/bedrock-catalog.json` com **1.651** itens, **1.434** nomes em `pt_BR`, **772** ícones `2d`, **396** ícones `3d` e **483** sem ícone (blocos não-cúbicos como lajes, escadas, cercas, placas e itens sem textura estática).

Limiares congelados: `CERTAIN_MAX_D = 1.15`, `CERTAIN_MIN_MARGIN = 0.35`, `CERTAIN_MAX_ALPHA = 0.16`, `UNCERTAIN_MAX_D = 2.25`.

| Conjunto (1392×795, UI clássica) | Itens | Baseline rank 1 | Oficial rank 1 | `certain` (errados) | `uncertain` (em 1 toque) | `unknown` | Qtd. (`digits`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `cal01` (calibração) | 17 | 12/17 (70,59%) | 14/17 (82,35%) | 10 (0) | 7 (7/7) | 0 | 16/16 (100,00%) |
| `val01` (inédita, **pré-correção** `blue_dye`) | 15 | 6/15 (40,00%) | 10/15 (66,67%) | 7 (0) | 8 (7/8) | 0 | 12/13 (92,31%) |
| `val01` (**pós-correção** `blue_dye` — não é mais inédita) | 15 | 6/15 (40,00%) | 11/15 (73,33%) | 8 (0) | 7 (6/7) | 0 | 12/13 (92,31%) |
| `val02` (**inédita congelada**, pós-correção `blue_dye`) | 16 | 1/16 (6,25%) | 14/16 (87,50%) | 7 (0) | 9 (9/9) | 0 | 12/14 (85,71%) |

- **Separação 2D × 3D em `val02` (16 itens inéditos, código e limiares congelados):**
  - **2D (9 itens):** 9/9 rank 1, **7 `certain` (0 errados)**, 2 `uncertain` (**2/2 em 1 toque**: `string`, `iron_pickaxe`), 0 `unknown`. Quantidade: **5/7** lidas + **2 `null`** (`string` e `feather`, sem número errado; `bow` e `iron_pickaxe` inferiram `1` corretamente).
  - **3D (7 blocos):** 5/7 rank 1 (`mossy_stone_bricks`, `polished_blackstone_bricks`, `end_bricks`, `gold_block`, `iron_block`), **0 `certain` (0 errados)**, 7 `uncertain` (**7/7 em 1 toque**: `cracked_stone_bricks` e `birch_planks` vieram como 1ª alternativa), 0 `unknown`. Quantidade: **7/7 (100,00%)**.
- **Correção registrada:** em `val01`, `minecraft:lapis_lazuli` caiu em dúvida como `blue_dye` porque ambos os aliases apontavam para `dye_powder_blue`. O alias de `blue_dye` foi corrigido para `dye_powder_blue_new`. Como a correção foi feita após observar `val01`, ela deixou de valer como validação inédita; a captura `val02` acima foi executada depois, com código e limiares congelados.
- **Quantidades ausentes (`bucket` ×16 em `val01`; `string` ×64 e `feather` ×64 em `val02`):** todas as falhas de quantidade nas capturas foram `quantity = null` (em branco), **nunca** um número errado. A revisão bloqueia o salvamento até o jogador digitar a quantidade e a prévia ao vivo omite pilhas sem quantidade.
- **Limitação conhecida (blocos 3D):** blocos cúbicos com texturas cinzas, claras ou escuras finas (`stone`, `cobblestone`, `gravel`, `cobbled_deepslate`, `stone_bricks`, `obsidian`, `cracked_stone_bricks`, `birch_planks`) ainda ficam em `uncertain` porque a grade 8×8 reduz detalhes de textura entre variantes parecidas. Nenhum virou falso `certain`. Melhorar a discriminação de blocos 3D fica para um PR futuro.
- **Amostra pequena:** 7 acertos `certain` em `val02` (24 no total entre `cal01`/`val01`/`val02`) não comprovam precisão estatística em outras escalas de GUI, resoluções, brilho ou pacotes de textura.

# Avaliação de confiança · PR 2

Uma captura autorizada do Bedrock com quatro pilhas serviu para calibração. O leitor anterior sugeriu redstone, tronco de carvalho, areia e lápis-lazúli (1/4). A nova versão reconheceu papoula e centáurea e sugeriu terra e areia para confirmação (4/4 IDs). Acertou o único número visível nas duas versões (2 terras). Nenhum falso positivo entre dois reconhecimentos. A versão anterior não classificava confiança.

O teste sintético compara uma região vermelha com e sem caule e verifica conflito com uma referência salva. Ainda faltam amostras independentes, redstone e maçã reais e variações de escala para estimar precisão. Imagens pessoais ficam fora do repositório.

# Versão 1.2.2 · Inventário com pilhas no Bedrock

Com autorização do jogador, a sessão no Minecraft for Windows v26.71 foi aberta pelo Xbox, na página do próprio jogo. A única amostra foi obtida com a mochila pessoal aberta no Realm pelo cliente oficial. O Companion permaneceu externo. Nenhum baú foi aberto. A captura temporária foi descartada.

Na janela de 1392 × 795 com receitas abertas, os números cobriam partes das bordas. A leitura ao vivo rejeitava a grade e a leitura de imagem deslocava a seleção uma linha para cima. A nova busca amostra várias partes de cada borda. Os dois caminhos localizaram a grade em (679, 422) com células de 54 px e intervalo de 9 px.

O painel recebeu uma reprodução local do quadro via vídeo em um navegador isolado com banco em memória. Das 36 posições, 26 estavam ocupadas e 10 vazias. Houve 24 sugestões de nome, 2 itens desconhecidos, 17 números lidos de acordo com a conferência visual, 6 unidades sugeridas pelo tipo e 3 quantidades em branco. A revisão abriu com 26 entradas e nenhum POST. A amostra serviu para calibração e não mede a precisão em outros inventários. O seletor de compartilhamento da janela real e mudanças de itens em tempo real não foram testados no Realm.

# Versão 1.2.1 · Calibração com imagens do Bedrock

Minecraft for Windows v26.71 em modo de avaliação. Mundo local Companion - Teste Local, Sobrevivência e dificuldade Pacífico, sem cheats nem entrada no Realm. Janela de 1398 × 795. Com receitas abertas, a grade começou em (682, 422). Com a mochila centralizada, em (457, 422). As células mediram 54 px e o intervalo antes da barra rápida, 9 px. São referências observadas. O algoritmo continua buscando a posição em cada quadro.

A busca genérica para prints começava uma linha acima e indicava itens inexistentes. O leitor de prints agora prioriza a mesma detecção geométrica do modo ao vivo. O realce verde sob o ponteiro era confundido com esmeralda. A nova versão suspende a atualização se a célula estiver encoberta e elimina falsos itens no entorno do ponteiro.

No Chrome, o painel recebeu uma sequência reproduzida localmente com quadros reais da janela. Reconheceu a mochila vazia com 36 posições, detectou o ponteiro, voltou ao estado de espera quando o inventário fechou e retomou a leitura com a mochila centralizada. Nenhuma gravação foi enviada. Build, 9 testes Vitest e 5 fluxos Playwright aprovados.

Limites do ensaio — o seletor de compartilhamento do navegador não foi acionado no jogo. A mochila estava vazia. A identificação de materiais e o OCR de quantidades em pilhas reais ainda precisam de amostras. As imagens de calibração não foram incluídas no repositório.

# Versão 1.2.0 · Leitura ao vivo

Build concluído, 9 testes Vitest e 5 fluxos Playwright no Chrome aprovados. A nova verificação usou um fluxo de vídeo sintético via canvas, com seletor de janela substituído somente no teste. Detectou a mochila, ignorou uma tela com uma grade adicional de baú, abriu a revisão da última leitura, parou a faixa de vídeo e não enviou gravações. Não houve abertura do jogo, conexão ao Realm, autorização real de compartilhamento ou calibração com a janela do jogador.

# Fase 2 · Capturas

Build 1.1.0 concluído. Migração 002 aplicada aos perfis locais. Nove testes Vitest aprovados, incluindo o lote com confirmação, duplicidade, reserva, rollback e reenvio. Os três fluxos anteriores passaram no Chrome. O novo fluxo de captura passou após corrigir a permissão de prévia local e a identificação de cores com luminosidade parecida.

A imagem sintética em memória representou uma grade de baú com uma pilha de 64. A interface sugeriu diamante, permitiu corrigir a quantidade para 42, fez zero gravações até a revisão e um único POST após confirmação. Não houve teste com capturas reais do jogador ou medição de precisão. Os resultados abaixo referem-se à versão anterior.

# Relatório da Fase 1

Execução em 22/12/2026 no Windows 11 Pro x64, build 26300. **8 testes Vitest passaram e 3 fluxos Playwright passaram em cada um dos dois navegadores.** São 11 cenários automatizados distintos e 14 execuções aprovadas na rodada final.

## Auditoria e decisões

O diretório inicial `Documents/Codex/2026-12-22/new-chat-2` continha apenas work e outputs vazios. Não havia repositório nem alterações anteriores. O projeto foi criado em outputs/minecraft-ai-companion, com Git local na branch main. Não havia autor Git configurado. Foi adotada a identidade técnica Codex <codex@localhost> somente para o commit inicial. Sem remoto e sem push. Os bancos, dependências instaladas, build e saídas temporárias de teste ficam fora do histórico.

A auditoria verificou Git 2.55.0.windows.5, Node 26.7.0, npm 11.19.0, Python 3.12.10, SQLite nativo 3.53.4, Chrome 154.0.8037.98 e Edge 159.0.4402.78. As portas 4317 e 4328 estavam livres. Creator Tools não estava no PATH nem na lista global do npm. A versão publicada consultada foi 0.23.1. Não foi instalada. A necessidade de EULA, a fidelidade de estruturas e o uso de um conversor externo limitam a integração. Veja a [investigação](INTEGRATIONS.md).

A implementação usa React 19.3.1, Vite 8.4.5, TypeScript 6.0.3, Fastify 5.12.10, Zod 4.6.7, SDK MCP 1.32.3, Inter 5.3.2, Lucide 1.95.0, Vitest 4.1.12 e Playwright 1.66.1. O [manifesto](../package.json) e o lock fixam as versões. O SQLite nativo usa SQL explícito com migração transacional. Não houve instalação global.

## Evidências

| Critério | Execução e resultado |
|---|---|
| Instalação e inicialização | `npm.cmd ci` instalou 198 pacotes. `npm.cmd audit` indicou zero vulnerabilidades conhecidas. `npm.cmd run build` passou no TypeScript estrito e no Vite. `npm.cmd start` respondeu HTTP 200 em 127.0.0.1 na porta 4317 |
| Dashboard e navegação | Chrome e Edge carregaram as cinco páginas, trocaram de perfil e navegaram com viewport de 375 × 812 sem transbordamento horizontal da página. [Desktop](dashboard.png) e [celular](mobile.png) |
| Projetos | Criação com dimensões, material e etapa, alteração de nome, recarga, conclusão, cancelamento de exclusão e confirmação testados na interface |
| Persistência e migrações | Criação do esquema v1, gravação, fechamento e reabertura em disco. O estoque persistiu e os exemplos não foram duplicados. Perfil pessoal vazio conferido na instância de entrega |
| Materiais e reservas | Cenário Casa medieval conferido pela API. Projeto adicional na interface exigiu 50 pedras para saldo 25 e reserva 5. Resultado de 30 faltantes |
| Itens e baús | Cadastro, associação, filtro, edição e exclusão. Dois locais com 32 pedras e reserva 2 cada resultaram em 64 totais e 60 disponíveis. Par repetido no mesmo baú recusado |
| Objetivos e tarefas | Fazenda, prioridade, tarefa, conclusão pela visão geral, consulta de receita, ferramenta e renomeação do mundo. Testes de ciclos, dependências e objetivo recomendado |
| API e integridade | Validação de quantidade, origem, chave, campos extras, host, origem HTTP, tamanho, mídia e endereços fora da aplicação. Conflito de revisão e rollback de redução inválida do volume verificados |
| MCP | Cliente real via stdio com três conexões sucessivas em banco descartável. Exercício das sete consultas e duas escritas opcionais. Persistência observada após reconexão |
| Erros e limites de rede | Playwright falha em erro de página, erro de console, HTTP ≥400, WebSocket ou requisição de página fora da origem local. Nenhuma ocorrência nas execuções finais. O processo da API foi observado com endereço de escuta 127.0.0.1 e sem conexão externa ativa na verificação |

Os testes de rede observam os fluxos testados e o estado pontual do processo. Não constituem uma captura integral de tráfego da máquina. O código não contém cliente do jogo. Nenhum acesso a Minecraft ou ao Realm foi necessário. A instalação de pacotes e a pesquisa de documentação utilizaram internet fora do aplicativo.

### Caso de referência

| Material | Necessário | Disponível | Falta |
|---|---:|---:|---:|
| Tábuas de carvalho | 180 | 120 | 60 |
| Pedra | 64 | 80 | 0 |
| Escadas de carvalho | 32 | 12 | 20 |
| Troncos de carvalho | 24 | 30 | 0 |

Os números são exemplos isolados. Os dados pessoais não foram preenchidos. O balanço geral também considera outros projetos e objetivos ativos e por isso pode exibir valores diferentes.

## Pendências e riscos

- A imagem de capa é ilustrativa. Não há OCR, IA multimodal, importador, editor 3D, exportador .mcstructure nem comunicação com o jogo. Não foram simulados resultados desses recursos.
- Os nove métodos MCP do Companion foram testados com o SDK. A integração no cliente Codex e a cadeia Creator Tools → Buildmatica não foram executadas. A compatibilidade final continua pendente.
- O catálogo contém três receitas confirmadas nos exemplos Bedrock e sugestões não verificadas. O ID de material é validado por sintaxe, sem consulta ao catálogo completo de uma versão do jogo. A origem imagem ou importação está reservada no modelo.
- A prioridade usa regras determinísticas. Não há alocação automática de reservas por obra, baixa de materiais no jogo nem backup automático. O acesso é local, sem autenticação adicional ou criptografia de banco.
- O build emitiu dois avisos sobre a diretiva use client do Lucide. O Playwright registrou avisos de variáveis de cor do terminal. Não houve falha funcional associada. Iniciar.cmd é um atalho opcional. A inicialização validada foi via npm.

Veja [como executar](../README.md), [modelo de dados](ARCHITECTURE.md), [segurança](SECURITY.md) e [prioridades](ROADMAP.md).
