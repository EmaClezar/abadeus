import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Message from '@/components/Message';
import SpaceForm, { EMPTY_SPACE, spaceToForm } from '@/components/SpaceForm';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { TODAY } from '@/lib/utils';

export default function DeleteSpace() {
  const router = useRouter();
  const { toast } = useApp();
  const { pid } = router.query;
  const [space, setSpace] = useState(EMPTY_SPACE);
  const [futureCount, setFutureCount] = useState(0);
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => {
    if (!router.isReady) return;
    const load = async () => {
      try {
        const [s, b] = await Promise.all([api.get('/spaces/' + pid), api.get('/bookings')]);
        setSpace(spaceToForm(s.data.founded));
        setFutureCount(b.data.filter((x) => x.spaceId === pid && x.date >= TODAY && ['approved', 'pending'].includes(x.status)).length);
      } catch (error) {
        console.error('Erro ao buscar o Espaço:', error);
        setMensagem({ message: error.message || 'Erro ao buscar o Espaço!', status: 'error' });
      }
    };
    load();
  }, [router.isReady, pid]);

  const handleDeleteSpace = async () => {
    try {
      const response = await api.delete('/spaces/' + pid);
      toast(response.data.message);
      router.push('/espacos');
    } catch (error) {
      console.error('Erro ao deletar o Espaço:', error);
      setMensagem({ message: error.message || 'Erro ao deletar o Espaço!', status: 'error' });
    }
  };

  return (
    <Layout title="Deletar espaço">
      <PageHead eyebrow="Administração · Espaços" title="Deletar espaço" subtitle="Confirme a exclusão. Esta ação não pode ser desfeita." />
      <div className="panel panel-pad crud-card">
        <Message mensagem={mensagem} />
        {futureCount > 0 && <Message mensagem={{ status: 'warn', message: `Este espaço possui ${futureCount} reserva(s) futura(s). Considere desativá-lo em vez de deletar.` }} />}
        <SpaceForm space={space} readOnly />
        <div className="form-actions">
          <button type="button" className="btn btn-danger" onClick={handleDeleteSpace}>Deletar</button>
          <Link className="btn" href="/espacos">Voltar</Link>
        </div>
      </div>
    </Layout>
  );
}
