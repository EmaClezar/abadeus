import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import UserForm, { EMPTY_USER, validateUser } from '@/components/UserForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function CreateUser() {
  const router = useRouter();
  const { toast } = useApp();
  const [user, setUser] = useState(EMPTY_USER);
  const [errors, setErrors] = useState({});
  const [mensagem, setMensagem] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setUser({
      ...user,
      [name]: value,
    });
  };

  const handleCreateUser = async () => {
    const err = validateUser(user, { requirePassword: true });
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.post('/users', { ...user, name: user.name.trim(), email: user.email.trim() });
      toast(response.data.message);
      router.push('/usuarios');
    } catch (error) {
      console.error('Erro ao criar o Usuário:', error);
      setMensagem({ message: error.message || 'Erro ao criar o Usuário!', status: 'error' });
    }
  };

  return (
    <Layout title="Adicionar usuário">
      <PageHead eyebrow="Administração · Usuários" title="Adicionar usuário" subtitle="Cadastre uma pessoa e defina o perfil de acesso." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <UserForm user={user} onChange={handleChange} errors={errors} />
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={handleCreateUser}>Salvar</button>
          <Link className="btn" href="/usuarios">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
