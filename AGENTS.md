# Regras do projeto

- Respeite o uso externo. Não conecte bots, clientes ou comandos ao Realm. Não leia nem modifique a instalação do jogo. Experimentos em mundos de teste exigem autorização específica.
- Mantenha a API em 127.0.0.1. Nenhuma rota recebe caminhos de usuário. Registros manuais nunca devem ser registrados como OCR.
- Atualize contratos em packages/core e valide as invariantes tanto pela API como pelo MCP. Preserve bancos existentes. Acrescente migrações numeradas e testes em vez de alterar uma migração já distribuída.
- Use TypeScript sem sintaxe que exija transformação no backend. Mantenha extensões .ts nos imports usados por Node.
- Execute npm.cmd run build, npm.cmd test e npm.cmd run e2e. Use bancos descartáveis nos testes. Não registre data, credenciais, node_modules ou dist no Git.
- Não publique o código ou os dados sem autorização.
