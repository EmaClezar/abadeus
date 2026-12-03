// Cria o banco (se não existir), executa o SGEC_banco.sql + extras.sql e define a senha dos usuários de exemplo.
//   npm run db:init    -> primeira vez (não mexe se o schema "sgec" já existir)
//   npm run db:reset   -> apaga o schema "sgec" e recria tudo do zero (PERDE OS DADOS)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

const reset = process.argv.includes('--reset');
const url = new URL(process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sgec');
const dbName = decodeURIComponent(url.pathname.slice(1)) || 'sgec';
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'database', f), 'utf8');

async function ensureDatabase() {
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Nome de banco inválido: ${dbName}`);
  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!exists.rowCount) {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Banco "${dbName}" criado.`);
  }
  await admin.end();
}

async function main() {
  await ensureDatabase();
  const client = new Client({ connectionString: url.toString() });
  await client.connect();

  const has = await client.query("SELECT 1 FROM information_schema.schemata WHERE schema_name = 'sgec'");
  if (has.rowCount && !reset) {
    console.log('O schema "sgec" já existe — nada foi alterado.');
    console.log('Para recriar do zero (apaga os dados), rode: npm run db:reset');
    await client.end();
    return;
  }
  if (has.rowCount && reset) {
    await client.query('DROP SCHEMA sgec CASCADE');
    console.log('Schema "sgec" removido.');
  }

  await client.query(read('SGEC_banco.sql'));
  await client.query(read('extras.sql'));
  console.log('Tabelas e dados de exemplo criados.');

  // O script original traz "HASH_DE_EXEMPLO": troca por uma senha real para dar para fazer login
  const senha = process.env.DEMO_PASSWORD || '12345678';
  const hash = bcrypt.hashSync(senha, 10);
  await client.query("UPDATE sgec.usuarios SET senha_hash = $1 WHERE senha_hash LIKE 'HASH_DE_EXEMPLO%'", [hash]);

  console.log(`\nUsuários de exemplo (senha: ${senha})`);
  const { rows } = await client.query('SELECT email, perfil FROM sgec.usuarios ORDER BY id');
  rows.forEach((u) => console.log(`  ${u.perfil.padEnd(12)} ${u.email}`));
  await client.end();
}

main().catch((err) => {
  console.error('\nErro ao preparar o banco:', err.message);
  if (/btree_gist/.test(err.message)) console.error('Dica: o usuário do banco precisa de permissão para criar extensões (use o usuário "postgres").');
  process.exit(1);
});
