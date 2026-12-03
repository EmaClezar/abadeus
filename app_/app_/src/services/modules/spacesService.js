import { httpClient } from '../httpClient';
import { mapRule } from './disponibilidadesService';

export const TYPE_TO_FRONT = { COWORKING: 'cowork', LABORATORIO: 'lab', SALA_REUNIAO: 'meet', AUDITORIO: 'audit', ESTACAO: 'station' };
export const TYPE_TO_API = Object.fromEntries(Object.entries(TYPE_TO_FRONT).map(([k, v]) => [v, k]));

/* API (tabela espacos) -> formato das telas */
export function mapSpaceFromApi(e) {
  if (!e) return null;
  return {
    id: String(e.id),
    name: e.nome,
    type: TYPE_TO_FRONT[e.tipo] || 'meet',
    capacity: e.capacidade,
    location: e.localizacao || '',
    description: e.descricao || '',
    equipment: e.equipamentos || [],
    status: e.ativo ? 'active' : 'inactive',
    buffer: e.buffer_minutos,
    availability: (e.disponibilidade || []).map((r) => mapRule({ ...r, espaco_id: e.id })),
  };
}

/* Telas -> API. Só envia o que foi informado (permite PUT parcial, ex.: só { status }) */
export function mapSpaceToApi(s) {
  const b = {};
  if (s.name !== undefined) b.nome = String(s.name).trim();
  if (s.type !== undefined) b.tipo = TYPE_TO_API[s.type] || s.type;
  if (s.capacity !== undefined) b.capacidade = Number(s.capacity);
  if (s.location !== undefined) b.localizacao = s.location;
  if (s.description !== undefined) b.descricao = s.description;
  if (s.status !== undefined) b.ativo = s.status === 'active';
  if (s.equipment !== undefined) b.equipamentos = Array.isArray(s.equipment) ? s.equipment : String(s.equipment).split(',');
  return b;
}

export const spacesService = {
  async getAll() {
    const r = await httpClient.get('/espacos');
    return { ...r, data: r.data.map(mapSpaceFromApi) };
  },
  async getById(id) {
    const r = await httpClient.get(`/espacos/${id}`);
    const mapped = mapSpaceFromApi(r.data);
    return { ...r, data: { ...mapped, founded: mapped } };
  },
  async create(space) {
    const r = await httpClient.post('/espacos', mapSpaceToApi(space));
    return { ...r, data: { message: 'Espaço criado com sucesso!', created: mapSpaceFromApi(r.data) } };
  },
  async update(id, space) {
    const r = await httpClient.put(`/espacos/${id}`, mapSpaceToApi(space));
    return { ...r, data: { message: 'Espaço atualizado com sucesso!', updated: mapSpaceFromApi(r.data) } };
  },
  async remove(id) {
    const r = await httpClient.delete(`/espacos/${id}`);
    return { ...r, data: { message: r.data?.message || 'Espaço removido com sucesso!' } };
  },
};

export default spacesService;
