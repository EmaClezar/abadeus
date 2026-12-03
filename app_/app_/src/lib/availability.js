import { HOURS_DAY, TODAY, parseISO, toISO, toMin } from './utils';

/* Regras semanais do espaço (tabela "disponibilidade" do banco): space.availability = [{ dayOfWeek, start, end }] */
export const rulesFor = (space, dow) => (space.availability || []).filter((r) => r.dayOfWeek === dow);
export const hasRules = (space, dow) => rulesFor(space, dow).length > 0;
const covers = (space, dow, a, b) => rulesFor(space, dow).some((r) => toMin(r.start) <= a && toMin(r.end) >= b);

export function bookingAt(bookings, spaceId, iso, a, b, statuses = ['approved', 'pending']) {
  return bookings.find(
    (k) => k.spaceId === spaceId && k.date === iso && statuses.includes(k.status) && toMin(k.start) < b && toMin(k.end) > a,
  );
}

/* Estado de uma hora específica: free | busy | past | closed */
export function slotInfo(space, bookings, iso, hour, userEmail) {
  const dow = parseISO(iso).getDay();
  if (space.status !== 'active') return { state: 'busy', label: 'Inativo' };
  if (!covers(space, dow, hour * 60, hour * 60 + 60)) return { state: 'closed', label: 'Fechado' };
  if (iso < TODAY) return { state: 'past', label: '—' };
  const b = bookingAt(bookings, space.id, iso, hour * 60, hour * 60 + 60);
  if (b) return { state: 'busy', label: b.status === 'pending' ? 'Pendente' : b.email && b.email === userEmail ? 'Sua reserva' : 'Ocupado' };
  return { state: 'free', label: 'Disponível' };
}

/* Valida um intervalo completo; devolve o texto do problema ou null (a API valida de novo no servidor) */
export function checkRange(space, bookings, iso, start, end, userEmail) { // eslint-disable-line no-unused-vars
  const a = toMin(start), b = toMin(end);
  if (iso < TODAY) return 'A data escolhida já passou.';
  if (b <= a) return 'O horário final deve ser depois do inicial.';
  if (space.status !== 'active') return 'Este espaço está inativo.';
  const dow = parseISO(iso).getDay();
  if (!hasRules(space, dow)) return 'Este espaço não funciona neste dia da semana.';
  if (!covers(space, dow, a, b)) {
    const faixas = rulesFor(space, dow).map((r) => `${r.start}–${r.end}`).join(' e ');
    return `Neste dia o espaço funciona das ${faixas}.`;
  }
  const clash = bookingAt(bookings, space.id, iso, a, b);
  if (clash) return clash.status === 'pending' ? 'Já existe uma solicitação pendente neste horário.' : 'Horário ocupado por outra reserva.';
  return null;
}

/* % de horas disponíveis (conforme a disponibilidade semanal) ocupadas por reservas APROVADAS no período [fromIso, toIso] */
export function occupancy(spaces, bookings, fromIso, toIso) {
  let total = 0, busy = 0;
  for (const d = parseISO(fromIso); toISO(d) <= toIso; d.setDate(d.getDate() + 1)) {
    const iso = toISO(d), dow = d.getDay();
    for (const s of spaces) {
      if (s.status !== 'active') continue;
      for (const h of HOURS_DAY) {
        if (!covers(s, dow, h * 60, h * 60 + 60)) continue;
        total++;
        if (bookingAt(bookings, s.id, iso, h * 60, h * 60 + 60, ['approved'])) busy++;
      }
    }
  }
  return total ? Math.round((busy / total) * 100) : 0;
}

export function occupancyBySpace(spaces, bookings, fromIso, toIso) {
  return spaces.filter((s) => s.status === 'active').map((s) => [s.name, occupancy([s], bookings, fromIso, toIso)]);
}
