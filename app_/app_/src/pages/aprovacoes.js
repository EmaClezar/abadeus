import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Modal from '@/components/Modal';
import Field from '@/components/Field';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { occupancy } from '@/lib/availability';
import { exportCSV, fmtBR, fmtShort, initials, TODAY, pad } from '@/lib/utils';

export default function Aprovacoes() {
  const { toast } = useApp();
  const [bookings, setBookings] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [approvedToday, setApprovedToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState(null); // { booking, reason, error }

  const loadAll = async () => {
    try {
      const [b, s, st] = await Promise.all([api.get('/bookings'), api.get('/spaces'), api.get('/stats')]);
      setBookings(b.data); setSpaces(s.data); setApprovedToday(st.data.approvedToday);
    } catch (error) {
      console.error('Erro ao buscar as solicitações:', error);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadAll(); }, []);

  const spaceName = (id) => spaces.find((s) => s.id === id)?.name || '—';
  const queue = bookings.filter((b) => b.status === 'pending');

  const handleApprove = async (b) => {
    try {
      await api.put(`/bookings/${b.id}`, { status: 'approved' });
      toast(`Reserva de ${b.requester.split(' ')[0]} aprovada.`);
      loadAll();
    } catch (error) {
      console.error('Erro ao aprovar a reserva:', error);
      toast(error.message || 'Erro ao aprovar a reserva.', 'error');
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    const reason = rejecting.reason.trim();
    if (reason.length < 5) return setRejecting({ ...rejecting, error: 'Descreva o motivo (mín. 5 caracteres).' });
    try {
      await api.put(`/bookings/${rejecting.booking.id}`, { status: 'rejected', reason });
      toast('Solicitação recusada.');
      setRejecting(null);
      loadAll();
    } catch (error) {
      console.error('Erro ao recusar a reserva:', error);
      toast(error.message || 'Erro ao recusar a reserva.', 'error');
    }
  };

  const handleExport = () => {
    exportCSV('fila-aprovacoes.csv', [
      ['Solicitante', 'Empresa', 'Espaço', 'Data', 'Início', 'Fim', 'Finalidade'],
      ...queue.map((b) => [b.requester, b.company, spaceName(b.spaceId), fmtBR(b.date), b.start, b.end, b.purpose]),
    ]);
    toast('Fila exportada em CSV.');
  };

  const monthStart = `${TODAY.slice(0, 7)}-01`;
  const monthEnd = `${TODAY.slice(0, 7)}-${pad(new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7), 0).getDate())}`;
  const occ = occupancy(spaces, bookings, monthStart, monthEnd);
  const stats = [
    { value: queue.length, label: 'pendentes de avaliação', delta: 'Aguardando decisão', icon: 'clock' },
    { value: approvedToday, label: 'aprovadas hoje', delta: 'Decididas hoje', icon: 'okcircle' },
    { value: `${occ}%`, label: 'ocupação no mês', delta: 'Somente reservas aprovadas', icon: 'chart' },
    { value: spaces.filter((s) => s.status === 'active').length, label: 'espaços ativos', delta: `${spaces.length} cadastrados`, icon: 'building' },
  ];

  return (
    <Layout title="Painel de aprovações">
      <PageHead eyebrow="Administração · Operação" title="Painel de aprovações" subtitle="Priorize solicitações e acompanhe a utilização dos ambientes.">
        <button className="btn" onClick={handleExport}><Icon name="download" />Exportar fila</button>
      </PageHead>

      <div className="stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <strong>{s.value}</strong><span>{s.label}</span><em>{s.delta}</em>
            <div className="ico"><Icon name={s.icon} /></div>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="panel-title">Fila de solicitações<span className="badge badge-xs badge-wait">{queue.length} aguardando</span></div>
        {loading ? <div className="empty">Carregando…</div> : !queue.length ? <div className="empty">Tudo em dia. Não há solicitações pendentes.</div> : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Solicitante</th><th>Espaço</th><th>Data e horário</th><th>Finalidade</th><th>Ação</th></tr></thead>
              <tbody>
                {queue.map((b) => (
                  <tr key={b.id}>
                    <td><div className="person"><span className="avatar avatar-sm">{initials(b.requester)}</span><div><strong>{b.requester}</strong><small>{b.company}</small></div></div></td>
                    <td>{spaceName(b.spaceId)}</td>
                    <td>{fmtShort(b.date)} · {b.start}—{b.end}</td>
                    <td>{b.purpose}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-primary btn-sm" onClick={() => handleApprove(b)}>Aprovar</button>
                        <button className="btn btn-danger btn-sm" onClick={() => setRejecting({ booking: b, reason: '', error: '' })}>Recusar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejecting && (
        <Modal onClose={() => setRejecting(null)}>
          <h3>Recusar solicitação</h3>
          <form onSubmit={handleReject} noValidate>
            <Field as="textarea" label="Motivo (enviado ao solicitante)" placeholder="Explique o motivo da recusa" value={rejecting.reason}
              onChange={(e) => setRejecting({ ...rejecting, reason: e.target.value })} error={rejecting.error} />
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setRejecting(null)}>Voltar</button>
              <button className="btn btn-danger">Recusar</button>
            </div>
          </form>
        </Modal>
      )}
    </Layout>
  );
}
