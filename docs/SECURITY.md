# Segurança e privacidade

## Fronteiras

- O processo HTTP escuta somente em 127.0.0.1. Host e Origin são comparados com a porta configurada. Requisições de outro site são recusadas. Não há CORS aberto, autenticação Microsoft, telemetria ou tokens.
- O navegador carrega imagens, fontes e scripts do mesmo servidor. A política de conteúdo restringe conexões à própria origem e bloqueia enquadramento. Os arquivos publicados são a página inicial e ativos de tipos conhecidos enumerados pelo servidor no início.
- As escritas aceitam somente JSON até 128 KiB. Arquivos, imagens e multipart não são aceitos. A captura PNG/JPEG é analisada no navegador. A política de imagens permite URLs locais blob e data para a prévia. Somente o comando de revisão com confirmação explícita grava origem Imagem. O JSON contém o destino, posições, dados revisados e, se autorizado, 40 valores de cor quantizados por pilha. Esses resumos visuais também devem ser tratados como privados. A API verifica o campo de confirmação, mas não autentica o operador.
- Zod limita campos, números e formatos. SQL usa parâmetros para valores e identificadores internos fixos para tabelas e colunas. Um erro inesperado não devolve pilha ao cliente. O log guarda alterações aceitas no próprio SQLite.
- Não há bot, WebSocket, cliente do jogo, leitura de arquivos de Minecraft, instalação de pacotes do jogo, alteração de mundo ou operação no Realm.

## Limitações

O uso é individual. Outro programa local com acesso à máquina pode consultar e alterar o banco. O caminho de armazenamento é visível no diagnóstico e o SQLite não é cifrado pelo aplicativo. Não use em máquina compartilhada sem isolamento de usuário. Nunca publique a porta via proxy ou túnel. Não salve credenciais em nomes, descrições ou coordenadas.

A exclusão de um registro não apaga referências anteriores no histórico, que pode conter nomes e quantidades. O painel mostra até 50 atividades. O banco não possui retenção automática nem restauração embutida. Faça uma cópia com os processos encerrados antes de atualizar.

O MCP é iniciado separadamente. Mesmo em leitura um cliente pode encaminhar os registros ao modelo que utiliza. Revise o cliente e as permissões antes de conectá-lo. A flag de escrita permite alterar o banco pessoal. Nenhum servidor de terceiros está configurado. O instalador npm requer rede para baixar dependências. O aplicativo em execução não depende dela.
