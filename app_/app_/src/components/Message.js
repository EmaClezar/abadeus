/* Mensagem de retorno das operações (o "setMensagem" da aula): { message, status: 'ok' | 'error' | 'warn' } */
export default function Message({ mensagem }) {
  if (!mensagem) return null;
  return <div className={`alert alert-${mensagem.status}`} role="status">{mensagem.message}</div>;
}
