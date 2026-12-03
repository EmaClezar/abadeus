import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Modal from '@/components/Modal';
import PseudoQR from '@/components/PseudoQR';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { BOOKING_STATUS, TODAY, fmtBR, fmtLong, pad } from '@/lib/utils';

const prevMonth = () => { const [y, m] = TODAY.slice(0, 7).split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

export default function MeusAgendamentos() {
  const { user, toast } = useApp();
  const [bookings, setBookings] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: '', period: 'month', status: '' });
  const [details, setDetails] = useState(null); // reserva aberta no modal
  const [toCancel, setToCancel] = useState(null);

  const loadAll = async () => {
    try {
      const [b, s] = await Promise.all([api.get('/bookings'), api.get('/spaces')]);
      setBookings(b.data);
      setSpaces(s.data);
    } catch (error) {
      console.error('Erro ao buscar os agendamentos:', error);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadAll(); }, []);

  const spaceOf = (id) => spaces.find((s) => s.id === id);
  const handleChange = (e) => setFilters({ ...filters, [e.target.name]: e.target.value });

  const rows = bookings
    .filter((b) => !user?.email || b.email === user.email || b.userId === user?.id || b.user_id === user?.id)
    .filter((b) => {
      const t = filters.q.trim().toLowerCase();
      if (filters.status && b.status !== filters.status) return false;
      if (filters.period === 'month' && b.date && !b.date.startsWith(TODAY.slice(0, 7))) return false;
      if (filters.period === 'prev' && b.date && !b.date.startsWith(prevMonth())) return false;
      if (t && !`${spaceOf(b.spaceId)?.name || ''} ${b.purpose || ''}`.toLowerCase().includes(t)) return false;
      return true;
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const handleCancelBooking = async () => {
    try {
      const response = await api.put(`/bookings/${toCancel.id}`, { status: 'cancelled' });
      toast('Reserva cancelada.');
      console.info(response.data.message);
      setToCancel(null); setDetails(null);
      loadAll();
    } catch (error) {
      console.error('Erro ao cancelar a reserva:', error);
      toast(error.message || 'Erro ao cancelar a reserva.', 'error');
    }
  };

  return (
    <Layout title="Meus agendamentos">
      <PageHead eyebrow="Solicitações · Histórico" title="Meus agendamentos" subtitle="Acompanhe suas reservas e ações pendentes.">
        <Link className="btn btn-primary" href="/nova-reserva"><Icon name="plus" />Nova solicitação</Link>
      </PageHead>

      <div className="panel">
        <div className="filters" style={{ padding: '20px 24px', margin: 0, borderBottom: '1px solid var(--line)' }}>
          <label className="search" style={{ height: 48, flex: '0 1 300px' }}><Icon name="search" />
            <input type="search" name="q" placeholder="Buscar agendamentos" value={filters.q} onChange={handleChange} />
          </label>
          <select name="period" value={filters.period} onChange={handleChange} style={{ height: 48 }}>
            <option value="month">Este mês</option><option value="prev">Mês anterior</option><option value="all">Todo o período</option>
          </select>
          <select name="status" value={filters.status} onChange={handleChange} style={{ height: 48 }}>
            <option value="">Todos os status</option>
            {Object.entries(BOOKING_STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
          </select>
        </div>

        {loading ? <div className="empty">Carregando…</div> : !rows.length ? <div className="empty">Nenhum agendamento encontrado.</div> : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Espaço</th><th>Data e horário</th><th>Finalidade</th><th>Solicitante</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((b) => {
                  const sp = spaceOf(b.spaceId);
                  const [label, cls] = BOOKING_STATUS[b.status] || ['Pendente', 'badge-wait'];
                  return (
                    <tr key={b.id}>
                      <td><strong>{sp?.name}</strong>{sp?.type === 'meet' && <span className="sub">Sala de Reunião</span>}</td>
                      <td>{fmtLong(b.date)}<span className="time">{b.start} — {b.end}</span></td>
                      <td>{b.purpose}</td>
                      <td>{b.requester}</td>
                      <td><span className={`badge badge-xs ${cls}`}>{label}</span></td>
                      <td>
                        {b.status === 'pending'
                          ? <button className="btn btn-danger btn-sm" onClick={() => setToCancel(b)}>Cancelar</button>
                          : <button className="btn btn-sm" onClick={() => setDetails(b)}>Ver detalhes</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {details && (
        <Modal onClose={() => setDetails(null)}>
          <h3>{spaceOf(details.spaceId)?.name}</h3>
          <span className={`badge badge-xs ${BOOKING_STATUS[details.status][1]}`}>{BOOKING_STATUS[details.status][0]}</span>
          <div style={{ marginTop: 14 }}>
            <div className="kv"><span>Data</span><strong>{fmtBR(details.date)}</strong></div>
            <div className="kv"><span>Horário</span><strong>{details.start} — {details.end}</strong></div>
            <div className="kv"><span>Finalidade</span><strong>{details.purpose}</strong></div>
            <div className="kv"><span>Participantes</span><strong>{details.attendees}</strong></div>
            <div className="kv"><span>Local</span><strong>{spaceOf(details.spaceId)?.location}</strong></div>
            {details.notes && <div className="kv"><span>Observações</span><strong>{details.notes}</strong></div>}
            {details.status === 'rejected' && <div className="notice" style={{ background: '#fde4e4', color: '#b42318' }}>Motivo da recusa: {details.reason || 'não informado'}</div>}
          </div>
          {details.status === 'approved' && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <PseudoQR code={details.code} />
              <p style={{ fontWeight: 700, letterSpacing: '.08em', marginTop: 6 }}>{details.code}</p>
              <p className="hint-line" style={{ fontSize: 12.5 }}>Apresente este código na recepção. QR ilustrativo da demonstração.</p>
            </div>
          )}
          <div className="modal-actions">
            {['approved', 'pending'].includes(details.status) && details.date >= TODAY && (
              <button className="btn btn-danger" onClick={() => setToCancel(details)}>Cancelar reserva</button>
            )}
            <button className="btn" onClick={() => setDetails(null)}>Fechar</button>
          </div>
        </Modal>
      )}

      {toCancel && (
        <Modal onClose={() => setToCancel(null)}>
          <h3>Cancelar reserva?</h3>
          <p style={{ color: 'var(--ink-2)' }}>{spaceOf(toCancel.spaceId)?.name} · {fmtBR(toCancel.date)} · {toCancel.start}—{toCancel.end}. O horário voltará a ficar disponível.</p>
          <div className="modal-actions">
            <button className="btn" onClick={() => setToCancel(null)}>Manter</button>
            <button className="btn btn-danger" onClick={handleCancelBooking}>Cancelar reserva</button>
          </div>
        </Modal>
      )}
    </Layout>
  );
}
