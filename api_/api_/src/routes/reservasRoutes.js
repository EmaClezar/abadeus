const express = require('express');
const { query, tx } = require('../db/db');
const { staff } = require('../middleware/auth');
const {
  asyncHandler, HttpError, int, text, naive, ts, codigo, Where, buildInsert, buildUpdate, isStaff,
} = require('../utils/helpers');

const router = express.Router();
const STATUS = ['PENDENTE', 'APROVADA', 'RECUSADA', 'CANCELADA'];
// Quem pode ir para onde (RECUSADA e CANCELADA são finais)
const TRANSITIONS = { PENDENTE: ['APROVADA', 'RECUSADA', 'CANCELADA'], APROVADA: ['CANCELADA'], RECUSADA: [], CANCELADA: [] };

const BASE = `
  SELECT r.*, e.nome AS espaco_nome, u.nome AS solicitante_nome, u.email AS solicitante_email,
         COALESCE(emp.nome_fantasia, emp.razao_social) AS empresa_nome
  FROM reservas r
  JOIN espacos e ON e.id = r.espaco_id
  JOIN usuarios u ON u.id = r.solicitante_id
  LEFT JOIN empresas emp ON emp.id = r.empresa_id`;

// Solicitantes veem que o horário está ocupado, mas não os dados das reservas dos outros
function serialize(r, user) {
  const hide = user && user.perfil === 'SOLICITANTE' && r.solicitante_id !== user.id;
  const priv = (v) => (hide ? null : v);
  return {
    id: r.id,
    codigo: codigo(r.id),
    espaco_id: r.espaco_id,
    espaco_nome: r.espaco_nome,
    solicitante_id: r.solicitante_id,
    solicitante_nome: priv(r.solicitante_nome),
    solicitante_email: priv(r.solicitante_email),
    empresa_id: priv(r.empresa_id),
    empresa_nome: priv(r.empresa_nome),
    inicio: ts(r.inicio),
    fim: ts(r.fim),
    quantidade_pessoas: r.quantidade_pessoas,
    finalidade: priv(r.finalidade),
    observacoes: priv(r.observacoes),
    status: r.status,
    justificativa: priv(r.justificativa),
    decidido_por: r.decidido_por,
    decidido_em: ts(r.decidido_em),
    criado_em: ts(r.criado_em),
  };
}

async function assertNoConflict(c, espacoId, inicio, fim, ignoreId) {
  const r = await c.query(
    `SELECT 1 FROM reservas
     WHERE espaco_id = $1 AND status = 'APROVADA' AND id <> $2
       AND inicio < $4::timestamp AND fim > $3::timestamp LIMIT 1`,
    [espacoId, ignoreId || 0, inicio, fim]);
  if (r.rowCount) throw new HttpError(409, 'Já existe uma reserva APROVADA para este espaço nesse horário');
}

// Regras de negócio de uma reserva (espaço, capacidade, data, disponibilidade semanal e conflito)
async function validateSlot(c, { espacoId, inicio, fim, quantidade, ignoreId }) {
  if (fim <= inicio) throw new HttpError(400, "O campo 'fim' deve ser posterior a 'inicio'");
  if (inicio.slice(0, 10) !== fim.slice(0, 10)) throw new HttpError(400, 'A reserva deve começar e terminar no mesmo dia');

  const esp = (await c.query('SELECT ativo, capacidade FROM espacos WHERE id = $1', [espacoId])).rows[0];
  if (!esp) throw new HttpError(400, 'Espaço não encontrado');
  if (!esp.ativo) throw new HttpError(400, 'Este espaço está inativo');
  if (quantidade > esp.capacidade) throw new HttpError(400, `Capacidade máxima do espaço: ${esp.capacidade} pessoas`);

  const past = (await c.query('SELECT $1::timestamp::date < CURRENT_DATE AS passado', [inicio])).rows[0].passado;
  if (past) throw new HttpError(400, 'Não é possível reservar em uma data que já passou');

  const disp = await c.query(
    `SELECT 1 FROM disponibilidade
     WHERE espaco_id = $1 AND dia_semana = EXTRACT(DOW FROM $2::timestamp)::int
       AND hora_inicio <= $2::timestamp::time AND hora_fim >= $3::timestamp::time LIMIT 1`,
    [espacoId, inicio, fim]);
  if (!disp.rowCount) throw new HttpError(400, 'O espaço não está disponível nesse dia e horário (veja a disponibilidade semanal)');

  await assertNoConflict(c, espacoId, inicio, fim, ignoreId);
}

