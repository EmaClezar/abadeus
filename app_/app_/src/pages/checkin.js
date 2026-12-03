import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

const STATUS = { next: ['Próxima', 'badge-wait'], 'in-use': ['Em uso', 'badge-ok'], done: ['Encerrada', 'badge-off'] };
const FILTERS = [['all', 'Todas'], ['next', 'Próximas'], ['in-use', 'Em uso'], ['done', 'Encerradas']];

export default function Checkin() {
  const { toast, pushNotif } = useApp();
  const [checkins, setCheckins] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [filter, setFilter] = useState('all');
  const [code, setCode] = useState('');
  const [found, setFound] = useState(null); // reserva validada
  const [error, setError] = useState('');

  const loadAll = async () => {
    try {
      const [c, s] = await Promise.all([api.get('/checkins'), api.get('/spaces')]);
      setCheckins(c.data); setSpaces(s.data);
    } catch (e) {
      console.error('Erro ao buscar as reservas do dia:', e);
    }
  };
  useEffect(() => { loadAll(); }, []);

  const spaceName = (id) => spaces.find((s) => s.id === id)?.name || '';

  const validate = async (value) => {
    setError('');
    try {
      const response = await api.get(`/checkins/${value.trim().toUpperCase()}`);
      setFound(response.data.founded);
    } catch (e) {
      setFound(null);
      setError(e.message || 'Erro ao validar o código.');
    }
  };

  const handleValidate = (e) => { e.preventDefault(); validate(code); };
  const handleScan = () => {
    const next = checkins.find((c) => c.status !== 'done');
    if (!next) return toast('Nenhuma reserva ativa para ler.', 'error');
    setCode(next.code); validate(next.code); toast('QR Code lido (simulação).');
  };

  /* Check-in: próxima → em uso | Check-out: em uso → encerrada */
  const handleAdvance = async (c) => {
    const status = c.status === 'next' ? 'in-use' : 'done';
    try {
      const response = await api.put(`/checkins/${c.code}`, { status });
      if (status === 'in-use') { toast(`Check-in realizado: ${c.who}.`); pushNotif('Check-in realizado', `${spaceName(c.spaceId)} · ${c.who}`); }
      else toast('Check-out concluído. Espaço liberado.');
      if (found?.code === c.code) setFound(response.data.updated);
      loadAll();
    } catch (e) {
      console.error('Erro ao atualizar o check-in:', e);
      toast(e.message || 'Erro ao atualizar a reserva.', 'error');
    }
  };

  const rows = checkins.filter((c) => filter === 'all' || c.status === filter);
  const ActionBtn = ({ c, block }) => {
    if (c.status === 'done') return block ? <div className="notice">Esta reserva já foi encerrada.</div> : null;
    const first = c.status === 'next';
    const label = block ? (first ? 'Confirmar check-in' : 'Finalizar uso (check-out)') : (first ? 'Check-in' : 'Check-out');
    return <button className={`btn ${first || block ? 'btn-primary' : ''} ${block ? 'btn-block' : 'btn-sm'}`} onClick={() => handleAdvance(c)}>{label}</button>;
  };

  return (
    <Layout title="Check-in e check-out">
      <PageHead eyebrow="Recepção · Operação do dia" title="Check-in e check-out" subtitle="Valide chegadas e finalize a utilização dos espaços.">
        <span className="online">Recepção online</span>
      </PageHead>

      <div className="checkin-grid">
        <div className="panel panel-pad">
          <div className="scan" role="button" tabIndex={0} onClick={handleScan} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleScan(); } }}>
            <div><Icon name="scan" /><strong>Aproxime o QR Code</strong><small>Use o leitor da recepção</small></div>
          </div>
          <form onSubmit={handleValidate} noValidate>
            <label className={`field ${error ? 'invalid' : ''}`}>
              <span>Ou digite o código da reserva</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" style={{ textTransform: 'uppercase' }} />
              {error && <small className="err">{error}</small>}
            </label>
            <button className="btn btn-primary btn-block" style={{ marginTop: 0 }}>Validar código</button>
          </form>
        </div>

        <div className="panel">
          {!found ? (
            <div className="result"><div><Icon name="badge" /><p>Valide um código para visualizar os detalhes da reserva.</p></div></div>
          ) : (
            <div className="result" style={{ placeItems: 'start' }}>
              <div className="result-card">
                <span className={`badge badge-xs ${STATUS[found.status][1]}`}>{STATUS[found.status][0]}</span>
                <h3>{spaceName(found.spaceId)}</h3>
                <div className="kv"><span>Código</span><strong>{found.code}</strong></div>
                <div className="kv"><span>Horário</span><strong>{found.start} — {found.end}</strong></div>
                <div className="kv"><span>Responsável</span><strong>{found.who}</strong></div>
                <div className="kv"><span>Empresa</span><strong>{found.company}</strong></div>
                <ActionBtn c={found} block />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-title">
          Reservas de hoje
          <div className="actions">
            {FILTERS.map(([k, l]) => <button key={k} className={`pill-btn pill-btn-sm ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
        </div>
        {!rows.length ? <div className="empty">Nenhuma reserva neste filtro.</div> : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Horário</th><th>Espaço</th><th>Responsável</th><th>Empresa</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.code}>
                    <td>{c.start} — {c.end}</td><td>{spaceName(c.spaceId)}</td><td>{c.who}</td><td>{c.company}</td>
                    <td><span className={`badge badge-xs ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span></td>
                    <td><ActionBtn c={c} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
