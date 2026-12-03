const jwt = require('jsonwebtoken');
const { query } = require('../db/db');
const { asyncHandler, HttpError } = require('../utils/helpers');

const SECRET = () => process.env.JWT_SECRET || 'troque-este-segredo';
const signToken = (usuario) => jwt.sign({ id: usuario.id }, SECRET(), { expiresIn: '8h' });

// Valida o token e carrega o usuário atual do banco (assim perfil/ativo sempre estão atualizados)
const authenticate = asyncHandler(async (req, res, next) => {
  if (process.env.REQUIRE_AUTH === 'false') {
    req.user = { id: null, perfil: 'ADMIN' };
    return next();
  }
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Token não informado');

  let payload;
  try { payload = jwt.verify(token, SECRET()); } catch { throw new HttpError(401, 'Token inválido ou expirado'); }

  const { rows } = await query('SELECT id, nome, email, perfil, ativo FROM usuarios WHERE id = $1', [payload.id]);
  if (!rows[0] || !rows[0].ativo) throw new HttpError(401, 'Usuário inexistente ou inativo');
  req.user = rows[0];
  next();
});

const requireRole = (...perfis) => (req, res, next) =>
  perfis.includes(req.user?.perfil) ? next() : res.status(403).json({ error: 'Você não tem permissão para esta ação' });

const staff = requireRole('ADMIN', 'GESTOR');

module.exports = { authenticate, requireRole, staff, signToken };
