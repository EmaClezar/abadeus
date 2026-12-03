import { useEffect, useState } from 'react';
import Field from './Field';
import { api } from '@/services/api';
import { USER_LEVELS, validEmail, maskPhone } from '@/lib/utils';

export const EMPTY_USER = { name: '', email: '', password: '', phone: '', document: '', companyId: '', level: 'requester', status: 'active' };

export function validateUser(u, { requirePassword = false } = {}) {
  const err = {};
  if (u.name.trim().split(/\s+/).length < 2) err.name = 'Informe nome e sobrenome.';
  if (!validEmail(u.email.trim())) err.email = 'Informe um e-mail válido.';
  if (requirePassword && !u.password) err.password = 'Informe uma senha (mínimo de 8 caracteres).';
  else if (u.password && u.password.length < 8) err.password = 'Mínimo de 8 caracteres.';
  return err;
}

/* Formulário compartilhado pelas telas create / read / update / delete de usuários */
export default function UserForm({ user, onChange, readOnly = false, errors = {} }) {
  const [companies, setCompanies] = useState([]);

  /* A empresa do usuário vem da tabela "empresas" (select), não é mais texto livre */
  useEffect(() => {
    api.get('/empresas').then((r) => setCompanies(r.data)).catch(() => setCompanies([]));
  }, []);

  const handle = (e) => {
    if (e.target.name === 'phone') e.target.value = maskPhone(e.target.value);
    onChange(e);
  };
  return (
    <>
      <Field label="Nome" name="name" value={user.name} onChange={onChange} readOnly={readOnly} error={errors.name} />
      <Field label="E-mail" name="email" type="email" value={user.email} onChange={onChange} readOnly={readOnly} error={errors.email} />
      {!readOnly && (
        <Field label={user.id ? 'Nova senha (deixe em branco para manter)' : 'Senha'} name="password" type="password" autoComplete="new-password"
          placeholder="Mínimo de 8 caracteres" value={user.password || ''} onChange={onChange} error={errors.password} />
      )}
      <div className="grid-2">
        <Field label="CPF/CNPJ (opcional)" name="document" inputMode="numeric" value={user.document || ''} onChange={onChange} readOnly={readOnly} />
        <Field label="Telefone" name="phone" placeholder="(48) 99999-9999" value={user.phone || ''} onChange={handle} readOnly={readOnly} />
      </div>
      <div className="grid-2">
        <Field as="select" label="Empresa" name="companyId" value={user.companyId || ''} onChange={onChange} disabled={readOnly}>
          <option value="">Pessoa física (sem empresa)</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Field>
        <Field as="select" label="Perfil de acesso" name="level" value={user.level} onChange={onChange} disabled={readOnly}>
          {Object.entries(USER_LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Field>
      </div>
      <Field as="select" label="Status" name="status" value={user.status} onChange={onChange} disabled={readOnly}>
        <option value="active">Ativo</option><option value="inactive">Inativo</option>
      </Field>
    </>
  );
}
