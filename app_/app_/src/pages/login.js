import { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import Field from '@/components/Field';
import Modal from '@/components/Modal';
import { validEmail, validCNPJ, maskCNPJ, maskPhone } from '@/lib/utils';

const EMPTY_PF = { name: '', email: '', password: '' };
const EMPTY_PJ = { cnpj: '', phone: '', razao: '', fantasia: '', responsavel: '', email: '', password: '' };

export default function Login() {
  const router = useRouter();
  const { user, ready, login, toast } = useApp();

  const [tab, setTab] = useState('login'); // login | register
  const [person, setPerson] = useState('pf'); // pf | pj
  const [loginForm, setLoginForm] = useState({ email: '', password: '', remember: true });
  const [pf, setPf] = useState(EMPTY_PF);
  const [pj, setPj] = useState(EMPTY_PJ);
  const [errors, setErrors] = useState({});
  const [forgot, setForgot] = useState(null); // null | { email, error }

  useEffect(() => { if (ready && user) router.replace('/catalogo'); }, [ready, user, router]);

  const switchTab = (t) => { setTab(t); setErrors({}); };
  const finish = (u, remember) => {
    login(u, remember);
    toast(`Acesso realizado. Bem-vinda, ${u.name.split(' ')[0]}!`);
    router.push('/catalogo');
  };

  /* handleChange genérico (aula): atualiza o campo pelo atributo name */
  const handleLoginChange = (e) => {
    const { name, value, type, checked } = e.target;
    setLoginForm({ ...loginForm, [name]: type === 'checkbox' ? checked : value });
  };
  const handlePfChange = (e) => setPf({ ...pf, [e.target.name]: e.target.value });
  const handlePjChange = (e) => {
    let { name, value } = e.target;
    if (name === 'cnpj') value = maskCNPJ(value);
    if (name === 'phone') value = maskPhone(value);
    setPj({ ...pj, [name]: value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const err = {};
    if (!validEmail(loginForm.email.trim())) err.email = 'Informe um e-mail válido.';
    if (loginForm.password.length < 8) err.password = 'A senha tem no mínimo 8 caracteres.';
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.post('/auth/login', { email: loginForm.email.trim(), password: loginForm.password });
      finish(response.data.user, loginForm.remember);
    } catch (error) {
      const msg = error.message || 'Erro ao entrar.';
      setErrors({ [/senha/i.test(msg) ? 'password' : 'email']: msg });
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const err = {};
    let payload;
    if (person === 'pf') {
      if (pf.name.trim().split(/\s+/).length < 2) err.name = 'Informe nome e sobrenome.';
      if (!validEmail(pf.email.trim())) err.email = 'Informe um e-mail válido.';
      if (pf.password.length < 8) err.password = 'Mínimo de 8 caracteres.';
      payload = { name: pf.name.trim(), email: pf.email.trim(), password: pf.password, kind: 'pf' };
    } else {
      if (!validCNPJ(pj.cnpj)) err.cnpj = 'CNPJ inválido.';
      if (pj.phone.replace(/\D/g, '').length < 10) err.phone = 'Informe um telefone com DDD.';
      if (pj.razao.trim().length < 3) err.razao = 'Informe a razão social.';
      if (pj.fantasia.trim().length < 2) err.fantasia = 'Informe o nome fantasia.';
      if (pj.responsavel.trim().split(/\s+/).length < 2) err.responsavel = 'Informe nome e sobrenome do responsável.';
      if (!validEmail(pj.email.trim())) err.email = 'Informe um e-mail válido.';
      if (pj.password.length < 8) err.password = 'Mínimo de 8 caracteres.';
      payload = {
        name: pj.responsavel.trim(), email: pj.email.trim(), password: pj.password, kind: 'pj', phone: pj.phone,
        company: { razao: pj.razao.trim(), fantasia: pj.fantasia.trim(), cnpj: pj.cnpj, phone: pj.phone, responsavel: pj.responsavel.trim() },
      };
    }
    setErrors(err);
    if (Object.keys(err).length) return;
    try {
      const response = await api.post('/auth/register', payload);
      finish(response.data.user, true);
    } catch (error) {
      setErrors({ email: error.message || 'Erro ao criar a conta.' });
    }
  };

  const handleForgot = (e) => {
    e.preventDefault();
    if (!validEmail(forgot.email.trim())) return setForgot({ ...forgot, error: 'Informe um e-mail válido.' });
    setForgot(null);
    toast('Se o e-mail existir, enviaremos as instruções (simulação).');
  };

  return (
    <>
      <Head><title>Acesse sua conta · SGEC</title></Head>
      <main className="auth">
        <div className="auth-hero" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1400&q=80')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <div className="auth-hero-shade" />
          <div className="auth-hero-text">
            <div className="brand brand-light"><span className="brand-mark" aria-hidden="true" /><span>SGEC</span></div>
            <p className="eyebrow eyebrow-light">Espaços que trabalham com você</p>
            <h2 className="serif">Todo espaço certo para a sua melhor ideia.</h2>
            <p>Reserve, organize e acompanhe o uso de ambientes compartilhados em um só lugar.</p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-box">
            <p className="eyebrow">Bem-vinda de volta</p>
            <h1>Acesse sua conta</h1>

            <div className="segmented" role="tablist">
              <button className={`seg ${tab === 'login' ? 'active' : ''}`} onClick={() => switchTab('login')}>Entrar</button>
              <button className={`seg ${tab === 'register' ? 'active' : ''}`} onClick={() => switchTab('register')}>Criar cadastro</button>
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLogin} noValidate>
                <Field label="E-mail institucional" name="email" type="email" autoComplete="username" value={loginForm.email} onChange={handleLoginChange} error={errors.email} />
                <Field label="Senha" name="password" type="password" autoComplete="current-password" value={loginForm.password} onChange={handleLoginChange} error={errors.password} />
                <div className="row-between">
                  <label className="check"><input type="checkbox" name="remember" checked={loginForm.remember} onChange={handleLoginChange} /> Lembrar acesso</label>
                  <a href="#" className="link" onClick={(e) => { e.preventDefault(); setForgot({ email: loginForm.email, error: '' }); }}>Esqueci minha senha</a>
                </div>
                <button type="submit" className="btn btn-primary btn-block">Entrar no SGEC</button>
              </form>
            ) : (
              <form onSubmit={handleRegister} noValidate>
                <div className="segmented segmented-sm">
                  <button type="button" className={`seg ${person === 'pf' ? 'active' : ''}`} onClick={() => { setPerson('pf'); setErrors({}); }}>Pessoa Física</button>
                  <button type="button" className={`seg ${person === 'pj' ? 'active' : ''}`} onClick={() => { setPerson('pj'); setErrors({}); }}>Pessoa Jurídica</button>
                </div>

                {person === 'pf' ? (
                  <>
                    <Field label="Nome completo" name="name" placeholder="Seu nome completo" value={pf.name} onChange={handlePfChange} error={errors.name} />
                    <Field label="E-mail" name="email" type="email" placeholder="voce@empresa.com.br" value={pf.email} onChange={handlePfChange} error={errors.email} />
                    <Field label="Senha" name="password" type="password" placeholder="Mínimo de 8 caracteres" value={pf.password} onChange={handlePfChange} error={errors.password} />
                  </>
                ) : (
                  <>
                    <div className="grid-2">
                      <Field label="CNPJ" name="cnpj" placeholder="00.000.000/0001-00" inputMode="numeric" maxLength={18} value={pj.cnpj} onChange={handlePjChange} error={errors.cnpj} />
                      <Field label="Telefone" name="phone" placeholder="(48) 99999-9999" inputMode="tel" maxLength={15} value={pj.phone} onChange={handlePjChange} error={errors.phone} />
                    </div>
                    <Field label="Razão social" name="razao" placeholder="Empresa LTDA" value={pj.razao} onChange={handlePjChange} error={errors.razao} />
                    <Field label="Nome fantasia" name="fantasia" placeholder="Nome público" value={pj.fantasia} onChange={handlePjChange} error={errors.fantasia} />
                    <Field label="Responsável legal" name="responsavel" placeholder="Nome da pessoa responsável" value={pj.responsavel} onChange={handlePjChange} error={errors.responsavel} />
                    <Field label="E-mail institucional" name="email" type="email" placeholder="contato@empresa.com.br" value={pj.email} onChange={handlePjChange} error={errors.email} />
                    <Field label="Senha" name="password" type="password" placeholder="Mínimo de 8 caracteres" value={pj.password} onChange={handlePjChange} error={errors.password} />
                  </>
                )}
                <button type="submit" className="btn btn-primary btn-block">Criar conta</button>
              </form>
            )}
          </div>
        </div>
      </main>

      {forgot && (
        <Modal onClose={() => setForgot(null)}>
          <h3>Recuperar senha</h3>
          <p className="sub" style={{ color: 'var(--ink-2)', marginBottom: 16 }}>Informe seu e-mail institucional para receber as instruções.</p>
          <form onSubmit={handleForgot} noValidate>
            <Field label="E-mail institucional" type="email" value={forgot.email} onChange={(e) => setForgot({ ...forgot, email: e.target.value })} error={forgot.error} />
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setForgot(null)}>Cancelar</button>
              <button className="btn btn-primary">Enviar instruções</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
