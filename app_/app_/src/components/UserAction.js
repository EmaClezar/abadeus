import Link from 'next/link';

/* O componente pai passa user.id (pid); aqui renderizamos as ações como botões */
export default function UserAction(props) {
  return (
    <div className="actions">
      <Link className="btn btn-sm" href={`/usuarios/read/${props.pid}`}>Visualizar</Link>
      <Link className="btn btn-sm" href={`/usuarios/update/${props.pid}`}>Editar</Link>
      <Link className="btn btn-sm btn-danger" href={`/usuarios/delete/${props.pid}`}>Deletar</Link>
    </div>
  );
}
