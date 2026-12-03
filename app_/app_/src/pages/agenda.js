import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Icon from '@/components/Icon';
import SummaryDrawer from '@/components/SummaryDrawer';
import { WeekView, DayView, MonthView } from '@/components/Calendar';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { MONTHS, TODAY, parseISO, toISO, pad } from '@/lib/utils';

export default function Agenda() {
  const router = useRouter();
  const { user } = useApp();
  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spaceId, setSpaceId] = useState('');
  const [mode, setMode] = useState('week'); // month | week | day
  const [anchor, setAnchor] = useState(TODAY);
  const [selected, setSelected] = useState(null); // estado elevado: a página guarda, o calendário só dispara onPick

  useEffect(() => {
    const load = async () => {
      try {
        const [s, b] = await Promise.all([api.get('/spaces'), api.get('/bookings')]);
        setSpaces(s.data);
        setBookings(b.data);
      } catch (error) {
        console.error('Erro ao buscar a agenda:', error);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (router.isReady && router.query.espaco) setSpaceId(String(router.query.espaco));
  }, [router.isReady, router.query.espaco]);

  const activeSpaces = spaces.filter((s) => s.status === 'active');
  const space = spaces.find((s) => s.id === spaceId && s.status === 'active') || activeSpaces[0];

  if (!space) {
    return <Layout title="Agenda"><div className="empty panel">{spaces.length ? 'Nenhum espaço ativo.' : 'Carregando agenda…'}</div></Layout>;
  }

  const a = parseISO(anchor);
  const shift = (dir) => {
    const d = parseISO(anchor);
    if (mode === 'month') d.setMonth(d.getMonth() + dir);
    else if (mode === 'week') d.setDate(d.getDate() + 7 * dir);
    else d.setDate(d.getDate() + dir);
    setAnchor(toISO(d)); setSelected(null);
  };
  const handlePick = (date, hour) => setSelected({ spaceId: space.id, date, start: `${pad(hour)}:00`, end: `${pad(hour + 1)}:00` });
  const handleContinue = () => router.push({ pathname: '/nova-reserva', query: { espaco: space.id, data: selected.date, inicio: selected.start, fim: selected.end } });

  const common = { space, bookings, userEmail: user?.email, anchor };

  return (
    <Layout title="Agenda de disponibilidade">
      <PageHead eyebrow="Solicitações · Agenda" title="Agenda de disponibilidade" subtitle={`${space.name} · ${MONTHS[a.getMonth()]} de ${a.getFullYear()}`}>
        <button className="icon-btn btn" onClick={() => shift(-1)} aria-label="Anterior"><Icon name="left" /></button>
        <button className="btn" onClick={() => { setAnchor(TODAY); setSelected(null); }}><strong>Hoje</strong></button>
        <button className="icon-btn btn" onClick={() => shift(1)} aria-label="Próximo"><Icon name="right" /></button>
      </PageHead>

      <div className="panel panel-pad toolbar">
        {[['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia']].map(([k, l]) => (
          <button key={k} className={`pill-btn ${mode === k ? 'active' : ''}`} onClick={() => { setMode(k); setSelected(null); }}>{l}</button>
        ))}
        <select aria-label="Espaço" value={space.id} onChange={(e) => { setSpaceId(e.target.value); setSelected(null); }}
          style={{ padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 12, background: '#fff' }}>
          {activeSpaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="spacer legend">
          <span><i style={{ background: '#cdeed9' }} />Livre</span>
          <span><i style={{ background: '#e5eaf1' }} />Ocupado</span>
          <span>Intervalos de 15 min incluídos</span>
        </div>
      </div>

      {mode === 'week' && <WeekView {...common} selected={selected} onPick={handlePick} />}
      {mode === 'day' && <DayView {...common} selected={selected} onPick={handlePick} />}
      {mode === 'month' && <MonthView {...common} onPickDay={(iso) => { setAnchor(iso); setMode('day'); setSelected(null); }} />}

      {selected && <SummaryDrawer space={space} selected={selected} onClose={() => setSelected(null)} onContinue={handleContinue} />}
    </Layout>
  );
}
