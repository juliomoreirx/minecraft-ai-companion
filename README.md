# Minecraft AI Companion · Fase 2

Aplicação local independente para planejar construções, organizar baús e acompanhar objetivos de sobrevivência no Bedrock. Funciona com o jogo fechado. Você pode digitar os registros ou revisar sugestões de uma captura. A recomendação de objetivo usa prioridade e dependências.

![Visão geral com o perfil de demonstração](docs/dashboard.png)

[Objetivo do projeto, estado atual e roteiro para o agente revisor](docs/GUIA-DE-REVISAO.md)

## Abrir no Windows

Com Node.js e npm instalados, execute **Iniciar.cmd** na pasta do projeto e acesse [o painel local](http://127.0.0.1:4317). Mantenha o terminal aberto. Para encerrar, use Ctrl+C no terminal que iniciou o servidor. Se o painel já estiver respondendo, basta abrir o link.

Na primeira visita, o perfil **Dados de exemplo** contém um cenário editável. Selecione **Meus dados** no topo para começar um cadastro pessoal vazio, com uma mochila padrão. A preferência fica no navegador. O nome do mundo é só um rótulo local editável em Configurações.

1. Em **Inventário**, crie um baú, informe a localização e registre seus itens. Use IDs como `minecraft:stone`. Uma linha representa a quantidade total de um ID naquele local, incluindo a reserva.
2. Em **Construções**, crie um projeto, informe X, Y, Z, estilo, materiais pelo mesmo ID e etapas. Marque etapas para calcular o progresso. A lista de materiais mostra faltas para o projeto isolado.
3. Em **Inventário → Balanço de materiais**, confira a demanda conjunta de projetos e objetivos em aberto. Concluir um plano retira essa demanda do balanço. Atualize o estoque manualmente após gastar itens.
4. Em **Sobrevivência**, crie objetivos com pelo menos uma tarefa. Use a categoria Fazenda para plantações. Selecione pré-requisitos antes de começar. Registre armaduras, ferramentas e equipamentos na aba Equipamentos. A aba Receitas e dicas distingue receitas confirmadas de sugestões.
5. Use o botão de atualização do topo após mudanças em outra aba ou via MCP. O sistema rejeita edições feitas sobre uma revisão antiga.

## Mochila ao vivo

Em **Inventário → Conectar janela**, selecione a janela do Minecraft for Windows. Abra a mochila no jogo com a interface clássica. Deixe a grade de 9 × 3 e a barra rápida visíveis por alguns segundos. Afaste o ponteiro das posições para não encobrir os itens. O navegador solicita autorização a cada nova sessão. Se o navegador integrado não oferecer compartilhamento, abra [Inventário](http://127.0.0.1:4317/#inventario) no Edge ou Chrome.

A leitura tenta reconhecer a grade aproximadamente a cada 750 ms. Duas observações consistentes atualizam a prévia. O horário identifica a leitura mais recente. A captura não vê conteúdos ocultos e pode parar quando a janela está minimizada ou em segundo plano. Layouts diferentes, pacotes de textura e interfaces sobrepostas podem impedir ou confundir a detecção. O filtro descarta grades adicionais alinhadas acima da mochila para evitar baús. Ele não determina propriedade.

**Revisar mochila** abre uma cópia para conferência. O destino é sempre a mochila, e a gravação segue a confirmação manual. Usar **Parar**, sair da página, trocar de perfil ou encerrar o compartilhamento encerra o vídeo. Use **Ler captura** para baús próprios ou ajustes manuais.

## Leitura de capturas

1. Em **Inventário → Ler captura**, selecione a mochila ou um baú previamente cadastrado. Selecione a grade correspondente. Cole com Ctrl+V, arraste ou escolha PNG/JPEG de até 12 MB e 16 MP.
2. Alinhe a grade sobre **uma área por vez**. Para corrigir o encaixe, arraste a grade e o canto inferior direito ou ajuste os campos numéricos. Prefira a interface clássica sem texto sobre os itens.
3. Clique em **Ler itens**. Inclua posições ignoradas ou remova falsos positivos clicando nas miniaturas. Confira os IDs, categorias e quantidades. Informe 1 quando houver uma unidade sem número visível.
4. Escolha **Parcial** (padrão) para substituir apenas os totais dos itens incluídos. Some todas as pilhas de cada item no local. Use **Completo** somente se a grade mostrar toda a mochila com barra rápida ou todo o baú próprio, inclusive quando estiver vazio. Confira o tamanho do baú e cada posição. Corrija pilhas incompletas e refaça capturas encobertas. Em **Revisar totais**, confira as diferenças e os itens marcados para zerar. Uma reserva acima do novo saldo bloqueia a gravação inteira.
5. Opcionalmente, marque **Lembrar estes ícones** para guardar referências de cores. Confirme os valores e clique em **Confirmar e salvar**. Fechar antes dessa ação descarta a revisão.

O leitor reconhece dígitos e sugere 38 tipos de item sem nenhuma importação. **Reconhecido** indica uma referência local próxima e distinta, um ícone oficial próximo e distinto (quando importado) ou um padrão forte de flor com caule. Em **Dúvida**, escolha a sugestão ou uma alternativa. Para **Desconhecido**, preencha o ID e o nome. Confira a quantidade separadamente. A prévia ao vivo soma apenas itens reconhecidos com quantidade. Veja [como avaliar o leitor](tests/fixtures/frames/README.md). Para alguns itens que não se empilham, como uma picareta de diamante, a revisão sinaliza quando o leitor deduziu uma unidade pelo tipo. Para os demais, confirme a quantidade se o número estiver ausente. Texturas personalizadas, itens parecidos, brilho, escala e compressão podem induzir erros. É possível cadastrar outros IDs manualmente e lembrar suas referências. As capturas não saem do navegador.

### Catálogo oficial opcional (Bedrock)

Para ampliar o reconhecimento e os nomes em português usando a versão fixada `v1.26.70.3` de `Mojang/bedrock-samples` (sem versionar arquivos da Mojang no Git), execute:

```powershell
npm.cmd run import:bedrock
```

O importador baixa o pacote, valida o SHA-256 fixado, extrai apenas metadados (`pt_BR`) e descritores visuais compactos para `data/catalog/bedrock-catalog.json` (pasta ignorada pelo Git) e descarta as texturas. Referências locais do jogador têm prioridade máxima; sem o arquivo, o aplicativo funciona normalmente com os 38 itens embutidos.

## Instalação reproduzível

Ambiente testado com Node 26.7.0 e npm 11.19.0. Requer Node ≥24.12 com suporte nativo a TypeScript e SQLite. Execute na raiz do projeto em PowerShell. A instalação usa o registro npm. A execução do painel dispensa internet.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Repita o build após editar a interface. A porta padrão é 4317. Se estiver ocupada, defina `$env:COMPANION_PORT = '4318'` antes de iniciar e acesse a porta correspondente. Não exponha a porta à rede.

```powershell
npm.cmd test
npm.cmd run e2e
$env:BROWSER_CHANNEL = 'msedge'
npm.cmd run e2e
```

Playwright usa Chrome instalado por padrão, ou Edge com a variável acima. A suíte usa a porta 4328 e exige o build. Os testes não usam seu banco pessoal.

## Dados e documentação

Cada perfil tem um arquivo SQLite separado, `data/local.sqlite` e `data/demo.sqlite`. O aplicativo cria os dois na primeira inicialização. Para backup, encerre a API e o MCP e copie a pasta data inteira para um local privado. Verifique o caminho ativo em Configurações. A pasta não é versionada.

- [Briefing do produto e prioridades](docs/BRIEFING-AGENTE.md)
- [Arquitetura, API e formato intermediário](docs/ARCHITECTURE.md)
- [MCP, Creator Tools e Buildmatica](docs/INTEGRATIONS.md)
- [Limites e segurança](docs/SECURITY.md)
- [Próximas etapas](docs/ROADMAP.md)
- [Auditoria e validação](docs/VALIDATION.md) · [Tela móvel](docs/mobile.png)

Sem geração por modelo, importação de mundos ou exportação Bedrock nesta versão. A ilustração do vale é original e decorativa. Não representa uma captura do seu mundo.

