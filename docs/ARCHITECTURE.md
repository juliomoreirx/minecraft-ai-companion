# Arquitetura

O navegador carrega o build do Vite pelo mesmo Fastify que atende a API. Um servidor MCP independente fala por stdio. Ambos reutilizam o serviço transacional de dados, a validação Zod e funções puras dos especialistas.

| Local | Responsabilidade |
|---|---|
| apps/dashboard | React, navegação por hash, telas, formulários e confirmações |
| apps/api | Endereços de rede, validação HTTP, distribuição de arquivos e ciclo do servidor |
| packages/core | Contratos Zod estritos e tipos compartilhados |
| packages/database | Migração SQL, dados de exemplo, leituras consistentes e gravações |
| packages/architect | Validação do plano, limites espaciais e contagem de blocos |
| packages/inventory | Totais, reservas, disponibilidade e faltas |
| packages/survival | Dependências, prioridade, progresso e recomendação |
| packages/knowledge | Receitas Bedrock com fontes e dicas identificadas |
| packages/vision | Localização de grade, OCR de dígitos, identificação visual e referências locais |
| packages/integrations | Servidor MCP e adaptadores de ferramentas |

Uma única instalação npm compartilha contratos. Node executa TypeScript diretamente. O SQLite nativo evita um módulo binário de terceiros e o SQL explícito cobre o esquema atual sem ORM. O banco abre em WAL com chaves estrangeiras ativas. A primeira migração usa `PRAGMA user_version` em transação. Um banco de versão superior é recusado. A aplicação sempre cria os registros de exemplo no primeiro uso do arquivo demo e nunca no perfil pessoal.

## Modelo relacional

- `projects` tem uma linha em `blueprints` e zero ou mais `blueprint_blocks` com posição única. `project_steps` guarda a sequência de etapas.
- `survival_goals` tem tarefas em `survival_tasks` e uma autorrelação muitos para muitos em `dependencies`. O grafo não admite ciclos. A dependência deve estar concluída para registrar avanço. Não se exclui um objetivo referenciado.
- `materials` possui um único dono por linha, projeto ou objetivo. O ID Bedrock liga a demanda ao estoque mesmo antes do primeiro cadastro do item. A remoção do dono elimina suas linhas dependentes.
- `inventory_items` define nome e categoria canônicos. `storage_items` relaciona os IDs aos `storage_containers` com quantidade, reserva, origem e atualização. O par local e ID é único. Mochila é um local especial. A edição de nome e categoria se aplica ao ID em todos os baús.
- `settings` guarda o nome do mundo. `activity_logs` registra cada gravação aceita, com data e identificador crescente. `integrations` descreve capacidades. `recipes` e `knowledge_entries` separam fontes verificadas e sugestões.

O percentual é a parte inteira de 100 vezes a fração de etapas concluídas. Sem etapas vale zero. Status e percentuais são derivados, evitando divergência. Cada reserva é uma retenção global por local, sem vínculo com uma obra. Disponibilidade é a soma das quantidades menos as reservas. Falta é o máximo entre zero e demanda menos disponibilidade. Os totais conjuntos contam o saldo uma só vez. Não some as faltas exibidas em projetos individuais.

## API

`GET /api/local` e `GET /api/demo` devolvem um retrato do perfil com revisão, registros, saldos, últimas 50 atividades e diagnóstico. `GET /api/versions` lista as versões declaradas. A escrita usa `POST` no mesmo endereço do perfil com `Content-Type: application/json`. Use a revisão lida antes da edição. Exemplo para um banco novo:

```json
{"revision":0,"command":{"type":"container","value":{"name":"Oficina","location":"Base norte"}}}
```

Comandos `project`, `goal` e `item` recebem o objeto em `value`, com `id` para editar. `container` cria baú. `rename` recebe `name` e `remove` recebe `kind` e `id`. Os campos completos estão em [schema.ts](../packages/core/schema.ts). A gravação, o log e a resposta são produzidos dentro de uma transação imediata. Em conflito, HTTP 409. Dados inválidos retornam 400, origem recusada 403, corpo grande 413 e tipo incompatível 415.

## Leitura de capturas

A migração 002 acrescenta visual_references com remoção em cascata por ID e atualiza o diagnóstico. Sem alterar os bancos existentes, `GET /api/catalog` expõe em modo somente leitura o catálogo oficial importado localmente de `data/catalog/bedrock-catalog.json` (caminho interno fixo, validado com Zod; retorna `imported: false` e lista vazia quando ausente ou inválido). A ordem de identificação é: (1) referências locais do jogador, (2) descritores visuais 8×8 do catálogo oficial importado e (3) heurística embutida de 38 itens como reserva. A imagem é transitória. A grade usa bordas repetidas em nove colunas, com correção manual. Cada posição é normalizada para 72 × 72. Os números são comparados com máscaras de dígitos em diferentes escalas. Sem número legível, apenas itens de uma lista de tipos não empilháveis recebem a sugestão de uma unidade. A revisão identifica essa inferência. As demais quantidades ficam em branco.

O comando capture recebe confirmed igual a true, containerId e slots. Cada pilha tem slot de 0 a 53, key, name, category, qty de 1 a 64 e signature opcional. A transação recusa posições duplicadas, reservas descobertas e revisão desatualizada. Agrupa pilhas por ID. Por padrão, a leitura parcial exige pelo menos uma pilha e substitui somente os totais revisados. A leitura completa acrescenta o campo complete com layout (bag, chest ou double) e empty (índices vazios). Os índices vazios e ocupados devem cobrir exatamente as 36, 27 ou 54 posições da grade declarada. Cabe ao jogador conferir o tamanho do baú e as posições na imagem. A transação remove do local as chaves ausentes, inclusive em grade totalmente vazia, preservando catálogo e referências. Qualquer conflito de reserva desfaz o lote. A primeira assinatura selecionada de cada ID substitui a referência local se habilitada. Uma edição manual posterior registra origem Manual.

## Blueprint companion/1

```json
{
  "format":"companion/1",
  "project":{"name":"Pilar","description":"","style":"Livre","x":1,"y":2,"z":1,"materials":[],"tasks":[]},
  "blocks":[
    {"key":"minecraft:stone","x":0,"y":0,"z":0,"states":{}},
    {"key":"minecraft:stone","x":0,"y":1,"z":0,"states":{}}
  ]
}
```

Coordenadas inteiras relativas começam em zero e ficam abaixo da dimensão em cada eixo. Uma posição por bloco, até 10 mil blocos por criação MCP. Com blocos e lista de materiais vazia, o serviço conta os blocos por ID. Uma lista explícita prevalece para permitir custos de construção diferentes. A contagem não decompõe receitas. Dimensões sozinhas não determinam uma construção. O editor altera metadados e preserva os blocos. O formato não contém entidades, camadas sobrepostas nem garantia de fidelidade de estados Bedrock.

## Limites de escala

As leituras recompõem o perfil inteiro e os balanços por projeto com consultas síncronas. A escolha privilegia bases pessoais pequenas. Antes de importar mundos ou grandes catálogos, medir latência, agrupar consultas e paginar respostas.
