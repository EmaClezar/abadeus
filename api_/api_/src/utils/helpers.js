class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (v) => String(v ?? '').replace(/\D/g, '');
const text = (v) => { const s = String(v ?? '').trim(); return s === '' ? null : s; };

function int(v, campo) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `O campo '${campo}' deve ser um número inteiro maior que zero`);
  return n;
}

// "YYYY-MM-DDTHH:mm[:ss]" (sem fuso) -> "YYYY-MM-DD HH:mm:ss"
function naive(v, campo) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(s) || Number.isNaN(Date.parse(s.replace(' ', 'T')))) {
    throw new HttpError(400, `O campo '${campo}' deve estar no formato YYYY-MM-DDTHH:mm (sem fuso horário)`);
  }
  const t = s.replace('T', ' ');
  return t.length === 16 ? `${t}:00` : t;
}

const ts = (v) => (v ? String(v).replace(' ', 'T').slice(0, 19) : null); // "YYYY-MM-DDTHH:mm:ss"
const hhmm = (v) => (v ? String(v).slice(0, 5) : null);
const codigo = (id) => `SGEC-${String(id).padStart(4, '0')}`;
const idFromCodigo = (c) => { const m = /^SGEC-(\d+)$/i.exec(String(c).trim()); return m ? Number(m[1]) : null; };

// Monta WHERE dinâmico com parâmetros ($1, $2...)
class Where {
  constructor() { this.parts = []; this.values = []; }
  add(sql, value) { this.values.push(value); this.parts.push(sql.replace(/\?/g, `$${this.values.length}`)); return this; }
  sql() { return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : ''; }
}

// As chaves de "data" sempre vêm de listas fixas no código (nunca direto do usuário).
function buildInsert(table, data) {
  const keys = Object.keys(data);
  return {
    sql: `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    values: keys.map((k) => data[k]),
  };
}
function buildUpdate(table, data, id, raw = {}) {
  const keys = Object.keys(data);
  const sets = keys.map((k, i) => `${k} = $${i + 1}`).concat(Object.entries(raw).map(([k, expr]) => `${k} = ${expr}`));
  return { sql: `UPDATE ${table} SET ${sets.join(', ')} WHERE id = $${keys.length + 1} RETURNING id`, values: [...keys.map((k) => data[k]), id] };
}

const PERFIS = ['ADMIN', 'GESTOR', 'SOLICITANTE', 'RECEPCAO'];
const isStaff = (u) => !!u && ['ADMIN', 'GESTOR'].includes(u.perfil);

const PG_MESSAGES = {
  usuarios_email_key: 'E-mail já cadastrado',
  usuarios_documento_key: 'CPF/CNPJ já cadastrado para outro usuário',
  empresas_cnpj_key: 'CNPJ já cadastrado',
  espacos_nome_key: 'Já existe um espaço com esse nome',
  disponibilidade_espaco_id_dia_semana_hora_inicio_hora_fim_key: 'Esta regra de disponibilidade já existe',
};

// Middleware global de erros: traduz erros do PostgreSQL em respostas HTTP claras
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido no corpo da requisição' });
  switch (err.code) {
    case '23505': return res.status(409).json({ error: PG_MESSAGES[err.constraint] || 'Registro duplicado' });
    case '23P01': return res.status(409).json({ error: 'Já existe uma reserva APROVADA para este espaço nesse horário' });
    case '23503':
      return /is not present/.test(err.detail || '')
        ? res.status(400).json({ error: 'Referência inexistente (espaço, usuário ou empresa não encontrado)' })
        : res.status(409).json({ error: 'Não é possível remover: existem registros relacionados a este item' });
    case '23514': return res.status(400).json({ error: 'Algum valor viola as regras do banco de dados' });
    case '22P02': case '22007': case '22008': case '22003': case '22001':
      return res.status(400).json({ error: 'Valor inválido em algum campo' });
    default:
      console.error(err);
      return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

module.exports = {
  HttpError, asyncHandler, EMAIL_RE, digits, text, int, naive, ts, hhmm, codigo, idFromCodigo,
  Where, buildInsert, buildUpdate, PERFIS, isStaff, errorHandler,
};
