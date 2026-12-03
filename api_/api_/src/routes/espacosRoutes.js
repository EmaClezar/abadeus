const express = require('express');
const { query, tx } = require('../db/db');
const { staff } = require('../middleware/auth');
const { asyncHandler, HttpError, int, text, Where, buildInsert, buildUpdate } = require('../utils/helpers');

const router = express.Router();
const TIPOS = ['COWORKING', 'LABORATORIO', 'SALA_REUNIAO', 'AUDITORIO', 'ESTACAO'];

// Espaço + equipamentos (tabelas recursos/espaco_recursos) + disponibilidade semanal
const SELECT = `
  SELECT e.*,
    COALESCE((SELECT json_agg(r.nome ORDER BY r.nome)
              FROM espaco_recursos er JOIN recursos r ON r.id = er.recurso_id
              WHERE er.espaco_id = e.id), '[]'::json) AS equipamentos,
    COALESCE((SELECT json_agg(json_build_object('id', d.id, 'dia_semana', d.dia_semana,
                'hora_inicio', to_char(d.hora_inicio, 'HH24:MI'), 'hora_fim', to_char(d.hora_fim, 'HH24:MI'),
                'uso_externo', d.uso_externo) ORDER BY d.dia_semana, d.hora_inicio)
              FROM disponibilidade d WHERE d.espaco_id = e.id), '[]'::json) AS disponibilidade
  FROM espacos e`;

const serialize = (r) => ({
  id: r.id, nome: r.nome, tipo: r.tipo, capacidade: r.capacidade, descricao: r.descricao,
  localizacao: r.localizacao, buffer_minutos: r.buffer_minutos, ativo: r.ativo,
  equipamentos: r.equipamentos, disponibilidade: r.disponibilidade,
});

function clean(b, creating) {
  const d = {};
  if (b.nome !== undefined) {
    d.nome = String(b.nome).trim();
    if (d.nome.length < 3) throw new HttpError(400, 'Informe o nome do espaço (mínimo 3 caracteres)');
  }
  if (b.tipo !== undefined) {
    if (!TIPOS.includes(b.tipo)) throw new HttpError(400, `tipo deve ser um destes valores: ${TIPOS.join(', ')}`);
    d.tipo = b.tipo;
  }
  if (b.capacidade !== undefined) d.capacidade = int(b.capacidade, 'capacidade');
  if (b.descricao !== undefined) d.descricao = text(b.descricao);
  if (b.localizacao !== undefined) d.localizacao = text(b.localizacao);
  if (b.buffer_minutos !== undefined) {
    const n = Number(b.buffer_minutos);
    if (!Number.isInteger(n) || n < 0) throw new HttpError(400, "O campo 'buffer_minutos' deve ser um inteiro maior ou igual a zero");
    d.buffer_minutos = n;
  }
  if (b.ativo !== undefined) d.ativo = Boolean(b.ativo);
  if (creating) {
    ['nome', 'tipo', 'capacidade'].forEach((k) => { if (d[k] === undefined) throw new HttpError(400, `O campo '${k}' é obrigatório`); });
  }
  let equipamentos;
  if (b.equipamentos !== undefined) {
    if (!Array.isArray(b.equipamentos)) throw new HttpError(400, "O campo 'equipamentos' deve ser uma lista de nomes");
    equipamentos = [...new Set(b.equipamentos.map((x) => String(x).trim()).filter(Boolean))];
    if (equipamentos.some((x) => x.length > 120)) throw new HttpError(400, 'Nome de equipamento muito longo (máx. 120)');
  }
  return { d, equipamentos };
}

// Mantém a tabela espaco_recursos igual à lista enviada (preserva a quantidade já cadastrada)
async function syncEquipamentos(c, espacoId, nomes) {
  const ids = [];
  for (const nome of nomes) {
    const r = await c.query(
      `INSERT INTO recursos (nome, tipo) VALUES ($1, 'EQUIPAMENTO')
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`, [nome]);
    ids.push(r.rows[0].id);
    await c.query(
      `INSERT INTO espaco_recursos (espaco_id, recurso_id, quantidade) VALUES ($1, $2, 1)
       ON CONFLICT (espaco_id, recurso_id) DO NOTHING`, [espacoId, r.rows[0].id]);
  }
  await c.query('DELETE FROM espaco_recursos WHERE espaco_id = $1 AND NOT (recurso_id = ANY($2::int[]))', [espacoId, ids]);
}