const addHistory = (c, reservaId, anterior, novo, usuarioId, justificativa) =>
  c.query(
    'INSERT INTO historico_reservas (reserva_id, status_anterior, status_novo, usuario_id, justificativa) VALUES ($1, $2, $3, $4, $5)',
    [reservaId, anterior, novo, usuarioId, justificativa || null]);

function cleanFinalidade(v) {
  const f = text(v);
  if (!f) throw new HttpError(400, "O campo 'finalidade' é obrigatório");
  if (f.length > 200) throw new HttpError(400, "O campo 'finalidade' aceita no máximo 200 caracteres");
  return f;
}

/**
 * @swagger
 * tags:
 *   name: Reservas
 *   description: Solicitações e reservas de espaços
 * components:
 *   schemas:
 *     Reserva:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         codigo: { type: string, example: SGEC-0001, description: Código usado no check-in }
 *         espaco_id: { type: integer }
 *         espaco_nome: { type: string }
 *         solicitante_id: { type: integer }
 *         solicitante_nome: { type: string, nullable: true }
 *         solicitante_email: { type: string, nullable: true }
 *         empresa_id: { type: integer, nullable: true }
 *         empresa_nome: { type: string, nullable: true }
 *         inicio: { type: string, example: "2026-12-03T09:00:00", description: Data/hora local, sem fuso }
 *         fim: { type: string, example: "2026-12-03T10:30:00" }
 *         quantidade_pessoas: { type: integer, example: 6 }
 *         finalidade: { type: string, nullable: true }
 *         observacoes: { type: string, nullable: true }
 *         status: { type: string, enum: [PENDENTE, APROVADA, RECUSADA, CANCELADA] }
 *         justificativa: { type: string, nullable: true }
 *         decidido_por: { type: integer, nullable: true }
 *         decidido_em: { type: string, nullable: true }
 *         criado_em: { type: string }
 *     ReservaInput:
 *       type: object
 *       required: [espaco_id, inicio, fim, finalidade]
 *       properties:
 *         espaco_id: { type: integer, example: 2 }
 *         solicitante_id: { type: integer, description: "Só ADMIN/GESTOR podem informar; senão usa o usuário logado" }
 *         inicio: { type: string, example: "2026-12-03T09:00:00" }
 *         fim: { type: string, example: "2026-12-03T10:30:00" }
 *         quantidade_pessoas: { type: integer, default: 1, example: 6 }
 *         finalidade: { type: string, maxLength: 200, example: Reunião de alinhamento }
 *         observacoes: { type: string }
 *     ReservaUpdate:
 *       type: object
 *       description: Todos os campos são opcionais (atualização parcial)
 *       properties:
 *         status: { type: string, enum: [PENDENTE, APROVADA, RECUSADA, CANCELADA] }
 *         justificativa: { type: string, description: Obrigatória ao RECUSAR }
 *         espaco_id: { type: integer }
 *         inicio: { type: string }
 *         fim: { type: string }
 *         quantidade_pessoas: { type: integer }
 *         finalidade: { type: string }
 *         observacoes: { type: string }
 * /reservas:
 *   get:
 *     summary: Lista reservas com filtros opcionais
 *     description: Solicitantes veem os horários ocupados, mas os dados pessoais das reservas de outras pessoas vêm ocultos.
 *     tags: [Reservas]
 *     parameters:
 *       - { in: query, name: espaco_id, schema: { type: integer } }
 *       - { in: query, name: solicitante_id, schema: { type: integer } }
 *       - { in: query, name: minhas, schema: { type: boolean }, description: Somente reservas do usuário logado }
 *       - { in: query, name: status, schema: { type: string, enum: [PENDENTE, APROVADA, RECUSADA, CANCELADA] } }
 *       - { in: query, name: data, schema: { type: string, format: date }, description: Dia de início (YYYY-MM-DD) }
 *       - { in: query, name: de, schema: { type: string, format: date }, description: Início a partir de }
 *       - { in: query, name: ate, schema: { type: string, format: date }, description: Início até (inclusive) }
 *     responses:
 *       200: { description: Lista de reservas, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Reserva' } } } } }
 *   post:
 *     summary: Cria uma solicitação de reserva (nasce PENDENTE)
 *     description: Valida espaço ativo, capacidade, data futura, disponibilidade semanal e conflito com reservas APROVADAS.
 *     tags: [Reservas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReservaInput' }
 *     responses:
 *       201: { description: Reserva criada, content: { application/json: { schema: { $ref: '#/components/schemas/Reserva' } } } }
 *       400: { description: Dados inválidos ou fora da disponibilidade }
 *       409: { description: Conflito com reserva aprovada }
 * /reservas/{id}:
 *   get:
 *     summary: Busca reserva por ID
 *     tags: [Reservas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Reserva encontrada, content: { application/json: { schema: { $ref: '#/components/schemas/Reserva' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     summary: Atualiza uma reserva (aprovar, recusar, cancelar ou editar)
 *     description: |
 *       - ADMIN/GESTOR aprovam, recusam (com justificativa) e editam.
 *       - O solicitante pode cancelar a própria reserva e editar enquanto estiver PENDENTE.
 *       - RECUSADA e CANCELADA são estados finais. Cada mudança de status entra no histórico.
 *     tags: [Reservas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReservaUpdate' }
 *     responses:
 *       200: { description: Reserva atualizada, content: { application/json: { schema: { $ref: '#/components/schemas/Reserva' } } } }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { description: Transição de status inválida ou conflito de horário }
 *   delete:
 *     summary: Remove uma reserva (ADMIN/GESTOR)
 *     tags: [Reservas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Reserva removida }
 *       404: { $ref: '#/components/responses/NotFound' }
 * /reservas/{id}/historico:
 *   get:
 *     summary: Histórico de mudanças de status da reserva
 *     tags: [Reservas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Lista do histórico }
 */
