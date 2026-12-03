const express = require('express');
const { query } = require('../db/db');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Indicadores
 *   description: Números resumidos para o painel de aprovações
 * /stats:
 *   get:
 *     summary: Resumo (aprovadas hoje, pendentes e espaços ativos)
 *     tags: [Indicadores]
 *     responses:
 *       200:
 *         description: Indicadores
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 aprovadas_hoje: { type: integer }
 *                 pendentes: { type: integer }
 *                 espacos_ativos: { type: integer }
 */
router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(`
    SELECT (SELECT count(*) FROM reservas WHERE status = 'APROVADA' AND decidido_em::date = CURRENT_DATE)::int AS aprovadas_hoje,
           (SELECT count(*) FROM reservas WHERE status = 'PENDENTE')::int AS pendentes,
           (SELECT count(*) FROM espacos WHERE ativo)::int AS espacos_ativos`);
  res.json(rows[0]);
}));

module.exports = router;
