# Guia para análise do projeto

## Para quem estamos construindo

O jogador usa Minecraft for Windows (Bedrock) e participa de um Realm de terceiros. Quer saber quais materiais tem, onde guardou cada um e o que falta para sua próxima construção. O objetivo é reduzir a digitação durante o jogo e manter o jogador no controle do estoque registrado.

## Como a experiência deve funcionar

1. O jogador abre o painel local e compartilha a janela do Bedrock. Ao abrir a mochila, vê uma prévia das pilhas. O navegador processa os pixels e espera duas leituras consistentes antes de atualizar a prévia.
2. O jogador confere nomes, quantidades e destino. Apenas a confirmação grava a revisão. A captura pode conter uma fração do estoque. A soma das pilhas de um mesmo item precisa corresponder ao total que se deseja registrar naquele local.
3. Para um baú próprio, o jogador escolhe o baú cadastrado e fornece a captura. A propriedade do baú depende de confirmação humana. Identificar um baú na tela não estabelece quem é o dono.
4. Com estoque e reservas atualizados, o jogador compara a demanda de projetos e objetivos com os materiais disponíveis. O painel também funciona com o jogo fechado.

## Onde começar a revisão

| Pergunta | Código ou documento |
| --- | --- |
| Como executar e experimentar com dados de exemplo? | [README](../README.md) |
| Onde a janela é capturada, lida e descartada? | [Live.tsx](../apps/dashboard/Live.tsx) e [packages/vision](../packages/vision) |
| Como uma sugestão vira registro confirmado? | [Capture.tsx](../apps/dashboard/Capture.tsx), [contratos](../packages/core/schema.ts) e [persistência](../packages/database/store.ts) |
| Como o estoque e as reservas afetam o planejamento? | [Cálculo de estoque](../packages/inventory/stock.ts) e [planejamento](../packages/architect/plan.ts) |
| Quais são os limites de acesso dos agentes? | [Segurança](SECURITY.md), [integrações](INTEGRATIONS.md) e [regras de contribuição](../AGENTS.md) |
| Que evidência já existe? | [Validação por versão](VALIDATION.md) e [fluxos de interface](../tests/dashboard.spec.ts) |

## Ponto de partida da próxima fase

Na versão 1.2.2, uma amostra real de mochila do Realm apresentou 26 posições ocupadas e 10 vazias. Após a calibração, o leitor sugeriu 24 nomes e leu as 17 quantidades impressas. A reprodução local exercitou a prévia e a revisão. Essa amostra também orientou o ajuste do algoritmo, portanto ainda precisamos de capturas independentes para medir precisão.

O próximo teste é o compartilhamento contínuo da janela real. Com o jogador no Realm e a permissão do navegador concedida, observar o painel ao abrir, fechar e reabrir a mochila. Registrar se o horário da leitura muda, se o painel volta à espera e se o estoque permanece intacto antes da confirmação. O último teste parou no seletor de janela do Chrome. Não há resultado confirmado dessa etapa.

## O que pedir ao agente revisor

Analise primeiro a confiabilidade da leitura e o risco de sobrescrever totais com uma captura parcial. Examine o comportamento com ponteiro, brilho, escala, texturas, nomes ambíguos e janela em segundo plano. Diferencie falhas demonstradas de hipóteses. Para cada prioridade, indique o arquivo relevante, o impacto para o jogador e uma forma curta de conferir a correção.

Em seguida, avalie backup e restauração, planejamento de materiais e integrações futuras conforme o [roadmap](ROADMAP.md). Proponha três próximos passos em ordem, com critérios de conclusão. Faça a análise com o código, o perfil de exemplo e bancos descartáveis. A interação com o Realm acontece pelo cliente oficial do jogador. O Companion opera localmente e depende da revisão humana para gravar leituras.
