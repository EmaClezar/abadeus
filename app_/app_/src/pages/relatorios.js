import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Icon from '@/components/Icon';
import { LineChart, Donut } from '@/components/Charts';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { occupancy, occupancyBySpace } from '@/lib/availability';
import { MONTHS, TODAY, TYPES, exportCSV, pad, toMin } from '@/lib/utils';

const COLORS = ['#0f766e', '#2563eb', '#f59e0b', '#7c3aed', '#cbd5e1'];

/* Últimos 6 meses, a partir do mês atual */
const monthOptions = () => {
  const [y, m] = TODAY.slice(0, 7).split('-').map(Number);
  return Array.from({ length: 6 }, (_, i) => { const d = new Date(y, m - 1 - i, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
};

export default function Relatorios() {
  const { toast } = useApp();
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, b] = await Promise.all([api.get('/spaces'), api.get('/bookings')]);
        setSpaces(s.data); setBookings(b.data);
      } catch (error) {
        console.error('Erro ao buscar os dados do relatório:', error);
        toast(error.message || 'Erro ao buscar os dados do relatório.', 'error');
      }
    };
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* Tudo é calculado em cima das reservas e da disponibilidade reais do banco */
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const from = `${month}-01`, to = `${month}-${pad(lastDay)}`;
  const inMonth = bookings.filter((b) => b.date >= from && b.date <= to);
  const approved = inMonth.filter((b) => b.status === 'approved');
  const decided = inMonth.filter((b) => ['approved', 'rejected'].includes(b.status));
  const hours = Math.round(approved.reduce((sum, b) => sum + (toMin(b.end) - toMin(b.start)) / 60, 0) * 10) / 10;
  const companies = new Set(inMonth.filter((b) => ['approved', 'pending'].includes(b.status)).map((b) => b.company)).size;
  const rate = decided.length ? Math.round((approved.length / decided.length) * 100) : 0;
  const occ = occupancy(spaces, bookings, from, to);

  const weekRanges = [[1, 7], [8, 14], [15, 21], [22, 28], [29, lastDay]].filter(([a]) => a <= lastDay);
  const weeks = weekRanges.map(([a, b]) => occupancy(spaces, bookings, `${month}-${pad(a)}`, `${month}-${pad(b)}`));

  const spaceType = (id) => spaces.find((s) => s.id === id)?.type;
  const live = inMonth.filter((b) => ['approved', 'pending'].includes(b.status));
  const byType = {};
  live.forEach((b) => { const t = spaceType(b.spaceId); if (t) byType[t] = (byType[t] || 0) + 1; });
  const entries = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const seg = entries.map(([t, n], i) => [TYPES[t]?.label || t, Math.round((n / live.length) * 100), COLORS[i % COLORS.length]]);
  if (seg.length) seg[seg.length - 1][1] += 100 - seg.reduce((s, x) => s + x[1], 0); // fecha em 100%

  const kpis = [
    [`${occ}%`, 'ocupação média', 'Reservas aprovadas sobre as horas disponíveis'],
    [`${hours}h`, 'horas reservadas', `${approved.length} reserva(s) aprovada(s)`],
    [companies, 'empresas solicitantes', 'Com reservas aprovadas ou pendentes'],
    [`${rate}%`, 'taxa de aprovação', `${decided.length} solicitação(ões) decidida(s)`],
  ];

  const handleExport = () => {
    exportCSV(`relatorio-${month}.csv`, [
      ['Indicador', 'Valor'],
      ['Ocupação média (%)', occ], ['Horas reservadas', hours], ['Empresas solicitantes', companies], ['Taxa de aprovação (%)', rate],
      ...weeks.map((v, i) => [`Ocupação semana ${i + 1} (%)`, v]),
      ...seg.map(([n, v]) => [`Reservas em ${n} (%)`, v]),
    ]);
    toast('Relatório exportado.');
  };

  return (
    <Layout title="Relatórios e ocupação">
      <PageHead eyebrow="Administração · Inteligência" title="Relatórios e ocupação" subtitle="Leituras consolidadas sobre demanda e utilização.">
        <select value={month} onChange={(e) => setMonth(e.target.value)} style={{ padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 12, background: '#fff' }}>
          {monthOptions().map((k) => { const [yy, mm] = k.split('-'); return <option key={k} value={k}>{MONTHS[+mm - 1]} de {yy}</option>; })}
        </select>
        <button className="btn" onClick={handleExport}><Icon name="download" />CSV</button>
      </PageHead>

      <div className="stats">
        {kpis.map(([value, label, delta]) => (
          <div className="stat" key={label}><strong>{value}</strong><span>{label}</span><em>{delta}</em></div>
        ))}
      </div>

      <div className="chart-grid">
        <div className="panel panel-pad line-chart">
          <h3>Taxa de ocupação por semana</h3><p className="hint">Percentual de horas disponíveis utilizadas</p>
          {weeks.length > 1 ? <LineChart values={weeks} /> : <div className="empty">Sem dados no período.</div>}
        </div>
        <div className="panel panel-pad">
          <h3>Reservas por tipo de espaço</h3><p className="hint">Aprovadas e pendentes no mês</p>
          {seg.length ? (
            <div className="donut-wrap">
              <Donut segments={seg} total={live.length} label="reservas" />
              <ul>{seg.map(([n, v, c]) => <li key={n}><i style={{ background: c }} />{n} {v}%</li>)}</ul>
            </div>
          ) : <div className="empty">Nenhuma reserva neste mês.</div>}
        </div>
      </div>

      <div className="panel panel-pad" style={{ marginTop: 26 }}>
        <h3>Ocupação por espaço</h3><p className="hint">Horas disponíveis ocupadas por reservas aprovadas no mês selecionado</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 20 }}>
          {occupancyBySpace(spaces, bookings, from, to).map(([name, pct]) => (
            <div key={name} style={{ display: 'grid', gridTemplateColumns: '170px 1fr 48px', gap: 14, alignItems: 'center' }}>
              <span>{name}</span>
              <div className="bar" style={{ height: 10, background: '#eef2f6' }}><b style={{ width: `${pct}%`, background: '#0f766e' }} /></div>
              <strong>{pct}%</strong>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