/**
 * @swagger
 * tags:
 *   name: Espaços
 *   description: Locais e salas alocáveis (inclui equipamentos e disponibilidade semanal)
 * components:
 *   schemas:
 *     Espaco:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         nome: { type: string, example: Sala Horizonte }
 *         tipo: { type: string, enum: [COWORKING, LABORATORIO, SALA_REUNIAO, AUDITORIO, ESTACAO] }
 *         capacidade: { type: integer, example: 10 }
 *         descricao: { type: string, nullable: true }
 *         localizacao: { type: string, nullable: true, example: Bloco Central }
 *         buffer_minutos: { type: integer, example: 15 }
 *         ativo: { type: boolean }
 *         equipamentos: { type: array, items: { type: string }, example: [Projetor, Quadro digital] }
 *         disponibilidade:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               id: { type: integer }
 *               dia_semana: { type: integer, description: "0 = domingo ... 6 = sábado" }
 *               hora_inicio: { type: string, example: "08:00" }
 *               hora_fim: { type: string, example: "18:00" }
 *               uso_externo: { type: boolean }
 *     EspacoInput:
 *       type: object
 *       required: [nome, tipo, capacidade]
 *       properties:
 *         nome: { type: string, example: Sala Aurora }
 *         tipo: { type: string, enum: [COWORKING, LABORATORIO, SALA_REUNIAO, AUDITORIO, ESTACAO], example: SALA_REUNIAO }
 *         capacidade: { type: integer, example: 8 }
 *         descricao: { type: string }
 *         localizacao: { type: string, example: Bloco A }
 *         buffer_minutos: { type: integer, default: 15 }
 *         ativo: { type: boolean, default: true }
 *         equipamentos: { type: array, items: { type: string }, example: [Projetor], description: Substitui a lista de equipamentos do espaço }
 * /espacos:
 *   get:
 *     summary: Lista espaços com filtros opcionais
 *     tags: [Espaços]
 *     parameters:
 *       - { in: query, name: nome, schema: { type: string }, description: Busca parcial por nome }
 *       - { in: query, name: tipo, schema: { type: string, enum: [COWORKING, LABORATORIO, SALA_REUNIAO, AUDITORIO, ESTACAO] } }
 *       - { in: query, name: ativo, schema: { type: boolean } }
 *     responses:
 *       200: { description: Lista de espaços, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Espaco' } } } } }
 *   post:
 *     summary: Cria um espaço (ADMIN/GESTOR)
 *     tags: [Espaços]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EspacoInput' }
 *     responses:
 *       201: { description: Espaço criado, content: { application/json: { schema: { $ref: '#/components/schemas/Espaco' } } } }
 *       400: { description: Dados inválidos }
 *       409: { description: Já existe um espaço com esse nome }
 * /espacos/{id}:
 *   get:
 *     summary: Busca espaço por ID
 *     tags: [Espaços]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Espaço encontrado, content: { application/json: { schema: { $ref: '#/components/schemas/Espaco' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     summary: Atualiza um espaço (ADMIN/GESTOR). Aceita atualização parcial.
 *     tags: [Espaços]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EspacoInput' }
 *     responses:
 *       200: { description: Espaço atualizado, content: { application/json: { schema: { $ref: '#/components/schemas/Espaco' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     summary: Remove um espaço (ADMIN/GESTOR). Se tiver reservas, inative em vez de remover.
 *     tags: [Espaços]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Espaço removido }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { description: Espaço possui reservas }
 */
router.get('/', asyncHandler(async (req, res) => {
  const q = req.query;
  const w = new Where();
  if (q.nome) w.add('e.nome ILIKE ?', `%${q.nome}%`);
  if (q.tipo) w.add('e.tipo = ?', q.tipo);
  if (q.ativo !== undefined) w.add('e.ativo = ?', q.ativo === 'true');
  const { rows } = await query(`${SELECT} ${w.sql()} ORDER BY e.nome`, w.values);
  res.json(rows.map(serialize));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`${SELECT} WHERE e.id = $1`, [int(req.params.id, 'id')]);
  if (!rows[0]) throw new HttpError(404, 'Espaço não encontrado');
  res.json(serialize(rows[0]));
}));

router.post('/', staff, asyncHandler(async (req, res) => {
  const { d, equipamentos } = clean(req.body || {}, true);
  const id = await tx(async (c) => {
    const ins = buildInsert('espacos', d);
    const newId = (await c.query(ins.sql, ins.values)).rows[0].id;
    if (equipamentos) await syncEquipamentos(c, newId, equipamentos);
    return newId;
  });
  const { rows } = await query(`${SELECT} WHERE e.id = $1`, [id]);
  res.status(201).json(serialize(rows[0]));
}));

router.put('/:id', staff, asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const { d, equipamentos } = clean(req.body || {}, false);
  if (!Object.keys(d).length && !equipamentos) throw new HttpError(400, 'Nenhum campo para atualizar');
  await tx(async (c) => {
    if (Object.keys(d).length) {
      const upd = buildUpdate('espacos', d, id);
      if (!(await c.query(upd.sql, upd.values)).rowCount) throw new HttpError(404, 'Espaço não encontrado');
    } else if (!(await c.query('SELECT 1 FROM espacos WHERE id = $1', [id])).rowCount) {
      throw new HttpError(404, 'Espaço não encontrado');
    }
    if (equipamentos) await syncEquipamentos(c, id, equipamentos);
  });
  const { rows } = await query(`${SELECT} WHERE e.id = $1`, [id]);
  res.json(serialize(rows[0]));
}));

router.delete('/:id', staff, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM espacos WHERE id = $1', [int(req.params.id, 'id')]);
  if (!r.rowCount) throw new HttpError(404, 'Espaço não encontrado');
  res.json({ message: 'Espaço removido com sucesso' });
}));

module.exports = router;
