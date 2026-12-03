import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import SpaceForm, { EMPTY_SPACE, spaceToForm } from '@/components/SpaceForm';
import { api } from '@/services/api';

export default function ReadSpace() {
  const router = useRouter();
  const { pid } = router.query; // id vindo pela URL
  const [space, setSpace] = useState(EMPTY_SPACE);
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => {
    if (!router.isReady) return;
    const getSpace = async () => {
      try {
        const response = await api.get('/spaces/' + pid);
        setSpace(spaceToForm(response.data.founded));
      } catch (error) {
        console.error('Erro ao buscar o Espaço:', error);
        setMensagem({ message: 'Erro ao buscar o Espaço!', status: 'error' });
      }
    };
    getSpace();
  }, [router.isReady, pid]);

  return (
    <Layout title="Visualizar espaço">
      <PageHead eyebrow="Administração · Espaços" title="Visualizar espaço" subtitle="Dados cadastrais do ambiente." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        <SpaceForm space={space} readOnly />
        <div className="form-actions">
          <Link className="btn btn-primary" href={`/espacos/update/${pid}`}>Editar</Link>
          <Link className="btn" href="/espacos">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