router.get('/', asyncHandler(async (req, res) => {
  const q = req.query;
  const w = new Where();
  if (q.espaco_id) w.add('r.espaco_id = ?', int(q.espaco_id, 'espaco_id'));
  if (q.solicitante_id) w.add('r.solicitante_id = ?', int(q.solicitante_id, 'solicitante_id'));
  if (q.minhas === 'true' && req.user.id) w.add('r.solicitante_id = ?', req.user.id);
  if (q.status) w.add('r.status = ?', String(q.status).toUpperCase());
  if (q.data) w.add('r.inicio::date = ?::date', q.data);
  if (q.de) w.add('r.inicio::date >= ?::date', q.de);
  if (q.ate) w.add('r.inicio::date <= ?::date', q.ate);
  const { rows } = await query(`${BASE} ${w.sql()} ORDER BY r.inicio, r.id`, w.values);
  res.json(rows.map((r) => serialize(r, req.user)));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`${BASE} WHERE r.id = $1`, [int(req.params.id, 'id')]);
  if (!rows[0]) throw new HttpError(404, 'Reserva não encontrada');
  res.json(serialize(rows[0], req.user));
}));

router.get('/:id/historico', asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const own = (await query('SELECT solicitante_id FROM reservas WHERE id = $1', [id])).rows[0];
  if (!own) throw new HttpError(404, 'Reserva não encontrada');
  if (!isStaff(req.user) && own.solicitante_id !== req.user.id) throw new HttpError(403, 'Você não tem permissão para esta ação');
  const { rows } = await query(
    `SELECT h.id, h.status_anterior, h.status_novo, h.justificativa, h.ocorrido_em, u.nome AS usuario
     FROM historico_reservas h LEFT JOIN usuarios u ON u.id = h.usuario_id
     WHERE h.reserva_id = $1 ORDER BY h.ocorrido_em, h.id`, [id]);
  res.json(rows.map((h) => ({ ...h, ocorrido_em: ts(h.ocorrido_em) })));
}));

