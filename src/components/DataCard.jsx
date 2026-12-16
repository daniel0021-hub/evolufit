// Perfil: baixar os dados, links legais e excluir a conta (LGPD).
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sheet from './Sheet.jsx';
import { exportDataJSON, exportHistoryCSV, deleteAccount } from '../data.js';
import { traduzErro } from '../supabase.js';
import { planState, usePlan } from '../plan.jsx';

const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
);

export default function DataCard() {
  const navigate = useNavigate();
  const st = planState(usePlan().plan);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [delError, setDelError] = useState('');

  async function run(kind, fn, done) {
    setBusy(kind);
    setMsg('');
    setError('');
    try {
      await fn();
      setMsg(done);
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setBusy('');
    }
  }

  async function onDelete(e) {
    e.preventDefault();
    if (typed.trim().toUpperCase() !== 'EXCLUIR') return;
    setBusy('delete');
    setDelError('');
    try {
      await deleteAccount();
      navigate('/?conta=excluida', { replace: true });
    } catch (err) {
      setDelError(err.message || traduzErro(err));
      setBusy('');
    }
  }

  return (
    <section className="card stack-12" aria-labelledby="data-title">
      <h2 id="data-title" className="strong data-title">Seus dados</h2>
      <div className="data-list">
        <button type="button" className="data-row" disabled={!!busy} onClick={() => run('json', exportDataJSON, 'Arquivo com todos os seus dados baixado.')}>
          <span className="grow-min stack-0">
            <span>{busy === 'json' ? 'Preparando…' : 'Baixar meus dados'}</span>
            <span className="muted small">Tudo da sua conta, num arquivo</span>
          </span>
          <Chevron />
        </button>
        <button type="button" className="data-row" disabled={!!busy} onClick={() => run('csv', exportHistoryCSV, 'Planilha do histórico baixada. Abre no Excel ou no Google Planilhas.')}>
          <span className="grow-min stack-0">
            <span>{busy === 'csv' ? 'Preparando…' : 'Baixar histórico em planilha'}</span>
            <span className="muted small">Todas as séries feitas, com data e carga</span>
          </span>
          <Chevron />
        </button>
        <Link to="/termos" className="data-row"><span className="grow-min">Termos de uso</span><Chevron /></Link>
        <Link to="/privacidade" className="data-row"><span className="grow-min">Política de privacidade</span><Chevron /></Link>
      </div>
      {msg && <p className="msg info small" role="status">{msg}</p>}
      {error && <p className="msg error small" role="alert">{error}</p>}
      <button type="button" className="btn-small btn-small-ghost danger-text" onClick={() => { setConfirm(true); setTyped(''); setDelError(''); }}>
        Excluir minha conta
      </button>

      {confirm && (
        <Sheet title="Excluir sua conta" onClose={() => busy !== 'delete' && setConfirm(false)}>
          <form className="stack-16" onSubmit={onDelete}>
            <p className="muted">Isso apaga <strong className="text-strong">para sempre</strong> seus treinos, histórico, recordes, peso, fotos e lembretes. Não dá para desfazer.</p>
            {st.kind === 'paid' && (
              <p className="msg info small">A sua assinatura do Pro será cancelada junto, e não haverá novas cobranças.</p>
            )}
            <p className="muted small">Se quiser guardar uma cópia, baixe seus dados antes.</p>
            <div className="field">
              <label htmlFor="del-confirm">Para confirmar, digite <strong className="text-strong">EXCLUIR</strong></label>
              <input id="del-confirm" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </div>
            {delError && <p className="msg error small" role="alert">{delError}</p>}
            <button type="submit" className="btn btn-outline danger-outline" disabled={typed.trim().toUpperCase() !== 'EXCLUIR' || busy === 'delete'}>
              {busy === 'delete' ? 'Excluindo…' : 'Excluir conta para sempre'}
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy === 'delete'} onClick={() => setConfirm(false)}>Cancelar</button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
