import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import UserForm, { EMPTY_USER, validateUser } from '@/components/UserForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function UpdateUser() {
  const router = useRouter();
  const { toast, user: me, login } = useApp();
  const { pid } = router.query;
  const [user, setUser] = useState(EMPTY_USER);
  const [errors, setErrors] = useState({});
  const [mensagem, setMensagem] = useState(null);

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

  const handleChange = (event) => {
    const { name, value } = event.target;
    setUser({
      ...user,
      [name]: value,
    });
  };

  const handleUpdateUser = async () => {
    const err = validateUser(user);
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.put('/users/' + pid, { ...user, name: user.name.trim(), email: user.email.trim() });
      if (me?.id === pid) login({ ...response.data.updated, token: me.token }); // mantém o topo atualizado se o usuário editou a si mesmo
      toast(response.data.message);
      router.push('/usuarios');
    } catch (error) {
      console.error('Erro ao alterar o Usuário:', error);
      setMensagem({ message: error.message || 'Erro ao alterar o Usuário!', status: 'error' });
    }
  };

  return (
    <Layout title="Editar usuário">
      <PageHead eyebrow="Administração · Usuários" title="Editar usuário" subtitle="Atualize dados de contato e perfil de acesso." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <UserForm user={user} onChange={handleChange} errors={errors} />
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={handleUpdateUser}>Salvar</button>
          <Link className="btn" href="/usuarios">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
