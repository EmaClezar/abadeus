# APP – SGEC (Next.js)

Front-end do **Sistema de Gestão de Espaços Compartilhados** (React + Next.js, Pages Router),
ligado à API Node + PostgreSQL (pasta `api_`).

## Como rodar
1. Deixe a **API rodando** em http://localhost:3001 (veja o README da `api_`).
2. `npm install`
3. (opcional) copie `.env.local.example` para `.env.local` se a API estiver em outro endereço.
4. `npm run dev` → http://localhost:3000

Login de teste: `admin@sgec.com.br` / `12345678` (veja os outros perfis no README da API).

## Telas
- **Todos:** catálogo, agenda (mês/semana/dia), nova reserva, meus agendamentos
- **Admin/Gestor:** aprovações, espaços e regras (CRUD + disponibilidade semanal), usuários (CRUD), relatórios
- **Recepção:** check-in / check-out
O menu lateral mostra só o que cada perfil pode usar.

## Como o front fala com a API
`src/services/api.js` mantém o jeito `api.get/post/put/delete('/spaces')` e encaminha cada recurso para
`src/services/modules/*Service.js`, que traduz os dados do banco (português: `nome`, `capacidade`, `inicio`…)
para o formato das telas (`name`, `capacity`, `date/start`…). O token JWT fica na sessão e vai em todas as requisições.
Se o token expirar, a tela volta para o login.
