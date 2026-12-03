const express = require('express');
const bcrypt = require('bcryptjs');
const { query, tx } = require('../db/db');
const { signToken, authenticate } = require('../middleware/auth');
const { asyncHandler, HttpError, buildInsert } = require('../utils/helpers');
const { serializeUsuario, USUARIO_SELECT, cleanUsuario, cleanEmpresa } = require('../utils/domain');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Login, cadastro de novos solicitantes e usuário logado
 * components:
 *   schemas:
 *     AuthResponse:
 *       type: object
 *       properties:
 *         token: { type: string }
 *         usuario: { $ref: '#/components/schemas/Usuario' }
 * /auth/login:
 *   post:
 *     summary: Faz login e devolve o token JWT
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, senha]
 *             properties:
 *               email: { type: string, example: admin@sgec.com.br }
 *               senha: { type: string, example: "12345678" }
 *     responses:
 *       200: { description: Login realizado, content: { application/json: { schema: { $ref: '#/components/schemas/AuthResponse' } } } }
 *       401: { description: E-mail ou senha inválidos }
 */
router.post('/login', asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');
  if (!email || !senha) throw new HttpError(400, 'Informe e-mail e senha');

  const { rows } = await query(
    `SELECT u.*, e.nome_fantasia AS empresa_nome, e.razao_social AS empresa_razao
     FROM usuarios u LEFT JOIN empresas e ON e.id = u.empresa_id WHERE u.email = $1`,
    [email],
  );
  const u = rows[0];
  if (!u || !u.ativo || !(await bcrypt.compare(senha, u.senha_hash))) throw new HttpError(401, 'E-mail ou senha inválidos');
  res.json({ token: signToken(u), usuario: serializeUsuario(u) });
}));

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Cadastro público de solicitante (pessoa física ou jurídica)
 *     description: Para PJ, cria também a empresa. O perfil criado é sempre SOLICITANTE.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, email, senha]
 *             properties:
 *               nome: { type: string, example: Maria Souza }
 *               email: { type: string, example: maria@empresa.com.br }
 *               senha: { type: string, example: "12345678" }
 *               telefone: { type: string, example: "(48) 99999-0000" }
 *               tipo: { type: string, enum: [PF, PJ], example: PJ }
 *               empresa:
 *                 type: object
 *                 description: Obrigatório quando tipo = PJ
 *                 properties:
 *                   razao_social: { type: string, example: Nova Vértice Ltda }
 *                   nome_fantasia: { type: string, example: Nova Vértice }
 *                   cnpj: { type: string, example: "11.222.333/0001-81" }
 *                   telefone: { type: string }
 *                   responsavel: { type: string }
 *     responses:
 *       201: { description: Conta criada, content: { application/json: { schema: { $ref: '#/components/schemas/AuthResponse' } } } }
 *       400: { description: Dados inválidos }
 *       409: { description: E-mail ou CNPJ já cadastrado }
 */
router.post('/register', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const tipo = b.tipo === 'PJ' ? 'PJ' : 'PF';
  const dados = cleanUsuario({ nome: b.nome, email: b.email, senha: b.senha, telefone: b.telefone }, true);
  dados.perfil = 'SOLICITANTE'; // nunca aceita perfil vindo de cadastro público

  const id = await tx(async (c) => {
    if (tipo === 'PJ') {
      const emp = cleanEmpresa(b.empresa || {}, true);
      const ins = buildInsert('empresas', emp);
      dados.empresa_id = (await c.query(ins.sql, ins.values)).rows[0].id;
    }
    const ins = buildInsert('usuarios', dados);
    return (await c.query(ins.sql, ins.values)).rows[0].id;
  });

  const { rows } = await query(`${USUARIO_SELECT} WHERE u.id = $1`, [id]);
  res.status(201).json({ token: signToken(rows[0]), usuario: serializeUsuario(rows[0]) });
}));

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Dados do usuário logado
 *     tags: [Auth]
 *     responses:
 *       200: { description: Usuário logado, content: { application/json: { schema: { $ref: '#/components/schemas/Usuario' } } } }
 *       401: { description: Não autenticado }
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const { rows } = await query(`${USUARIO_SELECT} WHERE u.id = $1`, [req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Usuário não encontrado');
  res.json(serializeUsuario(rows[0]));
}));

module.exports = router;
