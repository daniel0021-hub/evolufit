import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import {
  listWeights, addWeight, deleteWeight, getProfile, bmiInfo, todayISO, toNumber, MISSING_TABLE,
} from '../data.js';
import LineChart from '../components/LineChart.jsx';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const asDate = (iso) => new Date(`${iso}T12:00:00Z`);

export default function Body() {
  const [weights, setWeights] = useState(null);
  const [profile, setProfile] = useState({});
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [form, setForm] = useState({ weight_kg: '', body_fat: '', measured_on: todayISO() });
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState('all');

  useEffect(() => {
    getProfile().then(setProfile).catch(() => {});
    listWeights()
      .then(setWeights)
      .catch((e) => {
        setWeights([]);
        if (e.code === MISSING_TABLE) setMissing(true);
        else setError(traduzErro(e));
      });
  }, []);

  async function onAdd(e) {
    e.preventDefault();
    const w = toNumber(form.weight_kg);
    if (w < 20 || w > 400) return setError('Digite um peso entre 20 e 400 kg.');
    setSaving(true);
    setError('');
    try {
      const row = await addWeight(form);
      setWeights((ws) => [...ws, row].sort((a, b) => a.measured_on.localeCompare(b.measured_on)));
      setForm((f) => ({ ...f, weight_kg: '', body_fat: '' }));
    } catch (err) {
      if (err.code === MISSING_TABLE) setMissing(true);
      else setError(traduzErro(err));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id) {
    if (!window.confirm('Apagar este registro de peso?')) return;
    try {
      await deleteWeight(id);
      setWeights((ws) => ws.filter((w) => w.id !== id));
    } catch (err) {
      setError(traduzErro(err));
    }
  }

  const list = weights ?? [];
  const latest = list.at(-1);
  const first = list[0];
  const goal = toNumber(profile.goal_weight_kg);
  const bmi = latest ? bmiInfo(toNumber(latest.weight_kg), profile.height_cm) : null;

  const cutoff = range === '30' ? Date.now() - 30 * 864e5 : range === '90' ? Date.now() - 90 * 864e5 : 0;
  const points = list
    .filter((w) => asDate(w.measured_on).getTime() >= cutoff)
    .map((w) => ({ t: asDate(w.measured_on), v: toNumber(w.weight_kg), label: w.body_fat != null ? `${fmt(w.body_fat)}% de gordura` : undefined }));

  const change = latest && first && list.length > 1 ? toNumber(latest.weight_kg) - toNumber(first.weight_kg) : null;
  let goalPct = null;
  if (goal && first && latest) {
    const total = toNumber(first.weight_kg) - goal;
    const done = toNumber(first.weight_kg) - toNumber(latest.weight_kg);
    goalPct = total === 0 ? 100 : Math.max(0, Math.min(100, (done / total) * 100));
  }
  const toGo = goal && latest ? toNumber(latest.weight_kg) - goal : null;

  return (
    <main className="screen tab-screen">
      <h1 className="title">Corpo</h1>

      {missing && (
        <section className="msg info" role="status">
          Falta um passo no Supabase para salvar o peso: rode o arquivo <strong>supabase/002_peso_corporal.sql</strong> no SQL Editor.
        </section>
      )}
      {error && <p className="msg error" role="alert">{error}</p>}

      {weights === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : (
        <>
          {latest && (
            <section className="card chart-card">
              <div className="row-between chart-head">
                <div className="stack-4">
                  <span className="muted small">Peso atual · {dateFmt.format(asDate(latest.measured_on))}</span>
                  <span className="hero-num">{fmt(toNumber(latest.weight_kg))} <small>kg</small></span>
                </div>
                {change !== null && (
                  <span className="delta neutral">
                    {change > 0 ? '+' : change < 0 ? '−' : ''}{fmt(Math.abs(change))} kg
                    <small> desde o início</small>
                  </span>
                )}
              </div>

              {points.length > 1 ? (
                <LineChart points={points} unit="kg" ariaLabel="Peso corporal ao longo do tempo" />
              ) : (
                <p className="muted small">Registre seu peso em outro dia para ver a linha do gráfico.</p>
              )}

              {list.length > 2 && (
                <div className="segmented small" role="radiogroup" aria-label="Período">
                  {[['30', '30 dias'], ['90', '90 dias'], ['all', 'Tudo']].map(([id, label]) => (
                    <button key={id} type="button" role="radio" aria-checked={range === id} className={range === id ? 'on' : ''} onClick={() => setRange(id)}>{label}</button>
                  ))}
                </div>
              )}
            </section>
          )}

          {latest && (
            <div className="stats two">
              <div className="stat left">
                <span className="muted small">Meta</span>
                {goal ? (
                  <>
                    <span className="stat-value">{fmt(goal)} kg</span>
                    <div className="mini-bar" aria-label={`${Math.round(goalPct)}% da meta`}><div style={{ width: `${goalPct}%` }} /></div>
                    <span className="muted small">{Math.abs(toGo) < 0.05 ? 'Meta atingida!' : `faltam ${fmt(Math.abs(toGo))} kg`}</span>
                  </>
                ) : (
                  <Link to="/app/perfil" className="small">Definir meta</Link>
                )}
              </div>
              <div className="stat left">
                <span className="muted small">IMC</span>
                {bmi ? (
                  <>
                    <span className="stat-value">{fmt(bmi.value)}</span>
                    <span className="muted small">{bmi.label}</span>
                  </>
                ) : (
                  <Link to="/app/perfil" className="small">Informar altura</Link>
                )}
              </div>
            </div>
          )}

          <form className="card form" onSubmit={onAdd}>
            <span className="card-title">Registrar peso</span>
            <div className="form-row">
              <div className="field">
                <label htmlFor="w-kg">Peso (kg)</label>
                <input id="w-kg" inputMode="decimal" placeholder="Ex.: 78,4" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value.replace(/[^\d.,]/g, '') })} required />
              </div>
              <div className="field">
                <label htmlFor="w-bf">% gordura <span className="muted">(opcional)</span></label>
                <input id="w-bf" inputMode="decimal" placeholder="Ex.: 18" value={form.body_fat} onChange={(e) => setForm({ ...form, body_fat: e.target.value.replace(/[^\d.,]/g, '') })} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="w-date">Data</label>
              <input id="w-date" type="date" max={todayISO()} value={form.measured_on} onChange={(e) => setForm({ ...form, measured_on: e.target.value })} required />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving || !form.weight_kg}>{saving ? 'Salvando…' : 'Salvar peso'}</button>
          </form>

          {list.length > 0 && (
            <section className="stack-12">
              <h2 className="h2">Registros</h2>
              <ul className="list">
                {[...list].reverse().map((w, i, arr) => {
                  const prev = arr[i + 1];
                  const diff = prev ? toNumber(w.weight_kg) - toNumber(prev.weight_kg) : null;
                  return (
                    <li key={w.id} className="history-row">
                      <div className="stack-4">
                        <span className="strong">{fmt(toNumber(w.weight_kg))} kg{w.body_fat != null && <span className="muted"> · {fmt(w.body_fat)}% gordura</span>}</span>
                        <span className="muted small">
                          {dateFmt.format(asDate(w.measured_on))}
                          {diff !== null && Math.abs(diff) >= 0.05 && ` · ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} kg`}
                        </span>
                      </div>
                      <button type="button" className="icon-btn small danger" aria-label={`Apagar registro de ${dateFmt.format(asDate(w.measured_on))}`} onClick={() => onDelete(w.id)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
