import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';

/*
 * Estado compartilhado entre páginas (elevação de estados, aula 6.2):
 * sessão do usuário, avisos (toast) e notificações.
 * Os dados de negócio (espaços, reservas...) ficam em cada página, via services/api.
 */
const AppContext = createContext(null);
const SESSION_KEY = 'sgec:react:session';
const NOTIF_KEY = 'sgec:react:notifs';

const INITIAL_NOTIFS = [];

export function AppProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [notifs, setNotifs] = useState(INITIAL_NOTIFS);

  /* Recupera a sessão no navegador (localStorage não existe no servidor) */
  useEffect(() => {
    try {
      const s = window.localStorage.getItem(SESSION_KEY) || window.sessionStorage.getItem(SESSION_KEY);
      if (s) setUser(JSON.parse(s));
      const n = window.localStorage.getItem(NOTIF_KEY);
      if (n) setNotifs(JSON.parse(n));
    } catch { /* ignora */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { window.localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs)); } catch { /* ignora */ }
  }, [notifs, ready]);

  const toast = useCallback((message, type = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const pushNotif = useCallback((t, s) => setNotifs((n) => [{ id: Date.now(), t, s, fresh: true }, ...n]), []);
  const markNotifsRead = useCallback(() => setNotifs((n) => n.map((x) => ({ ...x, fresh: false }))), []);

  const login = useCallback((u, remember = true) => {
    setUser(u);
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(u));
      if (remember) window.localStorage.setItem(SESSION_KEY, JSON.stringify(u));
      else window.localStorage.removeItem(SESSION_KEY);
    } catch { /* ignora */ }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try { window.localStorage.removeItem(SESSION_KEY); window.sessionStorage.removeItem(SESSION_KEY); } catch { /* ignora */ }
    router.push('/login');
  }, [router]);

  const value = useMemo(
    () => ({ user, ready, login, logout, toast, toasts, notifs, pushNotif, markNotifsRead }),
    [user, ready, login, logout, toast, toasts, notifs, pushNotif, markNotifsRead],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
