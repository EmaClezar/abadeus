import { useState } from 'react';
import { useRouter } from 'next/router';
import Icon from './Icon';
import { useApp } from '@/context/AppContext';
import { initials } from '@/lib/utils';

/* As 9 telas do protótipo, na ordem do indicador "N de 9" */
export const SCREENS = ['/login', '/catalogo', '/agenda', '/nova-reserva', '/meus-agendamentos', '/aprovacoes', '/espacos', '/relatorios', '/checkin'];

export default function Topbar({ base, onMenu }) {
  const router = useRouter();
  const { user, notifs, markNotifsRead } = useApp();
  const [q, setQ] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);

  const idx = SCREENS.indexOf(base);
  const pages = SCREENS.slice(1);
  const step = (d) => {
    const i = pages.indexOf(base);
    router.push(pages[(i + d + pages.length) % pages.length]);
  };
  const toggleNotifs = () => {
    if (!showNotifs) markNotifsRead();
    setShowNotifs((v) => !v);
  };

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Abrir menu"><Icon name="menu" /></button>

      <label className="search">
        <Icon name="search" />
        <input
          type="search" placeholder="Buscar espaços, reservas ou pessoas" value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') router.push({ pathname: '/catalogo', query: q ? { q } : {} }); }}
        />
      </label>

      {idx > 0 && (
        <div className="pager" aria-label="Navegação entre telas">
          <button className="icon-btn" onClick={() => step(-1)} aria-label="Tela anterior"><Icon name="left" /></button>
          <span>{idx + 1} de {SCREENS.length}</span>
          <button className="icon-btn" onClick={() => step(1)} aria-label="Próxima tela"><Icon name="right" /></button>
        </div>
      )}

      <div className="top-right">
        <div className="notif-wrap">
          <button className="icon-btn" onClick={toggleNotifs} aria-label="Notificações">
            <Icon name="bell" />
            {notifs.some((n) => n.fresh) && <span className="dot" />}
          </button>
          {showNotifs && (
            <div className="popover">
              <h4>Notificações</h4>
              {notifs.slice(0, 8).map((n) => (
                <div className="n-item" key={n.id}><strong>{n.t}</strong><small>{n.s}</small></div>
              ))}
              {!notifs.length && <div className="n-item">Sem novidades.</div>}
            </div>
          )}
        </div>
        <div className="user">
          <span className="avatar">{initials(user?.name)}</span>
          <div><strong>{user?.name}</strong><small>{user?.company}</small></div>
        </div>
      </div>
    </header>
  );
}
