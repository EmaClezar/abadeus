import { useState } from 'react';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { DOW } from '@/lib/utils';

const DAY_NAMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/* Disponibilidade semanal do espaço (tabela "disponibilidade"): em quais dias e horários ele pode ser reservado */
export default function AvailabilityEditor({ space, onChanged }) {
  const { toast } = useApp();
  const [form, setForm] = useState({ dayOfWeek: '1', start: '08:00', end: '18:00', external: true });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post('/disponibilidades', { spaceId: space.id, ...form, dayOfWeek: Number(form.dayOfWeek) });
      toast('Disponibilidade adicionada.');
      onChanged();
    } catch (error) {
      toast(error.message || 'Erro ao adicionar a disponibilidade.', 'error');
    }
  };

  const handleRemove = async (rule) => {
    try {
      await api.delete(`/disponibilidades/${rule.id}`);
      toast('Disponibilidade removida.');
      onChanged();
    } catch (error) {
      toast(error.message || 'Erro ao remover a disponibilidade.', 'error');
    }
  };

  /* Atalho: segunda a sexta, 08:00–18:00 (dias que já existirem são ignorados pela API) */
  const handleWeekdays = async () => {
    const results = await Promise.allSettled([1, 2, 3, 4, 5].map((d) => api.post('/disponibilidades', { spaceId: space.id, dayOfWeek: d, start: '08:00', end: '18:00', external: true })));
    const created = results.filter((r) => r.status === 'fulfilled').length;
    toast(created ? `${created} dia(s) adicionado(s).` : 'Esses dias já estavam cadastrados.');
    onChanged();
  };

  const rules = [...(space.availability || [])].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.start.localeCompare(b.start));

  return (
    <>
      {!rules.length ? (
        <div className="empty" style={{ padding: '22px 0' }}>Este espaço ainda não tem horários liberados — por isso ele aparece como &quot;Fechado&quot; na agenda.</div>
      ) : (
        <div className="table-wrap" style={{ marginTop: 18 }}>
          <table className="t">
            <thead><tr><th>Dia</th><th>Início</th><th>Fim</th><th>Uso externo</th><th /></tr></thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td>{DAY_NAMES[r.dayOfWeek]}</td><td>{r.start}</td><td>{r.end}</td>
                  <td><span className={`badge badge-xs ${r.external ? 'badge-ok' : 'badge-off'}`}>{r.external ? 'Permitido' : 'Só interno'}</span></td>
                  <td><button className="btn btn-sm btn-danger" onClick={() => handleRemove(r)}>Remover</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={handleAdd} className="toolbar" style={{ marginTop: 18, alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <label className="field" style={{ margin: 0 }}><span>Dia</span>
          <select name="dayOfWeek" value={form.dayOfWeek} onChange={handleChange}>
            {DAY_NAMES.map((n, i) => <option key={n} value={i}>{DOW[i]} · {n}</option>)}
          </select>
        </label>
        <label className="field" style={{ margin: 0 }}><span>Início</span><input type="time" name="start" value={form.start} onChange={handleChange} required /></label>
        <label className="field" style={{ margin: 0 }}><span>Fim</span><input type="time" name="end" value={form.end} onChange={handleChange} required /></label>
        <label className="check" style={{ marginBottom: 12 }}><input type="checkbox" name="external" checked={form.external} onChange={handleChange} /> Permite uso externo</label>
        <button className="btn btn-primary">Adicionar</button>
        <button type="button" className="btn" onClick={handleWeekdays}>Seg–Sex, 08:00–18:00</button>
      </form>
    </>
  );
}
