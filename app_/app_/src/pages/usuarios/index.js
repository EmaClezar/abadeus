import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import UserAction from '@/components/UserAction';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { USER_LEVELS } from '@/lib/utils';

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    const getAllUsers = async () => {
      try {
        const response = await api.get('/users');
        setUsers(response.data);
      } catch (error) {
        console.error('Erro ao buscar os usuários:', error);
      } finally {
        setLoading(false);
      }
    };
    getAllUsers();
  }, []);

  const t = q.trim().toLowerCase();
  const visible = users.filter((u) => !t || `${u.name} ${u.email} ${u.company}`.toLowerCase().includes(t));

  return (
    <Layout title="Usuários">
      <PageHead eyebrow="Administração · Cadastros" title="Lista de usuários" subtitle="Gerencie quem solicita, aprova e atende os espaços.">
        <Link className="btn btn-primary" href="/usuarios/create"><Icon name="plus" />Adicionar usuário</Link>
      </PageHead>

      <div className="panel">
        <div className="filters" style={{ padding: '20px 24px', margin: 0, borderBottom: '1px solid var(--line)' }}>
          <label className="search" style={{ height: 48, flex: '0 1 340px' }}><Icon name="search" />
            <input type="search" placeholder="Buscar por nome, e-mail ou empresa" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {loading ? <div className="empty">Carregando…</div> : !visible.length ? <div className="empty">Nenhum usuário encontrado.</div> : (
          <div className="table-wrap">
            <table className="table table-hover t">
              <thead><tr><th scope="col">#</th><th scope="col">Nome</th><th scope="col">E-mail</th><th scope="col">Perfil</th><th scope="col">Status</th><th scope="col">Ação</th></tr></thead>
              <tbody>
                {visible.map((user, i) => (
                  <tr key={user.id}>
                    <th scope="row">{i + 1}</th>
                    <td><strong>{user.name}</strong><span className="sub">{user.company}</span></td>
                    <td>{user.email}</td>
                    <td>{USER_LEVELS[user.level] || user.role || user.level}</td>
                    <td><span className={`badge badge-xs ${user.status === 'active' ? 'badge-ok' : 'badge-off'}`}>{user.status === 'active' ? 'Ativo' : 'Inativo'}</span></td>
                    <td><UserAction pid={user.id} /></td>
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
