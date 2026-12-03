# SGEC — Guia para executar o projeto

Este workspace contém dois projetos:

- `api_\api_`: API REST em Node.js + Express, conectada ao PostgreSQL.
- `app_\app_`: interface em Next.js, que consome a API.

Os comandos abaixo são para **Windows PowerShell** e devem ser executados a partir da pasta raiz do projeto (`abadeus`).

## Pré-requisitos

- Node.js 18.17 ou superior (recomendado: Node.js 20 LTS) e npm.
- Docker Desktop, para subir o PostgreSQL com os comandos deste guia. Como alternativa, pode-se usar uma instalação local do PostgreSQL.

Confira as versões instaladas:

```powershell
node --version
npm --version
docker --version
```

## 1. Iniciar o PostgreSQL

Com o Docker Desktop aberto, crie um volume persistente e inicie o PostgreSQL 16:

```powershell
docker volume create sgec_pgdata
docker run --name sgec-postgres `
  -e POSTGRES_USER=postgres `
  -e POSTGRES_PASSWORD=postgres `
  -e POSTGRES_DB=postgres `
  -p 5432:5432 `
  -v sgec_pgdata:/var/lib/postgresql/data `
  -d postgres:16
```

Verifique se o container está ativo e veja os logs:

```powershell
docker ps
docker logs sgec-postgres
```

Se o container já existir, não rode `docker run` novamente. Inicie o existente:

```powershell
docker start sgec-postgres
```

> O comando de inicialização da API cria o banco `sgec`, o schema e as tabelas. Ele precisa conectar ao PostgreSQL como um usuário com permissão para criar bancos e a extensão `btree_gist` (o usuário `postgres` do exemplo tem essas permissões).

## 2. Configurar e iniciar o backend

Abra um terminal PowerShell na raiz do projeto e execute:

```powershell
Set-Location .\api_\api_
Copy-Item .env.example .env
npm ci
npm run db:init
npm run dev
```

O arquivo `.env` usa estes valores locais:

```env
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sgec
JWT_SECRET=troque-este-segredo-antes-de-publicar
REQUIRE_AUTH=true
DEMO_PASSWORD=12345678
```

`DATABASE_URL` segue o formato:

```text
postgresql://USUARIO:SENHA@HOST:PORTA/NOME_DO_BANCO
```

Se o PostgreSQL local usar outro usuário, senha, host, porta ou banco, ajuste essa URL no arquivo `.env` da pasta `api_\api_`. A senha usada no exemplo é apenas para desenvolvimento; não use os valores de exemplo em produção.

`npm run db:init` cria o banco `sgec` caso não exista e instala as tabelas e dados de demonstração. Se o schema `sgec` já existir, o script não altera os dados existentes.

Com a API em execução, os endereços são:

- API: <http://localhost:3001/api>
- Swagger: <http://localhost:3001/api-docs>

Mantenha esse terminal aberto. Para encerrar o servidor, pressione `Ctrl+C`.

### Conectar ao banco e conferir as tabelas

Em outro terminal PowerShell:

```powershell
docker exec -it sgec-postgres psql -U postgres -d sgec
```

No prompt do `psql`, confira o schema e alguns registros:

```sql
\dt sgec.*
SELECT current_database();
SELECT email, perfil FROM sgec.usuarios ORDER BY id;
\q
```

Para fazer uma consulta sem abrir o prompt interativo:

```powershell
docker exec sgec-postgres psql -U postgres -d sgec -c "SELECT email, perfil FROM sgec.usuarios ORDER BY id;"
```

### Usuários para teste

Após executar `npm run db:init`, os usuários de demonstração usam a senha `12345678`:

| Perfil | E-mail |
|---|---|
| ADMIN | `admin@sgec.com.br` |
| GESTOR | `rafael@example.com` |
| SOLICITANTE | `maria@example.com` |
| RECEPCAO | `recepcao@example.com` |

### Conferir login e autenticação da API

Com a API em execução, execute no PowerShell:

```powershell
$login = Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:3001/api/auth/login `
  -ContentType "application/json" `
  -Body (@{ email = "admin@sgec.com.br"; senha = "12345678" } | ConvertTo-Json)

$login.token
```

Use o token retornado para consultar o usuário autenticado:

```powershell
Invoke-RestMethod `
  -Uri http://localhost:3001/api/auth/me `
  -Headers @{ Authorization = "Bearer $($login.token)" }
```

## 3. Configurar e iniciar o frontend

Abra **um segundo terminal PowerShell** na raiz do projeto. O frontend usa `http://localhost:3001/api` por padrão; para explicitar essa configuração, copie o exemplo:

```powershell
Set-Location .\app_\app_
Copy-Item .env.local.example .env.local
npm ci
npm run dev
```

O conteúdo padrão de `.env.local` é:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

Se a API estiver em outro endereço, altere essa URL e reinicie o frontend. A API e o PostgreSQL devem estar ativos enquanto o frontend estiver sendo usado.

Abra <http://localhost:3000> e entre com `admin@sgec.com.br` / `12345678`.

## 4. Iniciar novamente depois da configuração inicial

Depois da primeira configuração, inicie cada componente no seu próprio terminal:

**Terminal 1 — PostgreSQL:**

```powershell
docker start sgec-postgres
```

**Terminal 2 — API:**

```powershell
Set-Location .\api_\api_
npm run dev
```

**Terminal 3 — frontend:**

```powershell
Set-Location .\app_\app_
npm run dev
```

## 5. Comandos úteis

Executar o frontend em modo de produção:

```powershell
Set-Location .\app_\app_
npm run build
npm run start
```

Apagar e recriar o schema e todos os dados de demonstração:

```powershell
Set-Location .\api_\api_
npm run db:reset
```

> **Atenção:** `npm run db:reset` apaga o schema `sgec` e todos os dados armazenados nele. Use apenas quando quiser realmente reiniciar o banco.

## Solução de problemas

- **A API não conecta ao PostgreSQL:** confirme que `docker ps` mostra `sgec-postgres` em execução e confira `DATABASE_URL` no arquivo `.env` da pasta `api_\api_`.
- **A porta 5432 já está ocupada:** outro PostgreSQL pode estar rodando. Encerre-o ou mude a porta publicada do Docker e atualize a porta em `DATABASE_URL`.
- **A porta 3001 ou 3000 está ocupada:** encerre o processo que a utiliza ou altere `PORT` no backend e/ou o script de inicialização do frontend; atualize também `NEXT_PUBLIC_API_URL` se mudar a porta da API.
- **O frontend informa que não consegue conectar:** confira se a API está em `http://localhost:3001`, se `.env.local` aponta para `http://localhost:3001/api` e reinicie `npm run dev` após mudar a variável.
- **Erro de permissão em `btree_gist`:** configure `DATABASE_URL` para usar um usuário PostgreSQL com permissão para criar extensões; no exemplo, use `postgres`.
- **O container já existe:** use `docker start sgec-postgres` em vez de executar novamente o comando `docker run`.
