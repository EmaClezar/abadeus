const express = require('express');
const { query } = require('../db/db');
const { staff } = require('../middleware/auth');
const { asyncHandler, HttpError, int, digits, Where, buildInsert, buildUpdate } = require('../utils/helpers');
const { serializeEmpresa, cleanEmpresa } = require('../utils/domain');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Empresas
 *   description: Empresas parceiras / solicitantes
 * components:
 *   schemas:
 *     Empresa:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         razao_social: { type: string, example: Inova Espaços Compartilhados Ltda. }
 *         nome_fantasia: { type: string, nullable: true, example: Inova Coworking }
 *         cnpj: { type: string, nullable: true, example: "12345678000190" }
 *         telefone: { type: string, nullable: true, example: "(11) 98765-4321" }
 *         email: { type: string, nullable: true }
 *         responsavel: { type: string, nullable: true }
 *         ativo: { type: boolean }
 *         criado_em: { type: string, example: "2026-11-30T10:00:00" }
 *     EmpresaInput:
 *       type: object
 *       required: [razao_social, cnpj]
 *       properties:
 *         razao_social: { type: string, example: Tech Solutions Ltda }
 *         nome_fantasia: { type: string, example: TechSol }
 *         cnpj: { type: string, example: "11.222.333/0001-81", description: Aceita com ou sem máscara (14 dígitos) }
 *         telefone: { type: string }
 *         email: { type: string }
 *         responsavel: { type: string }
 *         ativo: { type: boolean, default: true }
 * /empresas:
 *   get:
 *     summary: Lista empresas (ADMIN/GESTOR) com filtros opcionais
 *     tags: [Empresas]
 *     parameters:
 *       - { in: query, name: nome, schema: { type: string }, description: Busca parcial na razão social ou nome fantasia }
 *       - { in: query, name: cnpj, schema: { type: string } }
 *       - { in: query, name: data, schema: { type: string, format: date }, description: Data de cadastro (YYYY-MM-DD) }
 *     responses:
 *       200: { description: Lista de empresas, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Empresa' } } } } }
 *   post:
 *     summary: Cria uma empresa (ADMIN/GESTOR)
 *     tags: [Empresas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EmpresaInput' }
 *     responses:
 *       201: { description: Empresa criada, content: { application/json: { schema: { $ref: '#/components/schemas/Empresa' } } } }
 *       400: { description: Dados inválidos }
 *       409: { description: CNPJ já cadastrado }
 * /empresas/{id}:
 *   get:
 *     summary: Busca empresa por ID
 *     tags: [Empresas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Empresa encontrada, content: { application/json: { schema: { $ref: '#/components/schemas/Empresa' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     summary: Atualiza uma empresa (ADMIN/GESTOR). Aceita atualização parcial.
 *     tags: [Empresas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EmpresaInput' }
 *     responses:
 *       200: { description: Empresa atualizada, content: { application/json: { schema: { $ref: '#/components/schemas/Empresa' } } } }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     summary: Remove uma empresa (ADMIN/GESTOR)
 *     tags: [Empresas]
 *     parameters: [ { $ref: '#/components/parameters/Id' } ]
 *     responses:
 *       200: { description: Empresa removida }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { description: Empresa possui usuários ou reservas }
 */
router.get('/', staff, asyncHandler(async (req, res) => {
  const q = req.query;
  const w = new Where();
  if (q.nome) w.add("(razao_social ILIKE ? OR COALESCE(nome_fantasia, '') ILIKE ?)", `%${q.nome}%`);
  if (q.cnpj) w.add('cnpj = ?', digits(q.cnpj));
  if (q.data) w.add('criado_em::date = ?::date', q.data);
  const { rows } = await query(`SELECT * FROM empresas ${w.sql()} ORDER BY razao_social`, w.values);
  res.json(rows.map(serializeEmpresa));
}));

router.get('/:id', staff, asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM empresas WHERE id = $1', [int(req.params.id, 'id')]);
  if (!rows[0]) throw new HttpError(404, 'Empresa não encontrada');
  res.json(serializeEmpresa(rows[0]));
}));

router.post('/', staff, asyncHandler(async (req, res) => {
  const ins = buildInsert('empresas', cleanEmpresa(req.body || {}, true));
  const id = (await query(ins.sql, ins.values)).rows[0].id;
  const { rows } = await query('SELECT * FROM empresas WHERE id = $1', [id]);
  res.status(201).json(serializeEmpresa(rows[0]));
}));

router.put('/:id', staff, asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'id');
  const data = cleanEmpresa(req.body || {}, false);
  if (!Object.keys(data).length) throw new HttpError(400, 'Nenhum campo para atualizar');
  const upd = buildUpdate('empresas', data, id);
  if (!(await query(upd.sql, upd.values)).rowCount) throw new HttpError(404, 'Empresa não encontrada');
  const { rows } = await query('SELECT * FROM empresas WHERE id = $1', [id]);
  res.json(serializeEmpresa(rows[0]));
}));

router.delete('/:id', staff, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM empresas WHERE id = $1', [int(req.params.id, 'id')]);
  if (!r.rowCount) throw new HttpError(404, 'Empresa não encontrada');
  res.json({ message: 'Empresa removida com sucesso' });
}));

module.exports = router;
