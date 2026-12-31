# Briefing do produto: Minecraft AI Companion

Documento para o agente de código. Coloque em `docs/BRIEFING-AGENTE.md`.
Análise feita em 31/12/2026 sobre o commit `6e61633`.

---

## 1. Visão

**“A memória do seu mundo.” O jogador apenas joga. O Companion vê o que ele vê, lembra, e responde quando ele precisa.**

Hoje o app é um cadastro com leitor de capturas. O alvo é um copiloto que responde:

1. Onde eu guardei isso?
2. Já posso construir ou craftar isso? O que falta?
3. O que faço agora, com o tempo que tenho?
4. Estou esquecendo alguma coisa antes de sair?

**Diferencial:** experiência de “rastreador de baús e planejador” para Bedrock, **sem mods, cheats, injeção ou leitura de memória**, funcionando também em Realm de outra pessoa. No Java isso é resolvido por mods; no Bedrock a leitura de tela é o caminho.

### Princípios (valem para toda decisão)

- **Zero digitação** como meta. Todo formulário é um plano B.
- **Só sabe o que o jogador viu.** Sem radar, sem informação escondida.
- **Nunca inventa.** Todo número tem origem e idade: “visto há 3 dias”.
- **Não interrompe.** Alertas raros, configuráveis e desligáveis.
- **Local e privado.** O essencial funciona offline. IA em nuvem é opcional e explícita.
- **Sem culpa.** Nada de sequência diária ou punição por não jogar.

---

## 2. Diagnóstico do código atual

### O que está bom (preservar)

- Contratos Zod estritos, transações, revisão otimista, separação em `packages/`.
- API só em 127.0.0.1, CSP, confirmação antes de gravar.
- Detecção geométrica da grade, sem depender de posição fixa.
- Testes de domínio, API e MCP. Na análise, build e 9 testes passaram (Node 22; o projeto pede ≥24.12). Os testes Playwright não foram executados.

### Problemas, em ordem de impacto

| # | Problema | Onde | Efeito no jogador | Correção | Pronto quando |
|---|---|---|---|---|---|
| 1 | **Estoque fantasma.** A captura só atualiza os itens presentes. O que foi gasto ou movido continua registrado. | `packages/database/store.ts`, comando `capture` | O app afirma que há material que não existe mais | Modo “leitura completa” do local (zera ausentes) ou “parcial”, com tela de diferenças antes de gravar. Posição ilegível bloqueia o modo completo. Reservas geram conflito visível | Gastar um item e reler atualiza para zero |
| 2 | **Catálogo de 36 itens** e reconhecimento por `if/else` de cores | `packages/vision/identify.ts` | Quase tudo vira “desconhecido”; cada item novo pode quebrar outro | Comparação com atlas de ícones + várias referências por item; heurística vira reserva | Conjunto de teste com quadros reais e meta de precisão |
| 3 | **Uma referência visual por item** (a nova substitui a antiga) | `visual_references` | Corrigir não ensina de forma acumulativa | Guardar várias amostras por item e escala | Correção feita uma vez não se repete |
| 4 | **Só a mochila ao vivo**; baús exigem captura manual | `Live.tsx`, `live.ts` | A função mais valiosa dá trabalho | Detectar tela de baú (simples e duplo) | Abrir baú gera a prévia sozinho |
| 5 | Análise na thread principal a cada 750 ms; `toDataURL` em 36 posições | `Live.tsx`, `scan.ts` | Disputa CPU com o jogo | Web Worker + `OffscreenCanvas`; só processar quando o quadro mudar; miniatura só se a posição mudou | Medição de CPU antes e depois |
| 6 | 3 receitas | `packages/knowledge` | Não responde “o que falta” de verdade | Importar receitas dos dados oficiais, com versão | Ver seção 4.2 |
| 7 | Sem backup, sem edição de baú, um só perfil pessoal | `store.ts` | Risco de perder tudo; não separa mundos | Backup automático antes de migrar; múltiplos mundos | Restauração testada |

**A testar (hipótese, não comprovado):** o navegador pode atrasar os temporizadores quando o painel fica em segundo plano enquanto o jogo tem o foco. Isso precisa de teste no jogo antes de construir recursos ao vivo.

---

## 3. A decisão que define o produto: confiança

Se o jogador pegar o app mentindo uma vez, ele abandona. Antes de qualquer recurso novo:

