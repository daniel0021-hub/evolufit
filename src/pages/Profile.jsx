import { useEffect, useState } from 'react';
import { supabase, isConfigured, traduzErro } from '../supabase.js';
import { getProfile, saveProfile, listWeights, bmiInfo, toNumber } from '../data.js';
import { Link } from 'react-router-dom';
import InstallApp from '../components/InstallApp.jsx';
import DataCard from '../components/DataCard.jsx';
import ReminderCard from '../components/ReminderCard.jsx';
import ProGate, { ProBadge } from '../components/ProGate.jsx';
import { usePlan, planState } from '../plan.jsx';

export default function Profile() {
  const st = planState(usePlan().plan);
  const [p, setP] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [lastKg, setLastKg] = useState(null);

  useEffect(() => {
    listWeights().then((ws) => ws.length && setLastKg(toNumber(ws.at(-1).weight_kg))).catch(() => {});
    getProfile().then(setP).catch((e) => { setP({}); setError(traduzErro(e)); });
  }, []);

  async function onSave(e) {
    e.preventDefault();
    setStatus('Salvando…');
    setError('');
    try {
      await saveProfile(p);
      setStatus('Salvo');
    } catch (err) {
      setStatus('');
      setError(traduzErro(err));
    }
  }

  const set = (k) => (e) => { setStatus(''); setP({ ...p, [k]: k === 'name' ? e.target.value : e.target.value.replace(/[^\d.,]/g, '') }); };
  const initial = (p?.name || p?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <main className="screen tab-screen">
      <h1 className="title">Perfil</h1>

      {p === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : (
        <>
          <div className="profile-head">
            <span className="avatar" aria-hidden="true">{initial}</span>
            <div className="stack-4 grow-min">
              <span className="card-title">{p.name || 'Seu nome'}</span>
              <span className="muted small ellipsis">{isConfigured ? p.email : 'Modo demonstração'}</span>
            </div>
          </div>

          <form className="card form" onSubmit={onSave}>
            <div className="field">
              <label htmlFor="p-name">Nome</label>
              <input id="p-name" autoComplete="given-name" placeholder="Como quer ser chamado" value={p.name ?? ''} onChange={set('name')} />
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="p-h">Altura (cm)</label>
                <input id="p-h" inputMode="numeric" placeholder="Ex.: 175" value={p.height_cm ?? ''} onChange={set('height_cm')} />
              </div>
              <div className="field">
                <label htmlFor="p-g">Meta de peso (kg)</label>
                <input id="p-g" inputMode="decimal" placeholder="Ex.: 75" value={p.goal_weight_kg ?? ''} onChange={set('goal_weight_kg')} />
              </div>
            </div>
            {error && <p className="msg error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary">{status === 'Salvo' ? 'Salvo ✓' : status || 'Salvar'}</button>
          </form>

          {(() => {
            const bmi = p && status !== 'Salvando…' ? bmiInfo(lastKg, p.height_cm) : null;
            return bmi ? (
              <Link to="/app/corpo" className="card bmi-mini">
                <span className="stack-0">
                  <span className="muted small">Seu IMC</span>
                  <span className="stat-value">{bmi.value.toLocaleString('pt-BR')} <small className="small">{bmi.label}</small></span>
                </span>
                <span className="small link-accent">Ver detalhes</span>
              </Link>
            ) : (
              <p className="muted small">{lastKg ? 'Informe a altura acima para ver o seu IMC.' : 'Com a altura e um peso registrado na aba Corpo, o Evolufit calcula o seu IMC.'}</p>
            );
          })()}

          <Link to="/app/pro" className="card tools-link plan-card">
            <ProBadge />
            <span className="grow-min stack-0">
              <span className="strong">{{ founder: 'Pro de fundador', paid: 'Evolufit Pro', trial: 'Teste grátis do Pro', pro: 'Evolufit Pro', free: 'Plano grátis', loading: 'Seu plano' }[st.kind]}</span>
              <span className="muted small">{{ founder: 'Tudo liberado, para sempre', paid: 'Gerenciar assinatura', trial: `${st.daysLeft === 1 ? 'Falta 1 dia' : `Faltam ${st.daysLeft} dias`}. Ver planos`, pro: 'Tudo liberado', free: 'Conheça o Pro', loading: '' }[st.kind]}</span>
            </span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </Link>

          <ProGate feature="lembrete" compact><ReminderCard /></ProGate>

          <InstallApp />

          <DataCard />

          <div className="grow" />

          {isConfigured && (
            <button type="button" className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
          )}
          <p className="muted small center-text">Evolufit · versão 1.8</p>
        </>
      )}
    </main>
  );
}
