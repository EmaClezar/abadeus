import { httpClient } from '../httpClient';

export const LEVEL_FROM_API = { ADMIN: 'admin', GESTOR: 'manager', SOLICITANTE: 'requester', RECEPCAO: 'reception' };
export const LEVEL_TO_API = Object.fromEntries(Object.entries(LEVEL_FROM_API).map(([k, v]) => [v, k]));

/* API (tabela usuarios + empresa) -> formato das telas */
export function mapUserFromApi(u) {
  if (!u) return null;
  return {
    id: String(u.id),
    name: u.nome,
    email: u.email,
    level: LEVEL_FROM_API[u.perfil] || 'requester',
    role: u.perfil,
    company: u.empresa_nome || 'Pessoa física',
    companyId: u.empresa_id == null ? '' : String(u.empresa_id),
    kind: u.empresa_id ? 'pj' : 'pf',
    phone: u.telefone || '',
    document: u.documento || '',
    status: u.ativo ? 'active' : 'inactive',
    createdAt: u.criado_em ? u.criado_em.slice(0, 10) : '',
  };
}

/* Telas -> API (envia "senha" só quando preenchida) */
export function mapUserToApi(u) {
  const b = {};
  if (u.name !== undefined) b.nome = String(u.name).trim();
  if (u.email !== undefined) b.email = String(u.email).trim();
  if (u.phone !== undefined) b.telefone = u.phone;
  if (u.document !== undefined) b.documento = u.document;
  if (u.level !== undefined) b.perfil = LEVEL_TO_API[u.level] || u.level;
  if (u.companyId !== undefined) b.empresa_id = u.companyId === '' || u.companyId === null ? null : Number(u.companyId);
  if (u.status !== undefined) b.ativo = u.status === 'active';
  if (u.password) b.senha = u.password;
  return b;
}

export const usuariosService = {
  async getAll() {
    const r = await httpClient.get('/usuarios');
    return { ...r, data: r.data.map(mapUserFromApi) };
  },
  async getById(id) {
    const r = await httpClient.get(`/usuarios/${id}`);
    const mapped = mapUserFromApi(r.data);
    return { ...r, data: { ...mapped, founded: mapped } };
  },
  async create(user) {
    const r = await httpClient.post('/usuarios', mapUserToApi(user));
    return { ...r, data: { message: 'Usuário cadastrado com sucesso!', created: mapUserFromApi(r.data) } };
  },
  async update(id, user) {
    const r = await httpClient.put(`/usuarios/${id}`, mapUserToApi(user));
    return { ...r, data: { message: 'Usuário atualizado com sucesso!', updated: mapUserFromApi(r.data) } };
  },
  async remove(id) {
    const r = await httpClient.delete(`/usuarios/${id}`);
    return { ...r, data: { message: r.data?.message || 'Usuário removido com sucesso!' } };
  },

  /* POST /auth/login -> o token JWT fica dentro do usuário da sessão (user.token) */
  async login(email, password) {
    const r = await httpClient.post('/auth/login', { email, senha: password });
    const user = { ...mapUserFromApi(r.data.usuario), token: r.data.token };
    return { ...r, data: { message: 'Acesso realizado com sucesso!', user, token: r.data.token } };
  },

  /* POST /auth/register -> cria usuário SOLICITANTE (e a empresa, quando for pessoa jurídica) */
  async register(p) {
    const body = { nome: p.name, email: p.email, senha: p.password, telefone: p.phone, tipo: p.kind === 'pj' ? 'PJ' : 'PF' };
    if (p.kind === 'pj') {
      body.empresa = {
        razao_social: p.company.razao,
        nome_fantasia: p.company.fantasia,
        cnpj: p.company.cnpj,
        telefone: p.company.phone,
        responsavel: p.company.responsavel,
      };
    }
    const r = await httpClient.post('/auth/register', body);
    const user = { ...mapUserFromApi(r.data.usuario), token: r.data.token };
    return { ...r, data: { message: 'Cadastro realizado com sucesso!', user, token: r.data.token } };
  },
};

export default usuariosService;
