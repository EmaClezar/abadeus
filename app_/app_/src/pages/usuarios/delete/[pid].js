import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import UserForm, { EMPTY_USER } from '@/components/UserForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function DeleteUser() {
  const router = useRouter();
  const { toast, user: me } = useApp();
  const { pid } = router.query;
  const [user, setUser] = useState(EMPTY_USER);
  const [mensagem, setMensagem] = useState(null);
  const isSelf = me?.id === pid;

  useEffect(() => {
    if (!router.isReady) return;
    const getUser = async () => {
      try {
        const response = await api.get('/users/' + pid);
        setUser(response.data.founded);
      } catch (error) {
        console.error('Erro ao buscar o Usuário:', error);
        setMensagem({ message: error.message || 'Erro ao buscar o Usuário!', status: 'error' });
      }
    };
    getUser();
  }, [router.isReady, pid]);

  const handleDeleteUser = async () => {
    try {
      const response = await api.delete('/users/' + pid);
      toast(response.data.message);
      router.push('/usuarios');
    } catch (error) {
      console.error('Erro ao deletar o Usuário:', error);
      setMensagem({ message: error.message || 'Erro ao deletar o Usuário!', status: 'error' });
    }
  };

  return (
    <Layout title="Deletar usuário">
      <PageHead eyebrow="Administração · Usuários" title="Deletar usuário" subtitle="Confirme a exclusão. Esta ação não pode ser desfeita." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        {isSelf && <Message mensagem={{ status: 'warn', message: 'Você está logado com este usuário e não pode deletá-lo.' }} />}
        <UserForm user={user} readOnly />
        <div className="form-actions">
          <button type="button" className="btn btn-danger" onClick={handleDeleteUser} disabled={isSelf}>Deletar</button>
          <Link className="btn" href="/usuarios">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
