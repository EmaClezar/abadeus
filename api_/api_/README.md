# API – SGEC (Node + Express + PostgreSQL)

Back-end do **Sistema de Gestão de Espaços Compartilhados**. Usa o banco do `SGEC_banco.sql`
(schema `sgec`), com login JWT e documentação Swagger.

## Como rodar
1. Tenha o **PostgreSQL** rodando. Sem instalar nada, com Docker:
   `docker run --name sgec-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16`
2. `npm install`
3. Copie `.env.example` para `.env` e confira o `DATABASE_URL` (usuário, senha e porta do seu Postgres).
4. `npm run db:init` → cria o banco `sgec` (se não existir), as tabelas, os dados de exemplo e as senhas de teste.
5. `npm run dev` → API em http://localhost:3001 · Swagger em http://localhost:3001/api-docs

`npm run db:reset` apaga o schema `sgec` e recria tudo do zero (**perde os dados**).

## Usuários de exemplo (senha `12345678`)
| Perfil | E-mail |
|---|---|
| ADMIN | admin@sgec.com.br |
| GESTOR | rafael@example.com |
| SOLICITANTE | maria@example.com |
| RECEPCAO | recepcao@example.com |

## Rotas (prefixo `/api`)
| Recurso | Rota | Tabela |
|---|---|---|
| Login / cadastro | `POST /auth/login`, `POST /auth/register`, `GET /auth/me` | usuarios, empresas |
| Usuários | `/usuarios` | usuarios |
| Empresas | `/empresas` | empresas |
| Espaços (com equipamentos) | `/espacos` | espacos, recursos, espaco_recursos |
| Disponibilidade semanal | `/disponibilidade` | disponibilidade |
| Reservas (+ `/reservas/:id/historico`) | `/reservas` | reservas, historico_reservas |
| Check-in / check-out | `/checkins` | checkins (tabela extra) |
| Indicadores | `/stats` | – |

Cada recurso tem `GET /`, `GET /:id`, `POST /`, `PUT /:id` (parcial) e `DELETE /:id`, com filtros por nome/data/status.
Datas de reserva são **sem fuso**: `2026-12-03T09:00:00`.

## Regras de negócio
- **Perfis:** ADMIN/GESTOR administram tudo; SOLICITANTE cria e cancela as próprias reservas (vê horários ocupados, mas não os dados das reservas dos outros); RECEPCAO faz check-in/out.
- **Reserva:** espaço ativo, capacidade, data futura, dentro da **disponibilidade semanal** e sem conflito com reserva **APROVADA** (o banco também garante isso com `EXCLUDE`). Pendentes podem coexistir.
- **Status:** PENDENTE → APROVADA/RECUSADA/CANCELADA; APROVADA → CANCELADA. Recusar exige justificativa. Tudo vai para `historico_reservas`.
- **Check-in:** só reservas aprovadas, no dia da reserva (tabela extra em `database/extras.sql`, sem alterar o script original).

> `REQUIRE_AUTH=false` no `.env` desliga o login (só para testar no Swagger). Troque o `JWT_SECRET` antes de publicar.
