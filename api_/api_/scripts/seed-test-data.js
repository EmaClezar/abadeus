require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function main() {
  const url = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sgec';
  const client = new Client({ connectionString: url });
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'test-data.sql'), 'utf8');

  await client.connect();
  await client.query(sql);
  await client.end();

  console.log('Dados de teste criados com sucesso.');
  console.log('Usuarios de teste: senha 12345678');
}

main().catch((err) => {
  console.error('Erro ao criar dados de teste:', err.message);
  process.exit(1);
});
