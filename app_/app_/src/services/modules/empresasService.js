import { httpClient } from '../httpClient';

export function mapEmpresaFromApi(e) {
  if (!e) return null;
  return {
    id: String(e.id),
    name: e.nome_fantasia || e.razao_social,
    razao: e.razao_social,
    fantasia: e.nome_fantasia || '',
    cnpj: e.cnpj || '',
    phone: e.telefone || '',
    email: e.email || '',
    responsavel: e.responsavel || '',
    status: e.ativo ? 'active' : 'inactive',
  };
}

function toApi(e) {
  const b = {};
  if (e.razao !== undefined) b.razao_social = e.razao;
  if (e.fantasia !== undefined) b.nome_fantasia = e.fantasia;
  if (e.cnpj !== undefined) b.cnpj = e.cnpj;
  if (e.phone !== undefined) b.telefone = e.phone;
  if (e.email !== undefined) b.email = e.email;
  if (e.responsavel !== undefined) b.responsavel = e.responsavel;
  if (e.status !== undefined) b.ativo = e.status === 'active';
  return b;
}

export const empresasService = {
  async getAll() {
    const r = await httpClient.get('/empresas');
    return { ...r, data: r.data.map(mapEmpresaFromApi) };
  },
  async getById(id) {
    const r = await httpClient.get(`/empresas/${id}`);
    const mapped = mapEmpresaFromApi(r.data);
    return { ...r, data: { ...mapped, founded: mapped } };
  },
  async create(empresa) {
    const r = await httpClient.post('/empresas', toApi(empresa));
    return { ...r, data: { message: 'Empresa cadastrada com sucesso!', created: mapEmpresaFromApi(r.data) } };
  },
  async update(id, empresa) {
    const r = await httpClient.put(`/empresas/${id}`, toApi(empresa));
    return { ...r, data: { message: 'Empresa atualizada com sucesso!', updated: mapEmpresaFromApi(r.data) } };
  },
  async remove(id) {
    const r = await httpClient.delete(`/empresas/${id}`);
    return { ...r, data: { message: r.data?.message || 'Empresa removida com sucesso!' } };
  },
};

export default empresasService;
