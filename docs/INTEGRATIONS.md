# Integrações

## Companion via MCP

O servidor real em [mcp.ts](../packages/integrations/mcp.ts) abre somente o perfil pessoal e usa stdio. Ele funciona sem iniciar o dashboard. Não foi alterada a configuração do Codex. Para registrar manualmente o Companion, se desejado, este exemplo de configuração TOML usa o local atual. Ajuste os caminhos se mover a pasta. Consulte a [configuração MCP do Codex](https://developers.openai.com/codex/mcp/).

```toml
[mcp_servers.companion]
command = 'C:\Program Files\nodejs\node.exe'
args = ['C:\Users\Julio\Documents\Codex\2026-12-22\new-chat-2\outputs\minecraft-ai-companion\packages\integrations\mcp.ts']
```

Use Node diretamente para preservar o canal stdio. Se definir `COMPANION_DATA`, use a mesma pasta privada nos dois processos. Os comandos abaixo foram exercitados com um cliente do SDK em banco temporário.

| Ferramenta | Entrada e comportamento |
|---|---|
| get_inventory | Retorna revisão, itens e estoque consolidado |
| list_storage_containers | Lista mochila e baús |
| calculate_materials | Com `id` informa o balanço daquele projeto. Sem ID lista os balanços individuais |
| get_blueprint | Recebe `id` e devolve o formato companion/1 |
| get_survival_progress | Tarefas, progresso e custos de objetivos |
| recommend_next_objective | Primeiro objetivo incompleto e desbloqueado por prioridade, ou null |
| search_minecraft_knowledge | Pesquisa textual com `query` nas receitas e dicas |
| create_blueprint | Escrita opcional com `revision`, `plan` sem ID e `blocks` |
| update_inventory | Escrita opcional com `revision` e `record` manual, incluindo ID para editar |

Por padrão, apenas as sete leituras são anunciadas. A inicialização do banco inclui migração e catálogo. Para permitir as duas gravações, acrescente `'--write'` ao array args apenas com um cliente confiável. Antes de cada escrita, consulte a revisão com get_inventory. Para validar a conexão, liste as ferramentas no cliente e compare com a tabela. Nenhuma delas executa comandos do jogo. A ferramenta export_bedrock_structure permanece ausente.

## Minecraft Creator Tools

A [Mojang](https://github.com/Mojang/minecraft-creator-tools) documenta `mct buildstructure` para gerar .mcstructure a partir de JSON ou de um programa. O [pacote 0.23.1](https://www.npmjs.com/package/@minecraft/creator-tools/v/0.23.1) foi inspecionado sem instalar ou executar a CLI. O README do pacote inclui Codex e exige aceite prévio da EULA pelo usuário. O executável global mct não foi encontrado. Nenhum aceite foi realizado.

- Em `lib/local/MinecraftMcpServer.js`, designStructure declara validação do desenho e produção do arquivo. validateContent descreve JSON ou ZIP em base64. validateFile recebe um caminho. Não foi demonstrada uma validação completa de qualquer binário .mcstructure, de estados ou de comportamento dentro do jogo.
- A CLI inclui `mct render structure`. O [histórico da Mojang](https://github.com/Mojang/minecraft-creator-tools/blob/main/CHANGELOG.md) registra renderProjectContent para visualização em PNG. A disponibilidade dessas ferramentas depende da versão, do ambiente e da inicialização real.
- Para um futuro teste isolado, instalar a versão fixada em pasta de laboratório e revisar a EULA. A forma indicada pelo pacote é `codex mcp add minecraft -- mct mcp` quando mct estiver no PATH. Prefira restringir a entrada com `-i` e usar a CLI local. Modelo ilustrativo desativado, com caminhos a substituir:

```toml
[mcp_servers.minecraft_lab]
enabled = false
command = 'node'
args = ['<laboratorio>/node_modules/@minecraft/creator-tools/cli/index.mjs', 'mcp', '-i', '<laboratorio>/projeto']
```

Manter separado do Companion. Verificar handshake, ferramentas anunciadas, controles de acesso e isolamento de arquivos antes de usar. Somente desenhos declarativos e descartáveis. Nenhum deploy, inicialização do jogo, mundo ou comando. O suporte por documentação não certifica a interoperabilidade desta máquina com a CLI.

## Buildmatica

A [página do projeto](https://voxenmc.com/projects/buildmatica) descreve hologramas e limitações na distinção entre blocos. O [conversor Make a build](https://voxenmc.com/buildmatica/) informa entrada .mcstructure, .litematic, .schem, .schematic e .nbt, além da reabertura de pacotes próprios .mcpack. Essa evidência se refere ao conversor da web. Não comprova que o pacote instalado importe um .mcstructure bruto diretamente. Arquivos Java podem perder equivalência, especialmente em redstone e fazendas.

O formato companion/1 ainda precisa de tradução para o esquema da Mojang. Não houve geração, conversão, upload, renderização, instalação ou teste no jogo. Não há integração com Buildmatica Plus. A avaliação futura deve comparar posição, quantidade, orientação e estados com um arquivo mínimo sintético, sem dados pessoais ou do Realm.

## Conhecimento Bedrock

As três receitas foram conferidas nos exemplos da Mojang para [picareta de ferro](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/recipes/iron_pickaxe.json), [balde](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/recipes/bucket.json) e [tochas](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/recipes/torch.json). A versão instalada do jogador não foi consultada. As demais dicas são sugestões sinalizadas como não verificadas.
