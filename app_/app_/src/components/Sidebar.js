import { Fragment } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { useApp } from '@/context/AppContext';
import { USER_LEVELS } from '@/lib/utils';

/* Rotas por perfil (a aba de perfil leva à tela inicial de cada um) */
const ROLES = [
  { key: 'requester', label: 'Solicitante', href: '/catalogo' },
  { key: 'admin', label: 'Admin', href: '/aprovacoes' },
  { key: 'reception', label: 'Recepção', href: '/checkin' },
];

const GROUPS = [
  { title: 'Operação', items: [
    { href: '/catalogo', icon: 'grid', label: 'Catálogo de espaços' },
    { href: '/agenda', icon: 'calendar', label: 'Agenda' },
    { href: '/meus-agendamentos', icon: 'clipboard', label: 'Meus agendamentos' },
    { href: '/qr-code', icon: 'scan', label: 'QR Code' },
  ] },
  { title: 'Administração', items: [
    { href: '/aprovacoes', icon: 'check', label: 'Aprovações' },
    { href: '/espacos', icon: 'building', label: 'Espaços e regras' },
    { href: '/usuarios', icon: 'users', label: 'Usuários' },
    { href: '/relatorios', icon: 'chart', label: 'Relatórios' },
  ] },
  { title: 'Recepção', items: [
    { href: '/checkin', icon: 'scan', label: 'Check-in / Check-out' },
  ] },
];

export const ROLE_OF = (base) => {
  if (['/aprovacoes', '/espacos', '/usuarios', '/relatorios'].includes(base)) return 'admin';
  if (base === '/checkin') return 'reception';
  return 'requester';
};

export default function Sidebar({ base, open }) {
  const { user, logout } = useApp();
  const role = ROLE_OF(base);
  /* Cada perfil só enxerga o que pode usar (a API também bloqueia no servidor) */
  const canAdmin = ['admin', 'manager'].includes(user?.level);
  const canReception = canAdmin || user?.level === 'reception';
  const roles = ROLES.filter((r) => r.key === 'requester' || (r.key === 'admin' && canAdmin) || (r.key === 'reception' && canReception));
  const groups = GROUPS.filter((g) => g.title === 'Operação' || (g.title === 'Administração' && canAdmin) || (g.title === 'Recepção' && canReception));
  /* Nova reserva é um passo da agenda */
  const activeBase = base === '/nova-reserva' ? '/agenda' : base;

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} id="sidebar">
      <Link className="brand" href="/catalogo"><span className="brand-mark" aria-hidden="true" /><span>SGEC</span></Link>

      <div className="segmented segmented-sm role-tabs">
        {roles.map((r) => (
          <Link key={r.key} href={r.href} className={`seg ${role === r.key ? 'active' : ''}`}>{r.label}</Link>
        ))}
      </div>

      <nav className="nav">
        {groups.map((g) => (
          <Fragment key={g.title}>
            <p className="nav-title">{g.title}</p>
            {g.items.map((i) => (
              <Link key={i.href} href={i.href} className={activeBase === i.href ? 'active' : ''}>
                <Icon name={i.icon} />{i.label}
              </Link>
            ))}
          </Fragment>
        ))}
      </nav>

      <div className="sidebar-foot">
        <button className="btn btn-ghost btn-sm" onClick={logout}>Sair</button>
        <p>{user?.name}<br /><strong>{USER_LEVELS[user?.level]}</strong></p>
      </div>
    </aside>
  );
}
