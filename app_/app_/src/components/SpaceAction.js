import Link from 'next/link';

/* O pai passa o id (pid) e o filho renderiza as ações — mesmo padrão do UserAction da aula */
export default function SpaceAction({ pid, active, onDuplicate, onToggle }) {
  return (
    <div className="actions">
      {/* "Visualizar" é o link no nome do espaço (/espacos/read/[pid]) */}
      <Link className="btn btn-sm" href={`/espacos/update/${pid}`}>Editar</Link>
      <button className="btn btn-sm" onClick={onDuplicate}>Duplicar</button>
      <button className={`btn btn-sm ${active ? 'btn-danger' : ''}`} onClick={onToggle}>{active ? 'Desativar' : 'Ativar'}</button>
      <Link className="btn btn-sm btn-danger" href={`/espacos/delete/${pid}`}>Deletar</Link>
    </div>
  );
}
