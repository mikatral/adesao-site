# Adesao Site

Sistema para captacao e tratamento de adesoes com:
- area publica para envio de dados da empresa e vidas;
- area interna (`/admin`) para operacao comercial e operacional;
- visao gerencial com dashboards e relatorios.

## Stack

- Next.js 15 (App Router)
- React 19 + TypeScript
- Tailwind CSS v4
- SQLite (`better-sqlite3`)
- Nodemailer (SMTP)
- `xlsx`
- `bcryptjs`

## Modulos do sistema

### Area publica

1. Cadastro da empresa
2. Cadastro de vidas (formulario)
3. Upload de anexos (PDF/Excel)
4. Envio para `/api/adesao`
5. Geracao de tarefa pendente para a area interna

### Area interna (`/admin`)

- Login e sessao por cookie httpOnly
- Dashboard geral com KPIs e filtros
- Dashboard por vendedor
- Relatorios:
  - adesoes
  - tarefas
  - produtividade por periodo
- Fila To Do (nao atribuidas)
- Fluxo de assumir, tratar e concluir adesao
- Detalhes com timeline e resumo comercial/operacional
- CRUD de usuarios (somente `admin`)

## Indicadores disponiveis

- Total de adesoes
- Total por periodo
- Total por status
- Total nao atribuidas
- Vendas por vendedor
- CNPJs por vendedor
- Vidas por vendedor
- Tempo medio para assumir venda
- Tempo medio para concluir adesao
- Tarefas pendentes por usuario
- Concluidas no dia, semana, mes e ano

## Perfis e acesso

- `admin`: acesso total e gestao de usuarios
- `comercial`: foco na carteira e acompanhamento comercial
- `operacional`: foco no tratamento de tarefas/adesoes
- `leitura`: consulta sem edicao

## Banco interno

As migrations SQL ficam em `db/migrations`.

Tabelas principais desta fase:
- `usuarios`
- `sessoes`
- `adesoes`
- `tasks`
- `audit_logs`

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run db:migrate
npm run db:seed
```

## Setup local rapido

1. Copie `.env.example` para `.env.local`.
2. Ajuste variaveis SMTP e regras de negocio.
3. Rode migrations:
```bash
npm run db:migrate
```
4. Rode seed de usuarios:
```bash
npm run db:seed
```
5. Suba o projeto:
```bash
npm run dev
```

## Usuarios padrao (seed)

A senha padrao vem de `SEED_DEFAULT_PASSWORD`.
Fallback padrao: `Adesao@123`.

- `ana.admin@adesao.local` (`admin`)
- `carlos.comercial@adesao.local` (`comercial`)
- `bruna.comercial@adesao.local` (`comercial`)
- `otavio.operacional@adesao.local` (`operacional`)
- `livia.leitura@adesao.local` (`leitura`)

## Operacao e auditoria

- Alteracoes importantes sao registradas em auditoria.
- Mantem separacao de origem da adesao.
- Mantem clareza de quem criou, vendeu e tratou cada registro.
- Fluxo publico nao dispara conclusao automatica sem validacao interna.

## Documentacao de apoio

- Checklist funcional/homologacao:
  - `docs/checklist-fase-dashboard-relatorios.md`
