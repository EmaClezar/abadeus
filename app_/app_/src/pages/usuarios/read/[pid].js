import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import UserForm, { EMPTY_USER } from '@/components/UserForm';
import { api } from '@/services/api';
import { fmtBR } from '@/lib/utils';

export default function ReadUser() {
  const router = useRouter();
  const { pid } = router.query;
  const [user, setUser] = useState(EMPTY_USER);
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => {
    if (!router.isReady) return;
    const getUser = async () => {
      try {
        const response = await api.get('/users/' + pid);
        setUser(response.data.founded);
      } catch (error) {
        console.error('Erro ao buscar o Usuário:', error);
        setMensagem({ message: 'Erro ao buscar o Usuário!', status: 'error' });
      }
    };
    getUser();
  }, [router.isReady, pid]);

  return (
    <Layout title="Visualizar usuário">
      <PageHead eyebrow="Administração · Usuários" title="Visualizar usuário" subtitle={user.createdAt ? `Cadastrado em ${fmtBR(user.createdAt)}` : ''} />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <UserForm user={user} readOnly />
        <div className="form-actions">
          <Link className="btn btn-primary" href={`/usuarios/update/${pid}`}>Editar</Link>
          <Link className="btn" href="/usuarios">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
