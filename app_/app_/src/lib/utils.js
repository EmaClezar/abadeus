/* Utilidades puras (datas, máscaras, validações, CSV) e constantes do domínio */

export const pad = (n) => String(n).padStart(2, '0');

/* "Hoje" no horário local do navegador (YYYY-MM-DD) */
const _now = new Date();
export const TODAY = `${_now.getFullYear()}-${pad(_now.getMonth() + 1)}-${pad(_now.getDate())}`;
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const MON_ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const HOURS_DAY = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const HOURS_WEEK = HOURS_DAY;
export const OPEN = 8 * 60;
export const CLOSE = 18 * 60;

export const TYPES = {
  lab: { label: 'Laboratório', badge: 'badge-lab' },
  meet: { label: 'Sala de Reunião', badge: 'badge-meet' },
  cowork: { label: 'Coworking', badge: 'badge-cowork' },
  audit: { label: 'Auditório', badge: 'badge-audit' },
  station: { label: 'Estação de trabalho', badge: 'badge-station' },
};
export const IMG = {
  lab: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=900&q=70',
  meet: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=900&q=70',
  cowork: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=70',
};
IMG.audit = IMG.meet;
IMG.station = IMG.cowork;
export const BOOKING_STATUS = {
  approved: ['Aprovado', 'badge-ok'],
  pending: ['Pendente', 'badge-wait'],
  rejected: ['Recusado', 'badge-no'],
  cancelled: ['Cancelado', 'badge-off'],
};
export const USER_LEVELS = { requester: 'Solicitante', admin: 'Administrador', manager: 'Gestor', reception: 'Recepção' };

/* ---------- Datas ---------- */
export const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
export const mondayOf = (iso) => { const d = parseISO(iso); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return toISO(d); };
export const fmtBR = (iso) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
export const fmtShort = (iso) => { const d = parseISO(iso); return `${pad(d.getDate())} ${MON_ABR[d.getMonth()]}`; };
export const fmtLong = (iso) => { const d = parseISO(iso); return `${pad(d.getDate())} ${MON_ABR[d.getMonth()]} ${d.getFullYear()}`; };
export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/* ---------- Texto ---------- */
export const initials = (n = '') =>
  n.trim().split(/\s+/).filter(Boolean).map((p, i, a) => (i === 0 || i === a.length - 1 ? p[0] : '')).join('').toUpperCase().slice(0, 2);
export const hashStr = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
export const genCode = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = 'SGEC-'; for (let i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return s; };
export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ---------- Validações e máscaras ---------- */
export const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export function validCNPJ(raw) {
  const c = raw.replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len) => { let sum = 0, pos = len - 7; for (let i = len; i >= 1; i--) { sum += c[len - i] * pos--; if (pos < 2) pos = 9; } const r = sum % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +c[12] && calc(13) === +c[13];
}
export const maskCNPJ = (v) => {
  v = v.replace(/\D/g, '').slice(0, 14);
  return v.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
};
export const maskPhone = (v) => {
  v = v.replace(/\D/g, '').slice(0, 11);
  if (v.length <= 2) return v ? `(${v}` : '';
  if (v.length <= 6) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  if (v.length <= 10) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
  return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
};

/* ---------- CSV ---------- */
export function exportCSV(name, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
