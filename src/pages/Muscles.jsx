import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { listAllSessions, listWorkouts } from '../data.js';
import { setsByMuscle, customMuscles, GROUPS, TARGET, labelOf } from '../muscles.js';
import MuscleMap from '../components/MuscleMap.jsx';
import { usePlan, planState } from '../plan.jsx';
import { ProLock } from '../components/ProGate.jsx';

const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const PERIODS = [
  { id: '7', label: 'Últimos 7 dias', days: 7 },
  { id: '30', label: 'Últimos 30 dias', days: 30 },
];

function status(v) {
  if (v <= 0) return 'Não treinado';
  if (v < TARGET.low) return 'Abaixo do recomendado';
  if (v <= TARGET.high) return 'Na faixa recomendada';
  return 'Acima da faixa';
}

export default function Muscles() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const period = PERIODS.find((p) => p.id === params.get('periodo')) ?? PERIODS[0];
  const [sessions, setSessions] = useState(null);
  const [custom, setCustom] = useState({});
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const pro = planState(usePlan().plan).pro;

  useEffect(() => {
    listAllSessions().then(setSessions).catch((e) => { setSessions([]); setError(traduzErro(e)); });
    listWorkouts().then((w) => setCustom(customMuscles(w))).catch(() => {});
  }, []);

  const data = useMemo(() => {
    if (!sessions) return null;
    const from = Date.now() - period.days * 864e5;
    const list = sessions.filter((s) => new Date(s.finished_at).getTime() >= from);
    const { groups, unknown } = setsByMuscle(list, custom);
    const weeks = period.days / 7;
    const perWeek = Object.fromEntries(GROUPS.map((g) => [g, groups[g].sets / weeks]));
    return { groups, unknown, perWeek, count: list.length, weeks };
  }, [sessions, custom, period.days]);

  const rows = data ? [...GROUPS].sort((a, b) => data.perWeek[b] - data.perWeek[a]) : [];
  const scaleMax = data ? Math.max(25, ...Object.values(data.perWeek)) : 25;
  const pct = (v) => `${(Math.min(v, scaleMax) / scaleMax) * 100}%`;
  const sel = selected && data ? data.groups[selected] : null;

  return (
    <main className="screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/evolucao'))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>
      <div className="stack-4">
        <h1 className="title">Músculos</h1>
        <p className="muted">Quanto cada grupo muscular foi treinado, em séries por semana.</p>
      </div>

      <div className="segmented two" role="radiogroup" aria-label="Período">
        {PERIODS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === period.id} className={p.id === period.id ? 'on' : ''}
            onClick={() => setParams(p.id === '7' ? {} : { periodo: p.id }, { replace: true })}>
            {p.label}
          </button>
        ))}
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}

      {!pro ? (
        <ProLock feature="musculos" />
      ) : !data ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : data.count === 0 ? (
        <section className="card empty">
          <div className="card-title">Nenhum treino neste período</div>
          <p className="muted">Finalize um treino e o mapa mostra quais músculos você trabalhou.</p>
          <Link to="/app" className="btn btn-primary">Ir para os treinos</Link>
        </section>
      ) : (
        <>
          <section className="card stack-12">
            <MuscleMap perWeek={data.perWeek} selected={selected} onSelect={setSelected} />
            <p className="muted small center-text" aria-live="polite">
              {sel
                ? `${labelOf(selected)}: ${fmt(data.perWeek[selected])} séries por semana${sel.exercises.size ? ` · ${[...sel.exercises.keys()].slice(0, 3).join(', ')}` : ''}`
                : 'Toque num músculo para ver os detalhes.'}
            </p>
          </section>

          <section className="stack-12" aria-label="Séries por músculo">
            <div className="row-between">
              <h2 className="h2">Séries por músculo</h2>
              <span className="muted small">{period.days === 7 ? 'na semana' : 'média por semana'}</span>
            </div>
            <ul className="msets">
              {rows.map((g) => {
                const v = data.perWeek[g];
                const direct = data.groups[g].direct / data.weeks;
                return (
                  <li key={g} className={`mset${selected === g ? ' on' : ''}`}>
                    <button type="button" className="mset-btn" onClick={() => setSelected(selected === g ? null : g)} aria-pressed={selected === g}>
                      <span className="row-between">
                        <span className="strong">{labelOf(g)}</span>
                        <span className="mono">{fmt(v)} {v === 1 ? 'série' : 'séries'}</span>
                      </span>
                      <span className="mset-track" aria-hidden="true">
                        <span className="mset-band" style={{ left: pct(TARGET.low), width: `calc(${pct(TARGET.high)} - ${pct(TARGET.low)})` }} />
                        {v > 0 && <span className="mset-bar" style={{ width: pct(v) }} />}
                      </span>
                      <span className="muted small">
                        {status(v)}
                        {v > 0 && direct === 0 ? ' · só como músculo auxiliar' : v > 0 && direct < v ? ` · ${fmt(direct)} diretas` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mset-key muted small">
              <span className="mset-key-band" aria-hidden="true" /> Faixa recomendada para ganhar músculo: {TARGET.low} a {TARGET.high} séries por semana
            </div>
            <p className="muted small">
              Contam só as séries de trabalho (aquecimento fica de fora). O músculo principal do exercício conta 1 série e os que ajudam contam meia: no supino, peito conta inteira e tríceps e ombros contam meia.
              {data.unknown > 0 && ` ${fmt(data.unknown)} séries de exercícios sem grupo muscular ficaram de fora.`}
            </p>
          </section>
        </>
      )}
    </main>
  );
}