router.post('/', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  const solicitanteId = isStaff(u) && b.solicitante_id !== undefined ? int(b.solicitante_id, 'solicitante_id') : u.id;
  if (!solicitanteId) throw new HttpError(400, "Informe 'solicitante_id'");

  const espacoId = int(b.espaco_id, 'espaco_id');
  const inicio = naive(b.inicio, 'inicio');
  const fim = naive(b.fim, 'fim');
  const quantidade = b.quantidade_pessoas === undefined ? 1 : int(b.quantidade_pessoas, 'quantidade_pessoas');
  const finalidade = cleanFinalidade(b.finalidade);

  const id = await tx(async (c) => {
    await validateSlot(c, { espacoId, inicio, fim, quantidade });
    const sol = (await c.query('SELECT empresa_id FROM usuarios WHERE id = $1', [solicitanteId])).rows[0];
    if (!sol) throw new HttpError(400, 'Solicitante não encontrado');
    const ins = buildInsert('reservas', {
      espaco_id: espacoId, solicitante_id: solicitanteId, empresa_id: sol.empresa_id, inicio, fim,
      quantidade_pessoas: quantidade, finalidade, observacoes: text(b.observacoes), status: 'PENDENTE',
    });
    const newId = (await c.query(ins.sql, ins.values)).rows[0].id;
    await addHistory(c, newId, null, 'PENDENTE', u.id, null);
    return newId;
  });
  const { rows } = await query(`${BASE} WHERE r.id = $1`, [id]);
  res.status(201).json(serialize(rows[0], u));
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const b = req.body || {};
  const u = req.user;
  const staffUser = isStaff(u);

  await tx(async (c) => {
    const cur = (await c.query('SELECT * FROM reservas WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'Reserva não encontrada');
    const owner = u.id !== null && cur.solicitante_id === u.id;
    if (!staffUser && !owner) throw new HttpError(403, 'Você não tem permissão para esta ação');

    const data = {};
    const EDITABLE = ['espaco_id', 'inicio', 'fim', 'quantidade_pessoas', 'finalidade', 'observacoes'];
    const editing = EDITABLE.some((k) => b[k] !== undefined);
    if (editing && !staffUser && cur.status !== 'PENDENTE') throw new HttpError(403, 'Só é possível editar reservas pendentes');
    if (!staffUser && (b.solicitante_id !== undefined || b.empresa_id !== undefined)) throw new HttpError(403, 'Você não tem permissão para esta ação');
    if (staffUser && b.solicitante_id !== undefined) data.solicitante_id = int(b.solicitante_id, 'solicitante_id');
    if (staffUser && b.empresa_id !== undefined) data.empresa_id = b.empresa_id === null ? null : int(b.empresa_id, 'empresa_id');

    const espacoId = b.espaco_id !== undefined ? int(b.espaco_id, 'espaco_id') : cur.espaco_id;
    const inicio = b.inicio !== undefined ? naive(b.inicio, 'inicio') : String(cur.inicio).slice(0, 19);
    const fim = b.fim !== undefined ? naive(b.fim, 'fim') : String(cur.fim).slice(0, 19);
    const quantidade = b.quantidade_pessoas !== undefined ? int(b.quantidade_pessoas, 'quantidade_pessoas') : cur.quantidade_pessoas;
    if (b.espaco_id !== undefined) data.espaco_id = espacoId;
    if (b.inicio !== undefined) data.inicio = inicio;
    if (b.fim !== undefined) data.fim = fim;
    if (b.quantidade_pessoas !== undefined) data.quantidade_pessoas = quantidade;
    if (b.finalidade !== undefined) data.finalidade = cleanFinalidade(b.finalidade);
    if (b.observacoes !== undefined) data.observacoes = text(b.observacoes);

    // ----- mudança de status -----
    let novoStatus = cur.status;
    const raw = {};
    if (b.status !== undefined) {
      const wanted = String(b.status).toUpperCase();
      if (!STATUS.includes(wanted)) throw new HttpError(400, `status deve ser um destes valores: ${STATUS.join(', ')}`);
      if (wanted !== cur.status) {
        if (!TRANSITIONS[cur.status].includes(wanted)) throw new HttpError(409, `Não é possível mudar a reserva de ${cur.status} para ${wanted}`);
        if (['APROVADA', 'RECUSADA'].includes(wanted) && !staffUser) throw new HttpError(403, 'Somente ADMIN/GESTOR podem aprovar ou recusar');
        const just = text(b.justificativa);
        if (wanted === 'RECUSADA' && !just) throw new HttpError(400, 'Informe a justificativa da recusa');
        novoStatus = wanted;
        data.status = wanted;
        if (just) data.justificativa = just;
        if (['APROVADA', 'RECUSADA'].includes(wanted)) { data.decidido_por = u.id; raw.decidido_em = 'now()'; }
      }
    }
    if (b.justificativa !== undefined && data.justificativa === undefined && staffUser) data.justificativa = text(b.justificativa);

    // ----- validações de negócio -----
    if (editing && ['PENDENTE', 'APROVADA'].includes(novoStatus)) {
      await validateSlot(c, { espacoId, inicio, fim, quantidade, ignoreId: id });
    } else if (novoStatus === 'APROVADA' && cur.status !== 'APROVADA') {
      await assertNoConflict(c, espacoId, inicio, fim, id);
    }

    if (!Object.keys(data).length) throw new HttpError(400, 'Nenhum campo para atualizar');
    const upd = buildUpdate('reservas', data, id, raw);
    await c.query(upd.sql, upd.values);
    if (novoStatus !== cur.status) await addHistory(c, id, cur.status, novoStatus, u.id, data.justificativa);
  });

  const { rows } = await query(`${BASE} WHERE r.id = $1`, [id]);
  res.json(serialize(rows[0], u));
}));

router.delete('/:id', staff, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM reservas WHERE id = $1', [int(req.params.id, 'id')]);
  if (!r.rowCount) throw new HttpError(404, 'Reserva não encontrada');
  res.json({ message: 'Reserva removida com sucesso' });
}));

module.exports = router;
