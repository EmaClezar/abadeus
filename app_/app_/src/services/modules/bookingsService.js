import { httpClient } from '../httpClient';

const STATUS_FROM_API = { PENDENTE: 'pending', APROVADA: 'approved', RECUSADA: 'rejected', CANCELADA: 'cancelled' };
const STATUS_TO_API = Object.fromEntries(Object.entries(STATUS_FROM_API).map(([k, v]) => [v, k]));

/* API (tabela reservas + joins) -> formato das telas. inicio/fim chegam como "YYYY-MM-DDTHH:mm:ss" sem fuso. */
export function mapBookingFromApi(r) {
  if (!r) return null;
  const [date, startTime] = String(r.inicio).split('T');
  const endTime = String(r.fim).split('T')[1];
  return {
    id: String(r.id),
    spaceId: String(r.espaco_id),
    userId: String(r.solicitante_id),
    date,
    start: startTime.slice(0, 5),
    end: endTime.slice(0, 5),
    attendees: r.quantidade_pessoas,
    purpose: r.finalidade || 'Reservado',
    notes: r.observacoes || '',
    status: STATUS_FROM_API[r.status] || 'pending',
    reason: r.justificativa || '',
    requester: r.solicitante_nome || 'Reservado',
    company: r.empresa_nome || 'Pessoa física',
    email: r.solicitante_email || '',
    code: r.codigo,
    spaceName: r.espaco_nome,
  };
}

/* Telas -> API. Só envia o que foi informado (aprovar = { status }, recusar = { status, reason }) */
export function mapBookingToApi(b) {
  const out = {};
  if (b.spaceId !== undefined) out.espaco_id = Number(b.spaceId);
  if (b.date && b.start) out.inicio = `${b.date}T${b.start}:00`;
  if (b.date && b.end) out.fim = `${b.date}T${b.end}:00`;
  if (b.attendees !== undefined) out.quantidade_pessoas = Number(b.attendees);
  if (b.purpose !== undefined) out.finalidade = b.purpose;
  if (b.notes !== undefined) out.observacoes = b.notes;
  if (b.status !== undefined) out.status = STATUS_TO_API[b.status] || b.status;
  if (b.reason !== undefined) out.justificativa = b.reason;
  return out;
}

export const bookingsService = {
  async getAll() {
    const r = await httpClient.get('/reservas');
    return { ...r, data: r.data.map(mapBookingFromApi) };
  },
  async getById(id) {
    const r = await httpClient.get(`/reservas/${id}`);
    const mapped = mapBookingFromApi(r.data);
    return { ...r, data: { ...mapped, founded: mapped } };
  },
  async create(booking) {
    const r = await httpClient.post('/reservas', mapBookingToApi(booking));
    return { ...r, data: { message: 'Reserva criada com sucesso!', created: mapBookingFromApi(r.data) } };
  },
  async update(id, booking) {
    const r = await httpClient.put(`/reservas/${id}`, mapBookingToApi(booking));
    return { ...r, data: { message: 'Reserva atualizada com sucesso!', updated: mapBookingFromApi(r.data) } };
  },
  async remove(id) {
    const r = await httpClient.delete(`/reservas/${id}`);
    return { ...r, data: { message: r.data?.message || 'Reserva removida com sucesso!' } };
  },
};

export default bookingsService;
