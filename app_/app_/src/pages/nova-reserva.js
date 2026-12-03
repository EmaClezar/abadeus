import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Field from '@/components/Field';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { checkRange } from '@/lib/availability';
import { TYPES, TODAY, fmtBR } from '@/lib/utils';

export default function NovaReserva() {
  const router = useRouter();
  const { user, toast, pushNotif } = useApp();
  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [errors, setErrors] = useState({});
  const [booking, setBooking] = useState({
    spaceId: '', date: TODAY, start: '08:00', end: '09:00', attendees: 4, purpose: '', notes: '',
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [s, b] = await Promise.all([api.get('/spaces'), api.get('/bookings')]);
        setSpaces(s.data.filter((x) => x.status === 'active'));
        setBookings(b.data);
      } catch (error) {
        console.error('Erro ao buscar os dados da reserva:', error);
      }
    };
    load();
  }, []);

  /* Vem preenchido quando o usuário clica num horário da agenda (?espaco&data&inicio&fim) */
  useEffect(() => {
    if (!router.isReady) return;
    const { espaco, data, inicio, fim } = router.query;
    setBooking((b) => ({ ...b, ...(espaco && { spaceId: String(espaco) }), ...(data && { date: String(data) }), ...(inicio && { start: String(inicio) }), ...(fim && { end: String(fim) }) }));
  }, [router.isReady, router.query]);

  const space = spaces.find((s) => s.id === booking.spaceId) || spaces[0];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setBooking({ ...booking, [name]: name === 'attendees' ? Number(value) : value });
  };

  const problem = space && booking.date && booking.start && booking.end
    ? checkRange(space, bookings, booking.date, booking.start, booking.end, user?.email)
    : 'Preencha data e horários.';

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    const err = {};
    if (!booking.date) err.date = 'Informe a data.';
    if (!booking.purpose.trim()) err.purpose = 'Descreva a finalidade.';
    if (booking.attendees < 1) err.attendees = 'Informe ao menos 1 participante.';
    else if (space && booking.attendees > space.capacity) err.attendees = `Capacidade máxima: ${space.capacity}.`;
    if (problem) err.time = problem;
    setErrors(err);
    if (Object.keys(err).length) return;

    try {
      await api.post('/bookings', {
        spaceId: space.id, date: booking.date, start: booking.start, end: booking.end,
        attendees: booking.attendees, purpose: booking.purpose.trim(), notes: booking.notes,
        requester: user.name, company: user.company, email: user.email, status: 'pending',
      });
      pushNotif('Solicitação enviada', `${space.name} · ${fmtBR(booking.date)}, ${booking.start}`);
      toast('Solicitação enviada para aprovação.');
      router.push('/meus-agendamentos');
    } catch (error) {
      console.error('Erro ao criar a reserva:', error);
      const msg = error.data?.message || error.response?.data?.message || error.message || 'Erro ao criar a reserva.';
      toast(msg, 'error');
    }
  };

  if (!space) return <Layout title="Nova reserva"><div className="empty panel">Carregando…</div></Layout>;

  return (
    <Layout title="Nova reserva">
      <PageHead eyebrow="Solicitações · Nova reserva" title="Solicitar reserva" subtitle="Preencha os dados. A solicitação segue para aprovação da administração." />

      <form className="form-grid" onSubmit={handleCreateBooking} noValidate>
        <div className="panel panel-pad">
          <Field as="select" label="Espaço" name="spaceId" value={space.id} onChange={handleChange}>
            {spaces.map((s) => <option key={s.id} value={s.id}>{s.name} · {TYPES[s.type].label}</option>)}
          </Field>
          <div className="grid-2">
            <Field label="Data" name="date" type="date" min={TODAY} value={booking.date} onChange={handleChange} error={errors.date} />
            <Field label="Participantes" name="attendees" type="number" min="1" value={booking.attendees} onChange={handleChange} error={errors.attendees} />
          </div>
          <div className="grid-2">
            <Field label="Início" name="start" type="time" step="900" min="08:00" max="18:00" value={booking.start} onChange={handleChange} />
            <Field label="Término" name="end" type="time" step="900" min="08:00" max="18:00" value={booking.end} onChange={handleChange} error={errors.time} />
          </div>
          <Field label="Finalidade" name="purpose" maxLength={80} placeholder="Ex.: Alinhamento trimestral" value={booking.purpose} onChange={handleChange} error={errors.purpose} />
          <Field as="textarea" label="Observações (opcional)" name="notes" placeholder="Necessidades de equipamento, layout, acessibilidade…" value={booking.notes} onChange={handleChange} />
          <div className="actions">
            <button className="btn btn-primary" style={{ padding: '14px 26px' }}>Enviar solicitação</button>
            <Link className="btn" href="/agenda">Voltar à agenda</Link>
          </div>
        </div>

        <aside className="panel panel-pad summary">
          <p className="eyebrow">Resumo</p>
          <h3 style={{ margin: '8px 0 10px' }}>{space.name}</h3>
          <div className="kv"><span>Data</span><strong>{booking.date ? fmtBR(booking.date) : '—'}</strong></div>
          <div className="kv"><span>Horário</span><strong>{booking.start || '—'} — {booking.end || '—'}</strong></div>
          <div className="kv"><span>Local</span><strong>{space.location}</strong></div>
          <div className="kv"><span>Capacidade</span><strong>{space.capacity} pessoas</strong></div>
          {problem
            ? <div className="notice" style={{ background: '#fdf1c9', color: '#8a5a00' }}>{problem}</div>
            : <div className="notice">Horário disponível. Sua solicitação ficará pendente até a aprovação.</div>}
        </aside>
      </form>
    </Layout>
  );
}
