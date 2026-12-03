const { Pool, types } = require('pg');

// TIMESTAMP / DATE / TIME do banco não têm fuso: devolvemos o texto cru
// (ex.: "2026-12-03 09:00:00") para não haver conversão de fuso horário no Node.
types.setTypeParser(1114, (v) => v); // timestamp
types.setTypeParser(1082, (v) => v); // date
types.setTypeParser(1083, (v) => v); // time
types.setTypeParser(1700, (v) => parseFloat(v)); // numeric

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sgec',
  options: '-c search_path=sgec,public', // as tabelas ficam no schema "sgec"
});

const query = (text, params) => pool.query(text, params);

// Executa várias queries na mesma transação (COMMIT se der certo, ROLLBACK se der erro)
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function testConnection() {
  const { rows } = await pool.query('SELECT current_database() AS db');
  return rows[0].db;
}

module.exports = { pool, query, tx, testConnection };
