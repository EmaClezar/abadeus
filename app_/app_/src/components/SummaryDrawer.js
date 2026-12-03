import Icon from './Icon';
import { fmtBR } from '@/lib/utils';

/* Resumo lateral do horário escolhido na agenda */
export default function SummaryDrawer({ space, selected, onClose, onContinue }) {
  return (
    <aside className="drawer" role="dialog" aria-label="Resumo da reserva">
      <div className="drawer-head">
        <div><small>Novo horário</small><h3>Resumo da reserva</h3></div>
        <button className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="x" /></button>
      </div>
      <div style={{ marginTop: 12 }}>
        <div className="kv"><span>Espaço</span><strong>{space.name}</strong></div>
        <div className="kv"><span>Data</span><strong>{fmtBR(selected.date)}</strong></div>
        <div className="kv"><span>Horário</span><strong>{selected.start} — {selected.end}</strong></div>
        <div className="kv" style={{ border: 0 }}><span>Capacidade</span><strong>{space.capacity} pessoas</strong></div>
      </div>
      <button className="btn btn-primary" onClick={onContinue}>Continuar</button>
    </aside>
  );
}
