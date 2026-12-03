# Sprint Manager

Aplicação para planejar sprints, cadastrar desenvolvedores e distribuir tasks com estimativas de horas.

## Stack
- Next.js + TypeScript
- CSS responsivo sem dependência de UI pesada
- GitHub Contents API como persistência JSON

## Configuração local
1. Instale Node.js 20.9+.
2. Copie `.env.example` para `.env.local`.
3. Crie um Fine-grained Personal Access Token do GitHub com acesso **Contents: Read and write** somente ao repositório `anacquesta/tasks-planner`.
4. Configure `GITHUB_TOKEN` no `.env.local`.
5. Execute `npm install` e `npm run dev`.

## Deploy na Vercel
Importe o repositório e configure as variáveis:
- `GITHUB_TOKEN`: token privado com Contents read/write
- `GITHUB_OWNER`: `anacquesta`
- `GITHUB_REPO`: `tasks-planner`
- `GITHUB_BRANCH`: `main`

A API executa as gravações no servidor; o token nunca é enviado ao navegador.

## Importante sobre acesso público
A aplicação está sem autenticação conforme solicitado. Isso significa que qualquer visitante que descobrir a URL poderá alterar os dados. Para um ambiente de equipe, recomendamos adicionar autenticação ou uma chave de edição antes de compartilhar amplamente. O endpoint também usa SHA do arquivo para detectar gravações concorrentes; se houver conflito, a pessoa deve atualizar e repetir a ação.

## Dados
As sprints são armazenadas em `data/sprints.json`. O histórico de commits do GitHub permite recuperar versões anteriores.
