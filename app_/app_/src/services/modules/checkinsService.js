import { httpClient } from '../httpClient';

const STATUS_FROM_API = { AGUARDANDO: 'next', EM_USO: 'in-use', ENCERRADO: 'done' };
const STATUS_TO_API = Object.fromEntries(Object.entries(STATUS_FROM_API).map(([k, v]) => [v, k]));

export function mapCheckin(c) {
  return {
    code: c.codigo,
    start: String(c.inicio).split('T')[1].slice(0, 5),
    end: String(c.fim).split('T')[1].slice(0, 5),
    spaceId: String(c.espaco_id),
    who: c.responsavel,
    company: c.empresa,
    status: STATUS_FROM_API[c.status] || 'next',
  };
}

export const checkinsService = {
  async getAll() {
    const r = await httpClient.get('/checkins');
    return { ...r, data: r.data.map(mapCheckin) };
  },
  async getByCode(code) {
    const r = await httpClient.get(`/checkins/${encodeURIComponent(code)}`);
    return { ...r, data: { message: 'Reserva encontrada.', founded: mapCheckin(r.data) } };
  },
  async update(code, { status }) {
    const r = await httpClient.put(`/checkins/${encodeURIComponent(code)}`, { status: STATUS_TO_API[status] || status });
    return { ...r, data: { message: 'Status atualizado.', updated: mapCheckin(r.data) } };
  },
};

export default checkinsService;
