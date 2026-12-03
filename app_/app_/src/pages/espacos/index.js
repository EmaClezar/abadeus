import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import SpaceAction from '@/components/SpaceAction';
import AvailabilityEditor from '@/components/AvailabilityEditor';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { TYPES, TODAY } from '@/lib/utils';

export default function Espacos() {
  const { toast } = useApp();
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [availId, setAvailId] = useState('');

  const getAllSpaces = async () => {
    try {
      const response = await api.get('/spaces');
      setSpaces(response.data);
    } catch (error) {
      console.error('Erro ao buscar os espaços:', error);
      toast(error.message || 'Erro ao buscar os espaços.', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { getAllSpaces(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDuplicate = async (s) => {
    try {
      const { id, availability, ...copy } = s; // eslint-disable-line no-unused-vars
      await api.post('/spaces', { ...copy, name: `${s.name} (cópia)` });
      toast('Espaço duplicado.');
      getAllSpaces();
    } catch (error) {
      console.error('Erro ao duplicar o espaço:', error);
      toast(error.message || 'Erro ao duplicar o espaço.', 'error');
    }
  };

  const handleToggle = async (s) => {
    const next = s.status === 'active' ? 'inactive' : 'active';
    try {
      if (next === 'inactive') {
        const future = (await api.get('/bookings')).data.filter((b) => b.spaceId === s.id && b.date >= TODAY && ['approved', 'pending'].includes(b.status)).length;
        if (future && !window.confirm(`${s.name} possui ${future} reserva(s) futura(s). Desativar mesmo assim?`)) return;
      }
      await api.put(`/spaces/${s.id}`, { status: next });
      toast(`${s.name} ${next === 'active' ? 'ativado' : 'desativado'}.`);
      getAllSpaces();
    } catch (error) {
      console.error('Erro ao alterar o status:', error);
      toast(error.message || 'Erro ao alterar o status.', 'error');
    }
  };

  const availSpace = spaces.find((s) => s.id === availId) || spaces[0];

  return (
    <Layout title="Espaços e regras">
      <PageHead eyebrow="Administração · Configurações" title="Gestão de espaços e regras" subtitle="Defina capacidade, disponibilidade e regras de uso.">
        <Link className="btn btn-primary" href="/espacos/create"><Icon name="plus" />Adicionar espaço</Link>
      </PageHead>

      <div className="panel">
        {loading ? <div className="empty">Carregando…</div> : !spaces.length ? (
          <div className="empty">Nenhum espaço cadastrado. Adicione o primeiro espaço acima!</div>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Espaço</th><th>Tipo</th><th>Capacidade</th><th>Status</th><th>Equipamentos</th><th>Ações</th></tr></thead>
              <tbody>
                {spaces.map((s) => (
                  <tr key={s.id}>
                    <td><Link className="row-link" href={`/espacos/read/${s.id}`}>{s.name}</Link><span className="sub">{s.location}</span></td>
                    <td>{TYPES[s.type]?.label || s.type}</td>
                    <td>{s.capacity} pessoas</td>
                    <td><span className={`badge badge-xs ${s.status === 'active' ? 'badge-ok' : 'badge-off'}`}>{s.status === 'active' ? 'Ativo' : 'Inativo'}</span></td>
                    <td>{s.equipment?.length ? s.equipment.slice(0, 2).join(', ') : '—'}</td>
                    <td><SpaceAction pid={s.id} active={s.status === 'active'} onDuplicate={() => handleDuplicate(s)} onToggle={() => handleToggle(s)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {availSpace && (
        <div className="panel panel-pad" style={{ marginTop: 26 }}>
          <div className="toolbar">
            <div><h3>Disponibilidade semanal</h3><p className="hint">{availSpace.name} · dias e horários em que o espaço pode ser reservado.</p></div>
            <select className="spacer" value={availSpace.id} onChange={(e) => setAvailId(e.target.value)} style={{ padding: '11px 14px', border: '1px solid var(--line)', borderRadius: 12, background: '#fff' }}>
              {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <AvailabilityEditor space={availSpace} onChanged={getAllSpaces} />
        </div>
      )}
    </Layout>
  );
}
