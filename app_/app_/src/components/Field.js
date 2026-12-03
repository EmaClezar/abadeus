/* Campo de formulário com rótulo e mensagem de erro. Aceita input, select ou textarea. */
export default function Field({ label, name, error, as = 'input', children, ...props }) {
  const Tag = as;
  return (
    <label className={`field ${error ? 'invalid' : ''}`}>
      <span>{label}</span>
      {as === 'select' ? <select name={name} {...props}>{children}</select> : <Tag name={name} {...props} />}
      {error && <small className="err">{error}</small>}
    </label>
  );
}
