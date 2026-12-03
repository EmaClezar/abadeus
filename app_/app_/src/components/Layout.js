import { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useApp } from '@/context/AppContext';

/* Casca das páginas internas: protege a rota, monta menu lateral e topo */
export default function Layout({ title, children }) {
  const router = useRouter();
  const { user, ready } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const base = '/' + (router.pathname.split('/')[1] || '');

  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);

  useEffect(() => { setMenuOpen(false); }, [router.asPath]);

  if (!ready || !user) return <div className="app-loading">Carregando…</div>;

  return (
    <>
      <Head><title>{`${title} · SGEC`}</title></Head>
      <div className="app">
        <Sidebar base={base} open={menuOpen} />
        <div className="main">
          <Topbar base={base} onMenu={() => setMenuOpen((v) => !v)} />
          <main className="view">{children}</main>
        </div>
      </div>
    </>
  );
}
