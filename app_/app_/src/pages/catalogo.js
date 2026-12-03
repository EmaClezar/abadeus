import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import SpaceCard from '@/components/SpaceCard';
import Icon from '@/components/Icon';
import { api } from '@/services/api';
import { TYPES } from '@/lib/utils';

export default function Catalogo() {
  const router = useRouter();
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: '', type: '', cap: '' });

  useEffect(() => {
    const getAllSpaces = async () => {
      try {
        const response = await api.get('/spaces');
        setSpaces(response.data);
      } catch (error) {
        console.error('Erro ao buscar os espaços:', error);
      } finally {
        setLoading(false);
      }
    };
    getAllSpaces();
  }, []);

  /* A busca do topo chega por ?q= */
  useEffect(() => {
    if (router.isReady) setFilters((f) => ({ ...f, q: router.query.q ? String(router.query.q) : '' }));
  }, [router.isReady, router.query.q]);

  const handleChange = (e) => setFilters({ ...filters, [e.target.name]: e.target.value });

  const { q, type, cap } = filters;
  const t = q.trim().toLowerCase();
  const visible = spaces.filter((s) => {
    if (s.status !== 'active') return false;
    if (type && s.type !== type) return false;
    if (cap === '10' && s.capacity > 10) return false;
    if (cap === '20' && (s.capacity < 11 || s.capacity > 20)) return false;
    if (cap === '21' && s.capacity < 21) return false;
    const typeLabel = TYPES[s.type]?.label || s.type || '';
    const eqList = Array.isArray(s.equipment) ? s.equipment.join(' ') : (s.equipment || '');
    if (t && !`${s.name} ${s.location} ${typeLabel} ${eqList}`.toLowerCase().includes(t)) return false;
    return true;
  });

  return (
    <Layout title="Catálogo de espaços">
      <PageHead eyebrow="Solicitações · Espaços" title="Encontre o espaço ideal" subtitle="Reserve ambientes preparados para colaboração, pesquisa e criação.">
        <Link className="btn btn-primary" href="/nova-reserva"><Icon name="calplus" />Nova reserva</Link>
      </PageHead>

      <div className="filters">
        <label className="search"><Icon name="search" />
          <input type="search" name="q" placeholder="Buscar espaço ou equipamento" value={filters.q} onChange={handleChange} />
        </label>
        <select name="type" value={filters.type} onChange={handleChange}>
          <option value="">Todos os tipos</option>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select name="cap" value={filters.cap} onChange={handleChange}>
          <option value="">Qualquer capacidade</option>
          <option value="10">Até 10 pessoas</option>
          <option value="20">11 a 20 pessoas</option>
          <option value="21">21 ou mais</option>
        </select>
      </div>

      <div className="cards">
        {loading && <div className="empty panel" style={{ gridColumn: '1/-1' }}>Carregando espaços…</div>}
        {!loading && !visible.length && <div className="empty panel" style={{ gridColumn: '1/-1' }}>Nenhum espaço encontrado com esses filtros.</div>}
        {visible.map((s) => <SpaceCard key={s.id} space={s} />)}
      </div>
    </Layout>
  );
}
