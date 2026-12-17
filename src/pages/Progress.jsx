import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { listAllSessions, exerciseKey, oneRepMax, toNumber } from '../data.js';
import LineChart from '../components/LineChart.jsx';
import Medal from '../components/Medal.jsx';
import MonthCalendar from '../components/MonthCalendar.jsx';
import { computeStats, achievementStatus } from '../achievements.js';
import { usePlan, planState } from '../plan.jsx';
import { ProLock, ProBadge } from '../components/ProGate.jsx';

function Achievements({ sessions }) {
  useEffect(() => {
    if (window.location.hash === '#conquistas') document.getElementById('conquistas')?.scrollIntoView({ block: 'start' });
  }, []);
  const stats = computeStats(sessions);
  const list = achievementStatus(stats);
  const done = list.filter((a) => a.done).length;
  // Desbloqueadas primeiro, depois as mais perto de sair.
  const ordered = [...list].sort((a, b) => (b.done - a.done) || (b.pct - a.pct));
  const show = (a) => (a.goal >= 1000 ? `${fmt(Math.min(a.current, a.goal) / 1000)} / ${fmt(a.goal / 1000)} t` : `${fmt(Math.min(a.current, a.goal))} / ${a.goal}`);
  return (
    <section className="stack-12" id="conquistas" aria-label="Conquistas">
      <div className="row-between">
        <h2 className="h2">Conquistas</h2>
        <span className="muted small">{done} de {list.length}</span>
      </div>
      <div className="streak-row">
        <div className="stat"><span className="stat-value">{stats.streak}</span><span className="muted small">semanas seguidas</span></div>
        <div className="stat"><span className="stat-value">{stats.bestStreak}</span><span className="muted small">melhor sequência</span></div>
        <div className="stat"><span className="stat-value">{stats.records}</span><span className="muted small">recordes</span></div>
      </div>
      <ul className="ach-grid">
        {ordered.map((a) => (
          <li key={a.id} className={`ach${a.done ? ' on' : ''}`}>
            <Medal group={a.group} done={a.done} size={44} />
            <span className="ach-title">{a.title}</span>
            <span className="ach-desc">{a.desc}</span>
            {!a.done && a.goal > 1 && (
              <span className="ach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(a.pct * 100)} aria-label={`${a.title}: ${show(a)}`}>
                <span style={{ width: `${a.pct * 100}%` }} />
              </span>
            )}
            {!a.done && a.goal > 1 && <span className="ach-desc">{show(a)}</span>}
            {a.done && <span className="ach-desc accent">Desbloqueada</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const METRICS = [
  { id: 'max', label: 'Carga máx.', unit: 'kg', help: 'Maior carga usada em uma série.' },
  { id: 'rm', label: '1RM estimado', unit: 'kg', help: 'Carga estimada para 1 repetição máxima, a partir da carga e das repetições.' },
  { id: 'volume', label: 'Volume', unit: 'kg', help: 'Soma de carga × repetições de todas as séries do exercício.' },
];

const monthLabelFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const num = (v) => Math.round(v * 10) / 10;
const fmt = (v) => num(v).toLocaleString('pt-BR');

function sessionStats(session, key) {
  const ex = (session.exercises || []).filter((e) => exerciseKey(e.name) === key && (!e.kind || e.kind === 'reps'));
  const sets = ex.flatMap((e) => e.sets || []).filter((x) => x.type !== 'warmup').map((s) => ({ kg: toNumber(s.kg), reps: toNumber(s.reps) }));
  if (!sets.length) return null;
  const top = sets.reduce((a, s) => (s.kg > a.kg || (s.kg === a.kg && s.reps > a.reps) ? s : a), sets[0]);
  return {
    max: top.kg,
    rm: Math.max(...sets.map((s) => oneRepMax(s.kg, s.reps))),
    volume: sets.reduce((a, s) => a + s.kg * s.reps, 0),
    best: `${fmt(top.kg)} kg × ${top.reps}`,
    sets: sets.length,
  };
}

export default function Progress() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');
  const [exercise, setExercise] = useState(() => localStorage.getItem('evolufit-progress-ex') || '');
  const [metric, setMetric] = useState(() => localStorage.getItem('evolufit-progress-metric') || 'max');

  useEffect(() => {
    listAllSessions().then(setSessions).catch((e) => { setSessions([]); setError(traduzErro(e)); });
  }, []);

  // Lembra a última escolha de exercício e métrica.
  useEffect(() => { if (exercise) localStorage.setItem('evolufit-progress-ex', exercise); }, [exercise]);
  useEffect(() => { localStorage.setItem('evolufit-progress-metric', metric); }, [metric]);

  // Exercícios que aparecem no histórico, do mais treinado ao menos.
  const exercises = useMemo(() => {
    const map = new Map();
    for (const s of sessions || []) {
      for (const e of s.exercises || []) {
        const k = exerciseKey(e.name);
        if (!k) continue;
        const cur = map.get(k) || { key: k, name: e.name.trim(), count: 0 };
        cur.count += 1;
        map.set(k, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [sessions]);

  const selected = exercises.find((e) => e.key === exercise) ?? exercises[0];
  const m = METRICS.find((x) => x.id === metric) ?? METRICS[0];

  const rows = useMemo(() => {
    if (!selected) return [];
    return (sessions || [])
      .map((s) => ({ s, st: sessionStats(s, selected.key) }))
      .filter((r) => r.st)
      .map(({ s, st }) => ({ t: new Date(s.finished_at), v: num(st[m.id]), label: `melhor série: ${st.best}`, st, s }));
  }, [sessions, selected, m.id]);

  // Resumo geral
  const now = new Date();
  const monthCount = (sessions || []).filter((s) => {
    const d = new Date(s.finished_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const totalVolume = (sessions || []).reduce((a, s) => a + toNumber(s.volume_kg), 0);
  const totalTime = (sessions || []).reduce((a, s) => a + (s.duration_seconds || 0), 0);

  const first = rows[0];
  const lastRow = rows.at(-1);
  const record = rows.reduce((a, r) => (!a || r.v > a.v ? r : a), null);
  const change = first && lastRow && first.v > 0 ? ((lastRow.v - first.v) / first.v) * 100 : null;

  const pro = planState(usePlan().plan).pro;
  const ml = monthLabelFmt.format(new Date());
  const monthLabel = ml[0].toUpperCase() + ml.slice(1);
  return (
    <main className="screen tab-screen">
      <h1 className="title">Sua evolução</h1>

      <Link to="/app/resumo" className="card tools-link">
        <span className="reminder-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6" /></svg>
        </span>
        <span className="grow-min stack-0">
          <span className="strong">Resumo do mês {!pro && <ProBadge />}</span>
          <span className="muted small">{monthLabel}: treinos, recordes e comparação</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      </Link>
      <Link to="/app/musculos" className="card tools-link">
        <span className="reminder-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="4.5" r="2" /><path d="M6 8.5l6 1.5 6-1.5M12 10v5M12 15l-3 6M12 15l3 6" /></svg>
        </span>
        <span className="grow-min stack-0">
          <span className="strong">Músculos {!pro && <ProBadge />}</span>
          <span className="muted small">Mapa do corpo e séries por músculo na semana</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      </Link>
      <Link to="/app/calculadoras" className="card tools-link">
        <span className="reminder-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2" /></svg>
        </span>
        <span className="grow-min stack-0">
          <span className="strong">Calculadoras</span>
          <span className="muted small">Carga máxima (1RM) e anilhas na barra</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      </Link>

      {error && <p className="msg error" role="alert">{error}</p>}

      {sessions === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : sessions.length === 0 ? (
        <section className="card empty">
          <div className="card-title">Nenhum treino finalizado ainda</div>
          <p className="muted">Finalize um treino e a sua evolução aparece aqui: carga, 1RM estimado e volume de cada exercício.</p>
          <Link to="/app" className="btn btn-primary">Ir para os treinos</Link>
        </section>
      ) : (
        <>
          <div className="stats">
            <div className="stat"><span className="stat-value">{sessions.length}</span><span className="muted small">treinos</span></div>
            <div className="stat"><span className="stat-value">{monthCount}</span><span className="muted small">este mês</span></div>
            <div className="stat"><span className="stat-value">{totalTime >= 3600 ? `${fmt(totalTime / 3600)}h` : `${Math.round(totalTime / 60)}min`}</span><span className="muted small">treinando</span></div>
          </div>
          <p className="muted small center-text">{fmt(totalVolume)} kg levantados no total</p>

          <MonthCalendar sessions={sessions} />

          <div className="field">
            <label htmlFor="ex-select">Exercício</label>
            <select id="ex-select" className="select" value={selected?.key ?? ''} onChange={(e) => setExercise(e.target.value)}>
              {exercises.map((e) => (
                <option key={e.key} value={e.key}>{e.name} ({e.count}×)</option>
              ))}
            </select>
          </div>

          <div className="segmented" role="radiogroup" aria-label="Métrica">
            {METRICS.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === m.id} className={x.id === m.id ? 'on' : ''} onClick={() => setMetric(x.id)}>
                {x.label}
              </button>
            ))}
          </div>

          {!pro && rows.length > 0 && <ProLock feature="graficos" compact />}
          {pro && rows.length > 0 && (
            <section className="card chart-card">
              <div className="row-between chart-head">
                <div className="stack-4">
                  <span className="muted small">{m.label}</span>
                  <span className="hero-num">{fmt(lastRow.v)} <small>{m.unit}</small></span>
                </div>
                {change !== null && rows.length > 1 && (
                  <span className={`delta${change >= 0 ? ' up' : ' down'}`}>
                    {change >= 0 ? '▲' : '▼'} {fmt(Math.abs(change))}%
                    <small> desde o início</small>
                  </span>
                )}
              </div>
              {rows.length > 1 ? (
                <LineChart points={rows} unit={m.unit} ariaLabel={`${m.label} de ${selected.name} ao longo do tempo`} />
              ) : (
                <p className="muted small">Faça este exercício em mais um treino para ver a linha de evolução.</p>
              )}
              <p className="muted small">{m.help} Recorde: <strong className="text-strong">{fmt(record.v)} {m.unit}</strong> em {dateFmt.format(record.t)}.</p>
            </section>
          )}

          {selected && (
            <Link to={`/app/exercicio/${encodeURIComponent(selected.name)}`} className="btn btn-outline">
              Recordes e histórico de {selected.name}
            </Link>
          )}

          <section className="stack-12">
            <h2 className="h2">Registros · {selected?.name}</h2>
            <ul className="list">
              {[...rows].reverse().map((r) => (
                <li key={r.s.id ?? r.s.finished_at}>
                  <Link to={`/app/historico/${r.s.id}`} className="history-row history-link">
                    <div className="stack-4 grow-min">
                      <span className="strong">{dateFmt.format(r.t)}</span>
                      <span className="muted small">{r.st.sets} {r.st.sets === 1 ? 'série' : 'séries'} · melhor {r.st.best}</span>
                    </div>
                    <span className="mono">{fmt(r.v)} {m.unit}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {sessions !== null && <Achievements sessions={sessions} />}
    </main>
  );
}
