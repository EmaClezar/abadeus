import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import SpaceForm, { EMPTY_SPACE, spaceToForm, spaceFromForm, validateSpace } from '@/components/SpaceForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';

export default function UpdateSpace() {
  const router = useRouter();
  const { toast } = useApp();
  const { pid } = router.query;
  const [space, setSpace] = useState(EMPTY_SPACE);
  const [errors, setErrors] = useState({});
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => {
    if (!router.isReady) return;
    const getSpace = async () => {
      try {
        const response = await api.get('/spaces/' + pid);
        setSpace(spaceToForm(response.data.founded));
      } catch (error) {
        console.error('Erro ao buscar o Espaço:', error);
        setMensagem({ message: error.message || 'Erro ao buscar o Espaço!', status: 'error' });
      }
    };
    getSpace();
  }, [router.isReady, pid]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSpace({ ...space, [name]: value });
  };

  const handleUpdateSpace = async () => {
    const err = validateSpace(space);
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.put('/spaces/' + pid, spaceFromForm(space));
      toast(response.data.message);
      router.push('/espacos');
    } catch (error) {
      console.error('Erro ao alterar o Espaço:', error);
      setMensagem({ message: error.message || 'Erro ao alterar o Espaço!', status: 'error' });
    }
  };

  return (
    <Layout title="Editar espaço">
      <PageHead eyebrow="Administração · Espaços" title="Editar espaço" subtitle="Altere capacidade, equipamentos e disponibilidade." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <SpaceForm space={space} onChange={handleChange} errors={errors} />
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={handleUpdateSpace}>Salvar</button>
          <Link className="btn" href="/espacos">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