- Criar `tests/fixtures/frames/` com capturas reais autorizadas: escalas de GUI, resoluções, brilho, mochila cheia, baús, ponteiro, pacotes de textura.
- Criar um script de avaliação que mede: acerto de item, acerto de quantidade e **falsos positivos confiantes** (o pior erro).
- Três estados por item: **certo** (aceito), **dúvida** (pede um toque), **desconhecido**. Na dúvida, perguntar.
- Uma correção do jogador ensina o app para sempre.

---

## 4. Mecânicas, por prioridade

### 4.1 “Onde está?” (o coração)

- Abrir um baú atualiza seu conteúdo sozinho.
- Identificar o baú pelo **nome dado na bigorna**, lido no título da tela. Sem nome: sugerir pelo conteúdo parecido e pedir um toque. Nunca adivinhar em silêncio.
- Busca instantânea: “ferro” → Oficina 41 · Mina 12 · visto ontem.
- Opcional: foto ou coordenada informada pelo jogador para cada baú.
- Baú de outra pessoa no Realm: marcar como “não é meu” e ignorar.

### 4.2 “Posso fazer?” (árvore de materiais)

- Escolho “12 funis” e o app abate o estoque em cada nível da receita, até a matéria-prima.
- Resultado: “faltam 14 ferros brutos e 9 toras; o resto está no baú Oficina”.
- Respeitar reservas, sobras de receita, combustível e ciclos (bloco ⇄ lingote).
- Lista de coleta imprimível na mini janela.

### 4.3 Checklist de partida

- Escolher a atividade: mina, Nether, End, exploração.
- O app olha a mochila: ✅ comida ✅ picareta ⚠️ sem balde d’água ⚠️ 12 tochas.
- É o recurso com maior impacto direto na sobrevivência. Baixo custo.

### 4.4 Mini janela sobre o jogo

- Testar a API Document Picture-in-Picture (Chrome/Edge): busca, lista de coleta e status em uma janelinha sempre visível.
- Validar com o jogo em janela e em tela cheia.

### 4.5 “O que faço hoje?”

- Entrada: tempo disponível (15, 40, 90 min).
- Saída: plano curto usando metas, dependências e estoque. Ex.: “1) Fundir ferro 2) Colher trigo 3) Colocar o telhado norte”.
- Regras determinísticas primeiro. Sem IA.

### 4.6 Diário do mundo

- “Desde a última sessão: +64 ferro, casa de 40% para 65%”.
- Linha do tempo das construções, com fotos que o jogador escolher.

### 4.7 Fora da caixa (depois que a base for confiável)

- **Anjo da guarda:** ler vida, fome e durabilidade visíveis no HUD e avisar por voz local: “picareta quase quebrando”.
- **Modo construtor:** plano camada por camada, “nesta camada: 24 tábuas, 6 escadas”.
- **Mutirão do Realm:** exportar uma lista “preciso de ajuda” como imagem ou arquivo, sem conectar ao Realm.
- **Segunda tela no celular:** exige expor na rede local. Só com pareamento por código, desligado por padrão e revisão de `SECURITY.md`.
- **Conversa natural:** ver a seção “IA via OpenRouter”.

### Não fazer

- Bots, automação de cliques, comandos no Realm, leitura de memória ou dos arquivos do jogo.
- Gerador de construções por IA ou exportação de estruturas antes das seções 4.1 a 4.3.

---

## IA via OpenRouter (opcional, depois da fase 3)

**Regra: o código calcula, a IA conversa.** Estoque, receitas, faltas, prioridades e checklist vêm sempre das funções do app. A IA entende o pedido, chama essas funções e explica o resultado.

- **Usar para:** perguntas em português, transformar uma ideia solta em meta com tarefas (com confirmação) e resumir a sessão.
- **Não usar para:** ler quantidades, contar, lembrar receitas de cabeça ou gravar sem confirmação.
- **Chamada só pelo servidor local.** A chave fica em variável de ambiente ou arquivo ignorado pelo Git. Nunca no navegador, no código ou nos logs. Cada usuário usa a própria chave.
- **Modelo configurável**, com suporte a chamada de ferramentas, e um reserva. Modelos gratuitos podem sair do ar.
- **Cota:** nos modelos `:free`, 20 pedidos por minuto e 50 por dia (1.000 por dia após comprar 10 créditos). Uma pergunta que chama ferramenta gasta pelo menos 2 pedidos. Só chamar quando o jogador perguntar; busca, checklist e alertas não usam IA.
- **Privacidade:** a pergunta e os dados consultados saem do computador. Desligada por padrão, com aviso claro. Enviar só o necessário, sem coordenadas, caminho do banco ou capturas. Conferir a política do provedor de cada modelo.
- **Falhas:** sem internet, sem chave ou com erro 429, mostrar aviso simples; o resto do app segue funcionando.
- **Antes de implementar:** atualizar `SECURITY.md`, `README.md` e `AGENTS.md`, que hoje descrevem um app sem conexão externa.
- **Pronto quando:** 30 perguntas reais em português acertam a função e os números, e os testes confirmam que a chave não vaza.

