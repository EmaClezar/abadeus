import Link from 'next/link';
import Icon from './Icon';
import { TYPES, IMG } from '@/lib/utils';

export default function SpaceCard({ space }) {
  return (
    <article className="space-card">
      <div className="img" style={{ backgroundImage: `url('${IMG[space.type]}')` }} role="img" aria-label={space.name} />
      <div className="body">
        <span className={`badge ${TYPES[space.type].badge}`}>{TYPES[space.type].label}</span>
        <h3>{space.name}</h3>
        <div className="cap"><Icon name="users" /><span>Capacidade para {space.capacity} pessoas</span></div>
        <div className="tags">{space.equipment.map((e) => <span className="tag" key={e}>{e}</span>)}</div>
        <Link className="btn" href={{ pathname: '/agenda', query: { espaco: space.id } }}>Ver agenda <Icon name="arrow" /></Link>
      </div>
    </article>
  );
}
