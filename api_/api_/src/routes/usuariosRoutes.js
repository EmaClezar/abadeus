const express = require('express');
const { query, tx } = require('../db/db');
const { staff } = require('../middleware/auth');
const { asyncHandler, HttpError, int, Where, buildInsert, buildUpdate, isStaff } = require('../utils/helpers');
const { serializeUsuario, USUARIO_SELECT, cleanUsuario } = require('../utils/domain');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Usuários
 *   description: Usuários do sistema (ADMIN, GESTOR, SOLICITANTE, RECEPCAO)
 * components:
 *   schemas:
 *     Usuario:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         nome: { type: string, example: Maria Costa }
 *         email: { type: string, example: maria@example.com }
 *         documento: { type: string, nullable: true, example: "12345678901" }
 *         telefone: { type: string, nullable: true, example: "(48) 99999-0000" }
 *         perfil: { type: string, enum: [ADMIN, GESTOR, SOLICITANTE, RECEPCAO] }
 *         empresa_id: { type: integer, nullable: true, example: 1 }
 *         empresa_nome: { type: string, nullable: true, example: Inova Coworking }
 *         ativo: { type: boolean, example: true }
 *         criado_em: { type: string, example: "2026-11-30T10:00:00" }
 *     UsuarioInput:
 *       type: object
 *       required: [nome, email, senha]
 *       properties:
 *         nome: { type: string, example: João Silva }
 *         email: { type: string, example: joao@example.com }
 *         senha: { type: string, example: "12345678", description: "Mínimo 8 caracteres. No PUT, só envie para trocar a senha." }
 *         documento: { type: string, example: "12345678901" }
 *         telefone: { type: string, example: "(48) 99999-0000" }
 *         perfil: { type: string, enum: [ADMIN, GESTOR, SOLICITANTE, RECEPCAO], default: SOLICITANTE }
 *         empresa_id: { type: integer, nullable: true }
 *         ativo: { type: boolean, default: true }
 * /usuarios:
 *   get:
 *     summary: Lista usuários (ADMIN/GESTOR) com filtros opcionais
 *     tags: [Usuários]
 *     parameters:
 *       - { in: query, name: nome, schema: { type: string }, description: Busca parcial por nome }
 *       - { in: query, name: perfil, schema: { type: string, enum: [ADMIN, GESTOR, SOLICITANTE, RECEPCAO] } }
 *       - { in: query, name: empresa_id, schema: { type: integer } }
 *       - { in: query, name: ativo, schema: { type: boolean } }
 *       - { in: query, name: data, schema: { type: string, format: date }, description: Data de cadastro (YYYY-MM-DD) }
 *     responses:
 *       200: { description: Lista de usuários, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Usuario' } } } } }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *   post:
 *     summary: Cria um usuário (ADMIN/GESTOR)
 *     tags: [Usuários]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UsuarioInput' }
 *     responses:
 *       201: { description: Usuário criado, content: { application/json: { schema: { $ref: '#/components/schemas/Usuario' } } } }
 *       400: { description: Dados inválidos }
 *       409: { description: E-mail ou documento já cadastrado }
 * /usuarios/{id}:
 *   get:
 *     summary: Busca usuário por ID (ADMIN/GESTOR ou o próprio usuário)
 *     tags: [Usuários]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Usuário encontrado, content: { application/json: { schema: { $ref: '#/components/schemas/Usuario' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     summary: Atualiza um usuário (ADMIN/GESTOR). Aceita atualização parcial.
 *     tags: [Usuários]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UsuarioInput' }
 *     responses:
 *       200: { description: Usuário atualizado, content: { application/json: { schema: { $ref: '#/components/schemas/Usuario' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { description: E-mail ou documento já cadastrado }
 *   delete:
 *     summary: Remove um usuário (ADMIN/GESTOR). Se tiver reservas, inative em vez de remover.
 *     tags: [Usuários]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Usuário removido }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { description: Usuário possui registros relacionados }
 */
router.get('/', staff, asyncHandler(async (req, res) => {
  const q = req.query;
  const w = new Where();
  if (q.nome) w.add('u.nome ILIKE ?', `%${q.nome}%`);
  if (q.perfil) w.add('u.perfil = ?', q.perfil);
  if (q.empresa_id) w.add('u.empresa_id = ?', int(q.empresa_id, 'empresa_id'));
  if (q.ativo !== undefined) w.add('u.ativo = ?', q.ativo === 'true');
  if (q.data) w.add('u.criado_em::date = ?::date', q.data);
  const { rows } = await query(`${USUARIO_SELECT} ${w.sql()} ORDER BY u.nome`, w.values);
  res.json(rows.map(serializeUsuario));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  if (!isStaff(req.user) && req.user.id !== id) throw new HttpError(403, 'Você não tem permissão para esta ação');
  const { rows } = await query(`${USUARIO_SELECT} WHERE u.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Usuário não encontrado');
  res.json(serializeUsuario(rows[0]));
}));

router.post('/', staff, asyncHandler(async (req, res) => {
  const ins = buildInsert('usuarios', cleanUsuario(req.body || {}, true));
  const id = (await query(ins.sql, ins.values)).rows[0].id;
  const { rows } = await query(`${USUARIO_SELECT} WHERE u.id = $1`, [id]);
  res.status(201).json(serializeUsuario(rows[0]));
}));

router.put('/:id', staff, asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const data = cleanUsuario(req.body || {}, false);
  if (!Object.keys(data).length) throw new HttpError(400, 'Nenhum campo para atualizar');
  if (id === req.user.id && (data.ativo === false || (data.perfil && !['ADMIN', 'GESTOR'].includes(data.perfil)))) {
    throw new HttpError(400, 'Você não pode inativar nem rebaixar o seu próprio usuário');
  }
  const upd = buildUpdate('usuarios', data, id);
  const r = await query(upd.sql, upd.values);
  if (!r.rowCount) throw new HttpError(404, 'Usuário não encontrado');
  const { rows } = await query(`${USUARIO_SELECT} WHERE u.id = $1`, [id]);
  res.json(serializeUsuario(rows[0]));
}));

router.delete('/:id', staff, asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  if (id === req.user.id) throw new HttpError(400, 'Você não pode remover o seu próprio usuário');
  const r = await tx((c) => c.query('DELETE FROM usuarios WHERE id = $1', [id]));
  if (!r.rowCount) throw new HttpError(404, 'Usuário não encontrado');
  res.json({ message: 'Usuário removido com sucesso' });
}));

module.exports = router;
