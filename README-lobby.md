# Penalty Lobby — desenvolvimento (não publicado)

Servidor de testes sem dependências npm externas. Requer Node.js 22.13+ (SQLite integrado).
Execute `npm test` e `npm start`; abra http://127.0.0.1:8787 no computador que executa o servidor. Não abra lobby.html diretamente como arquivo.
A imagem usa o asset existente do repositório. O site público continua na branch main.

## O que está implementado
- Contas com nomes de usuário únicos (ignorando maiúsculas), senha exclusiva e recuperação por código aleatório de uso único, sem e-mail.
- Senhas derivadas com scrypt e sal independente; códigos e tokens de sessão armazenados apenas como hashes. Cookies HttpOnly, SameSite=Strict, Secure em HTTPS. Sessão expira em 14 dias.
- SQLite guarda contas, carteira, tentativas e gravações privadas por conta. Senha ou código de recuperação nunca são enviados para o GitHub.
- Desafios com resposta escolhida no servidor, reset às 13h de Lisboa, quinta-feira 2 gemas por vitória. O servidor credita uma recompensa por conta, modo e dia, em transação SQLite. O relógio ou armazenamento local do cliente não controlam o saldo.
- API de gravação do Penalty Hero com versão otimista e isolamento por conta. A carteira não aceita alterações provenientes de um save do navegador.
- Testes de autenticação, recuperação, persistência, adversidade, recompensas e integração HTTP.

## Execução local e hospedagem
O banco fica por padrão em `private-data/lobby.sqlite` (ignorado pelo Git). Não versionar, publicar ou servir o banco nem arquivos WAL/SHM. Use backup SQLite consistente, armazenamento persistente e permissões restritas. Em produção configure `PUBLIC_ORIGIN=https://SEU-DOMINIO`, `HOST`, `PORT` e `LOBBY_DB` no servidor atrás de um proxy HTTPS confiável. O código limita tentativas e concorrência de login; se o servidor estiver atrás de um proxy, configure limitação de requisições real no ingresso confiável (o aplicativo não confia em cabeçalhos de IP enviados pelo cliente). Antes de publicar, testar no host real e revisar autenticação, backups e política de dados. Não usar contas reais nesta fase.

GitHub Pages serve somente arquivos estáticos e não executa o servidor Node nem armazena SQLite. Hospedagem pública **não** configurada nesta branch; nenhuma cobrança ou serviço externo foi contratado.

## Ainda por integrar
O Penalty Hero v4 aprovado é uma versão específica de teste: força nível 100, saldo de moedas/gemas de teste e injeta três baús iniciais. O core embutido só credita moedas nos baús normais; as recompensas especiais de ouro/épico são acionadas pelo código de teste. Precisamos limpar esses atalhos, implementar a distribuição real de baús, controlar todas as compras e recompensas de gemas pelo servidor, vincular a gravação ao jogo e testar. Até lá o botão Penalty Hero permanece desativado nesta página de desenvolvimento. O saldo dos desafios está pronto, mas ainda não é utilizável pelo jogo.

O catálogo de futebol é uma seleção editorial fixa, não atualizada em tempo real. Localização completa das sete línguas e idade dos jogadores ficam para revisão posterior.
