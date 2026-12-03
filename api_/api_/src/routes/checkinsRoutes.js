const express = require('express');
const { query, tx } = require('../db/db');
const { requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError, ts, codigo, idFromCodigo } = require('../utils/helpers');

const router = express.Router();
router.use(requireRole('ADMIN', 'GESTOR', 'RECEPCAO'));

const BASE = `
  SELECT r.id, r.espaco_id, r.inicio, r.fim, r.status AS status_reserva, e.nome AS espaco_nome,
         u.nome AS responsavel, COALESCE(emp.nome_fantasia, emp.razao_social) AS empresa,
         c.checkin_em, c.checkout_em
  FROM reservas r
  JOIN espacos e ON e.id = r.espaco_id
  JOIN usuarios u ON u.id = r.solicitante_id
  LEFT JOIN empresas emp ON emp.id = r.empresa_id
  LEFT JOIN checkins c ON c.reserva_id = r.id`;

const statusOf = (r) => (r.checkout_em ? 'ENCERRADO' : r.checkin_em ? 'EM_USO' : 'AGUARDANDO');
const serialize = (r) => ({
  codigo: codigo(r.id), reserva_id: r.id, espaco_id: r.espaco_id, espaco_nome: r.espaco_nome,
  inicio: ts(r.inicio), fim: ts(r.fim), responsavel: r.responsavel, empresa: r.empresa || 'Pessoa física',
  status: statusOf(r), checkin_em: ts(r.checkin_em), checkout_em: ts(r.checkout_em),
});

/**
 * @swagger
 * tags:
 *   name: Check-in
 *   description: Recepção - check-in e check-out das reservas aprovadas do dia (ADMIN, GESTOR, RECEPCAO)
 * components:
 *   schemas:
 *     Checkin:
 *       type: object
 *       properties:
 *         codigo: { type: string, example: SGEC-0007 }
 *         reserva_id: { type: integer }
 *         espaco_id: { type: integer }
 *         espaco_nome: { type: string }
 *         inicio: { type: string, example: "2026-12-03T09:00:00" }
 *         fim: { type: string }
 *         responsavel: { type: string }
 *         empresa: { type: string }
 *         status: { type: string, enum: [AGUARDANDO, EM_USO, ENCERRADO] }
 *         checkin_em: { type: string, nullable: true }
 *         checkout_em: { type: string, nullable: true }
 * /checkins:
 *   get:
 *     summary: Reservas APROVADAS de hoje com o status do check-in
 *     tags: [Check-in]
 *     responses:
 *       200: { description: Lista do dia, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Checkin' } } } } }
 * /checkins/{codigo}:
 *   get:
 *     summary: Valida o código de uma reserva (ex.:SGEC-0007)
 *     tags: [Check-in]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: SGEC-0007 }
 *     responses:
 *       200: { description: Reserva encontrada, content: { application/json: { schema: { $ref: '#/components/schemas/Checkin' } } } }
 *       404: { description: Código não encontrado }
 *       409: { description: Reserva não está aprovada }
 *   put:
 *     summary: Registra check-in (EM_USO) ou check-out (ENCERRADO)
 *     tags: [Check-in]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: SGEC-0007 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [EM_USO, ENCERRADO] }
 *     responses:
 *       200: { description: Status atualizado, content: { application/json: { schema: { $ref: '#/components/schemas/Checkin' } } } }
 *       400: { description: Fora do dia da reserva ou status inválido }
 *       409: { description: Transição inválida }
 */
router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(`${BASE} WHERE r.status = 'APROVADA' AND r.inicio::date = CURRENT_DATE ORDER BY r.inicio, r.id`);
  res.json(rows.map(serialize));
}));

async function loadByCodigo(codigoParam) {
  const id = idFromCodigo(codigoParam);
  const row = id ? (await query(`${BASE} WHERE r.id = $1`, [id])).rows[0] : null;
  if (!row) throw new HttpError(404, 'Código não encontrado. Confira e tente novamente.');
  if (row.status_reserva !== 'APROVADA') throw new HttpError(409, 'Esta reserva não está aprovada.');
  return row;
}

router.get('/:codigo', asyncHandler(async (req, res) => {
  res.json(serialize(await loadByCodigo(req.params.codigo)));
}));

router.put('/:codigo', asyncHandler(async (req, res) => {
  const wanted = req.body?.status;
  if (!['EM_USO', 'ENCERRADO'].includes(wanted)) throw new HttpError(400, 'status deve ser EM_USO ou ENCERRADO');
  const row = await loadByCodigo(req.params.codigo);

  const today = (await query('SELECT $1::timestamp::date = CURRENT_DATE AS hoje', [row.inicio])).rows[0].hoje;
  if (!today) throw new HttpError(400, 'Check-in e check-out só podem ser feitos no dia da reserva');

  const current = statusOf(row);
  await tx(async (c) => {
    if (wanted === 'EM_USO') {
      if (current !== 'AGUARDANDO') throw new HttpError(409, 'O check-in desta reserva já foi realizado');
      await c.query('INSERT INTO checkins (reserva_id, checkin_em, registrado_por) VALUES ($1, now(), $2)', [row.id, req.user.id]);
    } else {
      if (current !== 'EM_USO') throw new HttpError(409, current === 'ENCERRADO' ? 'Esta reserva já foi encerrada' : 'Faça o check-in antes do check-out');
      await c.query('UPDATE checkins SET checkout_em = now() WHERE reserva_id = $1', [row.id]);
    }
  });
  res.json(serialize((await query(`${BASE} WHERE r.id = $1`, [row.id])).rows[0]));
}));

module.exports = router;
