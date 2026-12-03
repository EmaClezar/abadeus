const express = require('express');
const { query } = require('../db/db');
const { staff } = require('../middleware/auth');
const { asyncHandler, HttpError, int, hhmm, Where, buildInsert, buildUpdate } = require('../utils/helpers');

const router = express.Router();
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const serialize = (r) => ({
  id: r.id, espaco_id: r.espaco_id, dia_semana: r.dia_semana,
  hora_inicio: hhmm(r.hora_inicio), hora_fim: hhmm(r.hora_fim), uso_externo: r.uso_externo,
});

function clean(b, current) {
  const d = {};
  if (b.espaco_id !== undefined) d.espaco_id = int(b.espaco_id, 'espaco_id');
  if (b.dia_semana !== undefined) {
    const n = Number(b.dia_semana);
    if (!Number.isInteger(n) || n < 0 || n > 6) throw new HttpError(400, "O campo 'dia_semana' deve ser de 0 (domingo) a 6 (sábado)");
    d.dia_semana = n;
  }
  ['hora_inicio', 'hora_fim'].forEach((k) => {
    if (b[k] !== undefined) {
      if (!TIME_RE.test(String(b[k]))) throw new HttpError(400, `O campo '${k}' deve estar no formato HH:mm`);
      d[k] = String(b[k]);
    }
  });
  if (b.uso_externo !== undefined) d.uso_externo = Boolean(b.uso_externo);
  const merged = { ...current, ...d };
  ['espaco_id', 'dia_semana', 'hora_inicio', 'hora_fim'].forEach((k) => {
    if (merged[k] === undefined) throw new HttpError(400, `O campo '${k}' é obrigatório`);
  });
  if (merged.hora_inicio >= merged.hora_fim) throw new HttpError(400, 'hora_fim deve ser maior que hora_inicio');
  return { d, merged };
}

async function assertNoOverlap(m, ignoreId) {
  const r = await query(
    `SELECT 1 FROM disponibilidade
     WHERE espaco_id = $1 AND dia_semana = $2 AND id <> $3 AND hora_inicio < $5::time AND hora_fim > $4::time LIMIT 1`,
    [m.espaco_id, m.dia_semana, ignoreId || 0, m.hora_inicio, m.hora_fim]);
  if (r.rowCount) throw new HttpError(409, 'Já existe uma disponibilidade que se sobrepõe a este horário neste dia');
}

/**
 * @swagger
 * tags:
 *   name: Disponibilidade
 *   description: Regras de disponibilidade semanal de cada espaço
 * components:
 *   schemas:
 *     Disponibilidade:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         espaco_id: { type: integer, example: 2 }
 *         dia_semana: { type: integer, example: 1, description: "0 = domingo ... 6 = sábado" }
 *         hora_inicio: { type: string, example: "08:00" }
 *         hora_fim: { type: string, example: "18:00" }
 *         uso_externo: { type: boolean, example: true }
 *     DisponibilidadeInput:
 *       type: object
 *       required: [espaco_id, dia_semana, hora_inicio, hora_fim]
 *       properties:
 *         espaco_id: { type: integer, example: 2 }
 *         dia_semana: { type: integer, minimum: 0, maximum: 6, example: 1 }
 *         hora_inicio: { type: string, example: "08:00" }
 *         hora_fim: { type: string, example: "18:00" }
 *         uso_externo: { type: boolean, default: true }
 * /disponibilidade:
 *   get:
 *     summary: Lista regras de disponibilidade com filtros opcionais
 *     tags: [Disponibilidade]
 *     parameters:
 *       - { in: query, name: espaco_id, schema: { type: integer } }
 *       - { in: query, name: dia_semana, schema: { type: integer, minimum: 0, maximum: 6 } }
 *       - { in: query, name: uso_externo, schema: { type: boolean } }
 *     responses:
 *       200: { description: Lista de regras, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Disponibilidade' } } } } }
 *   post:
 *     summary: Cria uma regra de disponibilidade (ADMIN/GESTOR)
 *     tags: [Disponibilidade]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/DisponibilidadeInput' }
 *     responses:
 *       201: { description: Regra criada, content: { application/json: { schema: { $ref: '#/components/schemas/Disponibilidade' } } } }
 *       400: { description: Dados inválidos }
 *       409: { description: Regra duplicada ou sobreposta }
 * /disponibilidade/{id}:
 *   get:
 *     summary: Busca regra por ID
 *     tags: [Disponibilidade]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Regra encontrada, content: { application/json: { schema: { $ref: '#/components/schemas/Disponibilidade' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     summary: Atualiza uma regra (ADMIN/GESTOR). Aceita atualização parcial.
 *     tags: [Disponibilidade]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/DisponibilidadeInput' }
 *     responses:
 *       200: { description: Regra atualizada, content: { application/json: { schema: { $ref: '#/components/schemas/Disponibilidade' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     summary: Remove uma regra (ADMIN/GESTOR)
 *     tags: [Disponibilidade]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Regra removida }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.get('/', asyncHandler(async (req, res) => {
  const q = req.query;
  const w = new Where();
  if (q.espaco_id) w.add('espaco_id = ?', int(q.espaco_id, 'espaco_id'));
  if (q.dia_semana !== undefined) w.add('dia_semana = ?', Number(q.dia_semana));
  if (q.uso_externo !== undefined) w.add('uso_externo = ?', q.uso_externo === 'true');
  const { rows } = await query(`SELECT * FROM disponibilidade ${w.sql()} ORDER BY espaco_id, dia_semana, hora_inicio`, w.values);
  res.json(rows.map(serialize));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM disponibilidade WHERE id = $1', [int(req.params.id, 'id')]);
  if (!rows[0]) throw new HttpError(404, 'Disponibilidade não encontrada');
  res.json(serialize(rows[0]));
}));

router.post('/', staff, asyncHandler(async (req, res) => {
  const { d, merged } = clean(req.body || {}, {});
  await assertNoOverlap(merged);
  const ins = buildInsert('disponibilidade', d);
  const id = (await query(ins.sql, ins.values)).rows[0].id;
  const { rows } = await query('SELECT * FROM disponibilidade WHERE id = $1', [id]);
  res.status(201).json(serialize(rows[0]));
}));

router.put('/:id', staff, asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const cur = (await query('SELECT * FROM disponibilidade WHERE id = $1', [id])).rows[0];
  if (!cur) throw new HttpError(404, 'Disponibilidade não encontrada');
  const { d, merged } = clean(req.body || {}, serialize(cur));
  if (!Object.keys(d).length) throw new HttpError(400, 'Nenhum campo para atualizar');
  await assertNoOverlap(merged, id);
  const upd = buildUpdate('disponibilidade', d, id);
  await query(upd.sql, upd.values);
  const { rows } = await query('SELECT * FROM disponibilidade WHERE id = $1', [id]);
  res.json(serialize(rows[0]));
}));

router.delete('/:id', staff, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM disponibilidade WHERE id = $1', [int(req.params.id, 'id')]);
  if (!r.rowCount) throw new HttpError(404, 'Disponibilidade não encontrada');
  res.json({ message: 'Disponibilidade removida com sucesso' });
}));

module.exports = router;