---

## 5. Experiência e design

- **Primeiro uso em 2 minutos:** conectar janela → abrir mochila → ver os itens reconhecidos. Esse é o momento “uau”.
- Tela inicial = busca grande + “faltando para sua obra” + checklist. Os contadores de projetos e baús ficam secundários.
- Ícones de itens em vez de IDs `minecraft:...`. IDs só em modo avançado.
- Busca tolerante, em português, com apelidos (“ferro”, “barra de ferro”).
- Estados claros: lendo, pausado, sem janela, dúvida.

## 6. Dados, licença e nome

- `Mojang/bedrock-samples` traz receitas, itens e texturas, sujeitos à EULA do Minecraft. Não commitar esses arquivos no repositório: criar um importador que o usuário executa e que registra a versão.
- Antes de distribuir publicamente, conferir as regras de uso de marca da Mojang. Provável necessidade de nome próprio (ex.: “Baú Mestre”, “Vigia do Vale”) e aviso de produto não oficial.
- Atualizar `AGENTS.md` se algum princípio daqui mudar o que é permitido.

## 7. Distribuição

Exigir Node ≥24 e terminal afasta jogadores. Depois do MVP: instalador Windows de um clique. Avaliar Tauri contra o custo de empacotar o servidor Node; não reescrever sem um protótipo.

---

## 8. Roteiro

| Fase | Entrega | Critério para avançar |
|---|---|---|
| 0. Prova | Teste ao vivo no jogo, fixtures, métricas | Leitura funciona com o jogo em foco |
| 1. Confiança | Itens 1, 2, 3 e 5 do diagnóstico; backup | Falso positivo confiante abaixo de 1% nas fixtures |
| 2. Memória | Baús ao vivo + “Onde está?” | 10 baús reais registrados sem digitar |
| 3. Utilidade | Árvore de materiais + checklist | Uma construção real planejada do início ao fim |
| 4. Presença | Mini janela + “O que faço hoje?” + diário | Usado em 5 sessões seguidas sem voltar ao cadastro manual |
| 5. Público | Instalador, onboarding, nome, 5 testadores | Alguém instala sem ajuda |

As metas numéricas são propostas iniciais. Ajustar após a fase 0.

---

## 9. Como o agente deve trabalhar

- Ler `AGENTS.md`, `README.md` e este documento.
- Uma entrega por branch e PR. Não iniciar a próxima sem aprovação.
- Antes de codar: plano curto, arquivos afetados, riscos e como testar.
- Migrações numeradas; nunca alterar uma já distribuída.
- Toda mudança de visão computacional roda a avaliação e mostra antes/depois.
- Rodar `npm run build`, `npm test`, `npm run e2e`.
- Separar no relatório: **testado**, **testado só com dados sintéticos**, **não testado**.
- Não adicionar dependência sem justificar.

### Primeiro prompt (copiar e colar)

```text
Leia AGENTS.md, README.md e docs/BRIEFING-AGENTE.md.
Trabalhe somente na correção do estoque fantasma (diagnóstico, item 1).
Antes de alterar arquivos, me mostre o plano: comportamento dos modos
"completo" e "parcial", tratamento de reservas e posições ilegíveis,
tela de diferenças e testes. Espere minha aprovação.
Depois implemente em uma branch, rode build e testes e abra um PR
dizendo o que foi testado, o que não foi e como eu confiro no jogo.
```

### Prompt para as próximas tarefas

```text
Leia docs/BRIEFING-AGENTE.md. Próxima tarefa: [item ou seção].
Siga as regras da seção 9. Critério de pronto: [copie da tabela].
Não faça nada além disso; anote outras ideias no fim do relatório.
```

### Como passar uma ideia sua ao agente

Não precisa explicar tecnicamente. Preencha:

```text
Situação no jogo: quando eu estou...
O que me incomoda:
O que eu gostaria que acontecesse:
O que NÃO quero:

Antes de codar, me faça até 3 perguntas e proponha a versão mais simples.
```