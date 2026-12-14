import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import {
  listWeights, addWeight, deleteWeight, getProfile, saveProfile, bmiInfo, todayISO, toNumber, MISSING_TABLE,
} from '../data.js';
import LineChart from '../components/LineChart.jsx';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const asDate = (iso) => new Date(`${iso}T12:00:00Z`);

const BMI_MIN = 15;
const BMI_MAX = 40;
const BMI_BANDS = [
  { label: 'Abaixo do peso', short: 'Abaixo', range: '< 18,5', from: BMI_MIN, to: 18.5, cls: 'b1' },
  { label: 'Peso normal', short: 'Normal', range: '18,5–24,9', from: 18.5, to: 25, cls: 'b2' },
  { label: 'Sobrepeso', short: 'Sobrepeso', range: '25–29,9', from: 25, to: 30, cls: 'b3' },
  { label: 'Obesidade', short: 'Obesidade', range: '≥ 30', from: 30, to: BMI_MAX, cls: 'b4' },
];
const bmiPos = (v) => Math.max(1, Math.min(99, ((v - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100));

export default function Body() {
  const [weights, setWeights] = useState(null);
  const [profile, setProfile] = useState({});
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [form, setForm] = useState({ weight_kg: '', body_fat: '', measured_on: todayISO() });
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState('all');
  const [metric, setMetric] = useState('peso');
  const [heightInput, setHeightInput] = useState('');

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

  async function onSaveHeight(e) {
    e.preventDefault();
    const h = toNumber(heightInput);
    if (h < 100 || h > 250) return setError('Digite a altura em centímetros, entre 100 e 250. Ex.: 175');
    setError('');
    try {
      const next = { ...profile, height_cm: String(Math.round(h)) };
      await saveProfile(next);
      setProfile(next);
    } catch (err) {
      setError(traduzErro(err));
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
  const hasHeight = toNumber(profile.height_cm) > 0;
  const hasFat = list.some((w) => w.body_fat != null);
  const METRICS = [
    { id: 'peso', label: 'Peso', unit: 'kg' },
    ...(hasHeight ? [{ id: 'imc', label: 'IMC', unit: '' }] : []),
    ...(hasFat ? [{ id: 'gordura', label: '% gordura', unit: '%' }] : []),
  ];
  const m = METRICS.find((x) => x.id === metric) ?? METRICS[0];
  const points = list
    .filter((w) => asDate(w.measured_on).getTime() >= cutoff)
    .filter((w) => m.id !== 'gordura' || w.body_fat != null)
    .map((w) => {
      const kg = toNumber(w.weight_kg);
      const v = m.id === 'imc' ? bmiInfo(kg, profile.height_cm).value : m.id === 'gordura' ? toNumber(w.body_fat) : kg;
      return { t: asDate(w.measured_on), v, label: m.id === 'peso' ? (w.body_fat != null ? `${fmt(w.body_fat)}% de gordura` : undefined) : `${fmt(kg)} kg` };
    });

  const change = latest && first && list.length > 1 ? toNumber(latest.weight_kg) - toNumber(first.weight_kg) : null;
  let goalPct = null;
  if (goal && first && latest) {
    const total = toNumber(first.weight_kg) - goal;
    const done = toNumber(first.weight_kg) - toNumber(latest.weight_kg);
    goalPct = total === 0 ? 100 : Math.max(0, Math.min(100, (done / total) * 100));
  }
  const toGo = goal && latest ? toNumber(latest.weight_kg) - goal : null;
  const lastFat = [...list].reverse().find((w) => w.body_fat != null);
  const hM = toNumber(profile.height_cm) / 100;
  const healthyRange = hM ? [18.5 * hM * hM, 24.9 * hM * hM] : null;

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
                <LineChart points={points} unit={m.unit} ariaLabel={`${m.label} ao longo do tempo`} />
              ) : (
                <p className="muted small">Registre seu peso em outro dia para ver a linha do gráfico.</p>
              )}

              {METRICS.length > 1 && list.length > 1 && (
                <div className="segmented small" style={{ gridTemplateColumns: `repeat(${METRICS.length}, minmax(0,1fr))` }} role="radiogroup" aria-label="O que mostrar no gráfico">
                  {METRICS.map((x) => (
                    <button key={x.id} type="button" role="radio" aria-checked={x.id === m.id} className={x.id === m.id ? 'on' : ''} onClick={() => setMetric(x.id)}>{x.label}</button>
                  ))}
                </div>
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
                <span className="muted small">% de gordura</span>
                {lastFat ? (
                  <>
                    <span className="stat-value">{fmt(toNumber(lastFat.body_fat))}%</span>
                    <span className="muted small">{fmt(toNumber(latest.weight_kg) * (1 - toNumber(lastFat.body_fat) / 100))} kg de massa magra</span>
                  </>
                ) : (
                  <span className="muted small">Informe ao registrar o peso</span>
                )}
              </div>
            </div>
          )}

          {(
            <section className="card bmi-card" aria-label="IMC">
              <div className="row-between">
                <div className="stack-4">
                  <span className="muted small">IMC · índice de massa corporal</span>
                  {bmi && hasHeight ? (
                    <span className="hero-num">{fmt(bmi.value)} <small>{bmi.label}</small></span>
                  ) : !hasHeight ? (
                    <span className="strong">Informe sua altura para calcular o IMC</span>
                  ) : (
                    <span className="strong">Registre seu peso abaixo para calcular o IMC</span>
                  )}
                </div>
              </div>
              {!hasHeight && (
                <form className="height-form" onSubmit={onSaveHeight}>
                  <div className="field grow-min">
                    <label htmlFor="b-h">Altura (cm)</label>
                    <input id="b-h" inputMode="numeric" placeholder="Ex.: 175" value={heightInput} onChange={(e) => setHeightInput(e.target.value.replace(/\D/g, ''))} />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={!heightInput}>Salvar</button>
                </form>
              )}
              {hasHeight && !bmi && healthyRange && (
                <p className="muted small">Para a sua altura ({profile.height_cm} cm), a faixa de peso normal vai de <strong className="text-strong">{fmt(healthyRange[0])}</strong> a <strong className="text-strong">{fmt(healthyRange[1])} kg</strong>.</p>
              )}
              {bmi && hasHeight && (
                <>
                  <div className="bmi-scale" aria-hidden="true">
                    {BMI_BANDS.map((b) => (
                      <div key={b.label} className={`bmi-band ${b.cls}${bmi.label === b.label ? ' on' : ''}`} style={{ flex: b.to - b.from }} />
                    ))}
                    <div className="bmi-marker" style={{ left: `${bmiPos(bmi.value)}%` }} />
                  </div>
                  <div className="bmi-legend">
                    {BMI_BANDS.map((b) => (
                      <span key={b.label} className={bmi.label === b.label ? 'on' : ''} style={{ flex: b.to - b.from }}>
                        {b.short}<br /><span className="muted">{b.range}</span>
                      </span>
                    ))}
                  </div>
                  {healthyRange && (
                    <p className="muted small">Para a sua altura, a faixa de peso normal vai de <strong className="text-strong">{fmt(healthyRange[0])}</strong> a <strong className="text-strong">{fmt(healthyRange[1])} kg</strong>. O IMC não diferencia músculo de gordura, então use junto com o % de gordura.</p>
                  )}
                </>
              )}
            </section>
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
