import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, isConfigured, appleEnabled, traduzErro } from '../supabase.js';

const redirectTo = () => `${window.location.origin}/app`;

export default function Auth({ mode }) {
  const isSignup = mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  function notReady() {
    if (!isConfigured) {
      setError('O login ainda não está configurado.');
      return true;
    }
    return false;
  }

  async function oauth(provider) {
    setError('');
    setInfo('');
    if (provider === 'apple' && !appleEnabled) {
      setInfo('Login com Apple chega em breve. Por enquanto, use Google ou e-mail.');
      return;
    }
    if (notReady()) return;
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: redirectTo() },
    });
    if (err) setError(traduzErro(err));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (notReady()) return;
    if (isSignup && password.length < 8) {
      setError('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    setBusy(true);
    if (isSignup) {
      const { data, error: err } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectTo() },
      });
      if (err) setError(traduzErro(err));
      else if (!data.session) setInfo(`Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar sua conta.`);
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) setError(traduzErro(err));
    }
    setBusy(false);
  }

  async function forgot() {
    setError('');
    setInfo('');
    if (notReady()) return;
    if (!email) {
      setError('Digite seu e-mail acima para receber o link.');
      return;
    }
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
    if (err) setError(traduzErro(err));
    else setInfo(`Se houver uma conta com ${email}, você vai receber um link para trocar a senha.`);
  }

  return (
    <main className="screen">
      <Link to="/" className="icon-btn" aria-label="Voltar">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </Link>

      <h1 className="title">{isSignup ? 'Crie sua conta' : 'Entrar'}</h1>

      <div className="social">
        <button type="button" className="social-btn apple" aria-label="Continuar com Apple" onClick={() => oauth('apple')}>
          <svg width="17" height="20" viewBox="0 0 17 20" fill="#0E0F11" aria-hidden="true"><path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.5 4.8 1.9 5.8 1 7.4c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.9-1.1-2.9-4.4zM11.5 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" /></svg>
        </button>
        <button type="button" className="social-btn google" aria-label="Continuar com Google" onClick={() => oauth('google')}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
        </button>
      </div>

      <div className="divider"><span>ou com e-mail</span></div>

      <form className="form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" inputMode="email" placeholder="voce@email.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value.trim())} />
        </div>
        <div className="field">
          <label htmlFor="senha">Senha</label>
          <div className="pw-wrap">
            <input id="senha" type={showPw ? 'text' : 'password'} placeholder={isSignup ? 'Mínimo de 8 caracteres' : 'Sua senha'} autoComplete={isSignup ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="pw-toggle" aria-label={showPw ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPw(!showPw)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{showPw && <path d="M4 4l16 16" />}</svg>
            </button>
          </div>
          {!isSignup && (
            <button type="button" className="link-btn" onClick={forgot}>Esqueci minha senha</button>
          )}
        </div>

        {error && <p className="msg error" role="alert">{error}</p>}
        {info && <p className="msg info" role="status">{info}</p>}

        <button type="submit" className="btn btn-primary" disabled={busy || !email || !password}>
          {busy ? 'Aguarde…' : isSignup ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      {isSignup && (
        <p className="terms">Ao continuar, você concorda com os <Link to="/termos">Termos de uso</Link> e a <Link to="/privacidade">Política de privacidade</Link>.</p>
      )}

      <div className="grow" />

      <p className="switch">
        {isSignup ? <>Já tem conta? <Link to="/entrar">Entrar</Link></> : <>Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link></>}
      </p>
    </main>
  );
}
