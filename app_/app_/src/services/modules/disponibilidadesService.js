import { httpClient } from '../httpClient';

export const DAYS_OF_WEEK_NAMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/* API (tabela disponibilidade) -> formato das telas */
export function mapRule(d) {
  return {
    id: String(d.id),
    spaceId: String(d.espaco_id),
    dayOfWeek: d.dia_semana,
    dayName: DAYS_OF_WEEK_NAMES[d.dia_semana],
    start: d.hora_inicio,
    end: d.hora_fim,
    external: !!d.uso_externo,
  };
}

function toApi(r) {
  const b = {};
  if (r.spaceId !== undefined) b.espaco_id = Number(r.spaceId);
  if (r.dayOfWeek !== undefined) b.dia_semana = Number(r.dayOfWeek);
  if (r.start !== undefined) b.hora_inicio = r.start;
  if (r.end !== undefined) b.hora_fim = r.end;
  if (r.external !== undefined) b.uso_externo = Boolean(r.external);
  return b;
}

export const disponibilidadesService = {
  async getAll() {
    const r = await httpClient.get('/disponibilidade');
    return { ...r, data: r.data.map(mapRule) };
  },
  async getById(id) {
    const r = await httpClient.get(`/disponibilidade/${id}`);
    return { ...r, data: mapRule(r.data) };
  },
  async create(rule) {
    const r = await httpClient.post('/disponibilidade', toApi(rule));
    return { ...r, data: { message: 'Disponibilidade cadastrada!', created: mapRule(r.data) } };
  },
  async update(id, rule) {
    const r = await httpClient.put(`/disponibilidade/${id}`, toApi(rule));
    return { ...r, data: { message: 'Disponibilidade atualizada!', updated: mapRule(r.data) } };
  },
  async remove(id) {
    const r = await httpClient.delete(`/disponibilidade/${id}`);
    return { ...r, data: { message: r.data?.message || 'Disponibilidade removida!' } };
  },
};

export default disponibilidadesService;
