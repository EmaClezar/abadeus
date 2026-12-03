import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useApp } from '@/context/AppContext';

/* Raiz: manda para o catálogo (logado) ou para o login */
export default function Home() {
  const router = useRouter();
  const { user, ready } = useApp();
  useEffect(() => {
    if (ready) router.replace(user ? '/catalogo' : '/login');
  }, [ready, user, router]);
  return <div className="app-loading">Carregando…</div>;
}
