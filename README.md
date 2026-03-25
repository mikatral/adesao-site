# Adesao Site

Sistema web para captar dados de adesao (site publico) com area interna protegida para equipe operacional/comercial.

## Stack

- Next.js 15 (App Router)
- React 19 + TypeScript
- Tailwind CSS v4
- Nodemailer (SMTP)
- xlsx
- SQLite (`better-sqlite3`) para base interna
- `bcryptjs` para hash de senha

## Modulos

### Area publica

1. Cadastro da empresa
2. Cadastro de vidas (formulario) ou envio por PDF/Excel
3. Envio para `/api/adesao`
4. Registro interno como tarefa pendente
5. E-mail liberado apenas apos validacao manual na area interna

### Area interna (`/admin`)

- Login com e-mail e senha
- Sessao autenticada por cookie httpOnly
- Logout
- Dashboard gerencial com KPIs e filtros por periodo/vendedor
- Dashboard por vendedor (vendas, CNPJs, vidas, pendencias, tempos medios)
- Relatorios principais (adesoes, tarefas, produtividade, status/origem)
- Consultas com filtros avancados e paginação
- Fila de nao atribuidas com busca e paginação
- Timeline e resumo operacional/comercial em detalhes de adesao
- CRUD de usuarios (apenas Admin)

## Perfis de acesso

- `admin`
- `comercial`
- `operacional`
- `leitura`

Permissoes base:

- Admin: gestao de usuarios + acesso total
- Comercial: acesso de leitura e painel interno
- Operacional: trata tarefas e atualiza status
- Leitura: visualizacao sem edicao

## Estrutura de banco (fase atual)

Migrations SQL em `db/migrations`.

### Tabela `usuarios`

- `id`
- `nome`
- `email` (unique)
- `senha_hash`
- `perfil`
- `slug` (unique)
- `ativo`
- `created_at`
- `updated_at`

### Tabela `sessoes`

- `id`
- `usuario_id`
- `token_hash` (unique)
- `expira_em`
- `created_at`

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run db:migrate
npm run db:seed
```

## Setup rapido local

1. Copie `.env.example` para `.env.local` e ajuste SMTP se necessario.
2. Rode as migrations:
   - `npm run db:migrate`
3. Rode o seed dos 5 usuarios:
   - `npm run db:seed`
4. Suba o projeto:
   - `npm run dev`

## Usuarios seed (padrao)

Senha padrao do seed: `SEED_DEFAULT_PASSWORD` (default: `Adesao@123`).

- `ana.admin@adesao.local` (admin)
- `carlos.comercial@adesao.local` (comercial)
- `bruna.comercial@adesao.local` (comercial)
- `otavio.operacional@adesao.local` (operacional)
- `livia.leitura@adesao.local` (leitura)

## Observacoes tecnicas

- A camada interna usa SQLite com migrations SQL em `db/migrations`.
- A inicializacao do banco aplica migrations automaticamente via `lib/internal-db.ts`.
- O login interno utiliza verificacao de senha com hash seguro (`bcryptjs`).
- O cookie de sessao e invalidado no logout e a sessao persistida e removida da tabela `sessoes`.
- O fluxo publico de adesao foi preservado.

## Checklist desta fase

- Checklist funcional e de homologacao: `docs/checklist-fase-dashboard-relatorios.md`
