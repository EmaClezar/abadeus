import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import SpaceForm, { EMPTY_SPACE, spaceFromForm, validateSpace } from '@/components/SpaceForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function CreateSpace() {
  const router = useRouter();
  const { toast } = useApp();
  const [space, setSpace] = useState(EMPTY_SPACE);
  const [errors, setErrors] = useState({});
  const [mensagem, setMensagem] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSpace({ ...space, [name]: value });
  };

  const handleCreateSpace = async () => {
    const err = validateSpace(space);
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.post('/spaces', { ...spaceFromForm(space), matrix: {} });
      toast(response.data.message);
      router.push('/espacos');
    } catch (error) {
      console.error('Erro ao criar o Espaço:', error);
      setMensagem({ message: error.message || 'Erro ao criar o Espaço!', status: 'error' });
    }
  };

  return (
    <Layout title="Adicionar espaço">
      <PageHead eyebrow="Administração · Espaços" title="Adicionar espaço" subtitle="Cadastre um novo ambiente disponível para reserva." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <SpaceForm space={space} onChange={handleChange} errors={errors} />
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={handleCreateSpace}>Salvar</button>
          <Link className="btn" href="/espacos">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
