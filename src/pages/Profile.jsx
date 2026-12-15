import { useEffect, useState } from 'react';
import { supabase, isConfigured, traduzErro } from '../supabase.js';
import { getProfile, saveProfile, listWeights, bmiInfo, toNumber } from '../data.js';
import { Link } from 'react-router-dom';
import InstallApp from '../components/InstallApp.jsx';
import ReminderCard from '../components/ReminderCard.jsx';

export default function Profile() {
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

          <ReminderCard />

          <InstallApp />

          <div className="grow" />

          {isConfigured && (
            <button type="button" className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
          )}
          <p className="muted small center-text">Evolufit · versão 1.1</p>
        </>
      )}
    </main>
  );
}
