// Regras de validação e formato de saída compartilhadas (usuários e empresas)
const bcrypt = require('bcryptjs');
const { HttpError, EMAIL_RE, digits, text, int, ts, PERFIS } = require('./helpers');

const serializeUsuario = (r) => ({
  id: r.id,
  nome: r.nome,
  email: r.email,
  documento: r.documento,
  telefone: r.telefone,
  perfil: r.perfil,
  empresa_id: r.empresa_id,
  empresa_nome: r.empresa_nome || r.empresa_razao || null,
  ativo: r.ativo,
  criado_em: ts(r.criado_em),
});

const USUARIO_SELECT = `
  SELECT u.id, u.nome, u.email, u.documento, u.telefone, u.perfil, u.empresa_id, u.ativo, u.criado_em,
         e.nome_fantasia AS empresa_nome, e.razao_social AS empresa_razao
  FROM usuarios u LEFT JOIN empresas e ON e.id = u.empresa_id`;

const serializeEmpresa = (r) => ({
  id: r.id,
  razao_social: r.razao_social,
  nome_fantasia: r.nome_fantasia,
  cnpj: r.cnpj,
  telefone: r.telefone,
  email: r.email,
  responsavel: r.responsavel,
  ativo: r.ativo,
  criado_em: ts(r.criado_em),
});

// Valida e normaliza os campos recebidos. Só inclui o que veio no body (serve para PUT parcial).
function cleanUsuario(b, creating) {
  const d = {};
  if (b.nome !== undefined) {
    d.nome = String(b.nome).trim();
    if (d.nome.length < 2) throw new HttpError(400, 'Informe o nome');
  }
  if (b.email !== undefined) {
    d.email = String(b.email).trim().toLowerCase();
    if (!EMAIL_RE.test(d.email)) throw new HttpError(400, 'Informe um e-mail válido');
  }
  if (b.documento !== undefined) {
    const doc = digits(b.documento);
    if (doc && ![11, 14].includes(doc.length)) throw new HttpError(400, 'Documento inválido: CPF tem 11 dígitos e CNPJ tem 14');
    d.documento = doc || null;
  }
  if (b.telefone !== undefined) d.telefone = text(b.telefone);
  if (b.perfil !== undefined) {
    if (!PERFIS.includes(b.perfil)) throw new HttpError(400, `perfil deve ser um destes valores: ${PERFIS.join(', ')}`);
    d.perfil = b.perfil;
  }
  if (b.empresa_id !== undefined) d.empresa_id = b.empresa_id === null || b.empresa_id === '' ? null : int(b.empresa_id, 'empresa_id');
  if (b.ativo !== undefined) d.ativo = Boolean(b.ativo);
  if (b.senha) {
    if (String(b.senha).length < 8) throw new HttpError(400, 'A senha deve ter no mínimo 8 caracteres');
    d.senha_hash = bcrypt.hashSync(String(b.senha), 10);
  }
  if (creating) {
    if (!d.nome) throw new HttpError(400, "O campo 'nome' é obrigatório");
    if (!d.email) throw new HttpError(400, "O campo 'email' é obrigatório");
    if (!d.senha_hash) throw new HttpError(400, "O campo 'senha' é obrigatório (mínimo 8 caracteres)");
    d.perfil = d.perfil || 'SOLICITANTE';
  }
  return d;
}

function cleanEmpresa(b, creating) {
  const d = {};
  if (b.razao_social !== undefined) {
    d.razao_social = String(b.razao_social).trim();
    if (d.razao_social.length < 3) throw new HttpError(400, 'Informe a razão social');
  }
  if (b.nome_fantasia !== undefined) d.nome_fantasia = text(b.nome_fantasia);
  if (b.cnpj !== undefined) {
    const c = digits(b.cnpj);
    if (c.length !== 14) throw new HttpError(400, 'CNPJ inválido: informe os 14 dígitos');
    d.cnpj = c;
  }
  if (b.telefone !== undefined) d.telefone = text(b.telefone);
  if (b.email !== undefined) {
    d.email = text(b.email);
    if (d.email && !EMAIL_RE.test(d.email)) throw new HttpError(400, 'E-mail da empresa inválido');
  }
  if (b.responsavel !== undefined) d.responsavel = text(b.responsavel);
  if (b.ativo !== undefined) d.ativo = Boolean(b.ativo);
  if (creating) {
    if (!d.razao_social) throw new HttpError(400, "O campo 'razao_social' é obrigatório");
    if (!d.cnpj) throw new HttpError(400, "O campo 'cnpj' é obrigatório");
  }
  return d;
}

module.exports = { serializeUsuario, USUARIO_SELECT, serializeEmpresa, cleanUsuario, cleanEmpresa };
