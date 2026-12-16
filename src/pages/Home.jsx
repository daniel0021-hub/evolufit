import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { usePlan, planState, FREE_WORKOUTS } from '../plan.jsx';
import { ProBadge } from '../components/ProGate.jsx';
import { useSession } from '../App.jsx';
import Logo from '../components/Logo.jsx';
import { listWorkouts, listAllSessions, saveWorkout, deleteWorkout, newWorkout, formatDuration, getProfile, workoutsFromTemplate, workoutsFromPlan, isOnboarded } from '../data.js';
import TemplatePicker from '../components/TemplatePicker.jsx';
import AIBuilder from '../components/AIBuilder.jsx';
import { findInLibrary } from '../library.js';
import { computeStats, achievementStatus } from '../achievements.js';
import { Flame } from '../components/Medal.jsx';

const WEEK = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const localDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function weekDays(sessions) {
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const trained = new Set(sessions.map((s) => localDay(new Date(s.finished_at))));
  return WEEK.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const t = localDay(d);
    return { label, day: d.getDate(), done: trained.has(t), today: t === localDay(today), future: t > localDay(today) };
  });
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

export default function Home() {
  const { session } = useSession();
  const navigate = useNavigate();
  const meta = session?.user?.user_metadata || {};
  const [name, setName] = useState(meta.display_name || meta.full_name || meta.name || '');
  const firstName = name.trim().split(' ')[0];

  const [workouts, setWorkouts] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(false);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState(params.get('bemvindo') ? 'Treinos salvos. Toque em um treino e depois em Iniciar para começar.' : '');
  const st = planState(usePlan().plan);
  // Plano grátis: confere se ainda cabem n treinos; se não, leva para a tela do Pro.
  const fits = (n = 1) => {
    if (st.pro || (workouts?.length ?? 0) + n <= FREE_WORKOUTS) return true;
    setPicker(false);
    navigate('/app/pro?de=treinos');
    return false;
  };

  useEffect(() => {
    getProfile().then((p) => p.name && setName(p.name)).catch(() => {});
    if (params.get('bemvindo')) setParams({}, { replace: true });
    Promise.all([listWorkouts(), listAllSessions(), isOnboarded().catch(() => true)])
      .then(([w, all, onboarded]) => {
        // Conta nova, sem nada: primeiros passos.
        if (!w.length && !all.length && !onboarded) return navigate('/app/comecar', { replace: true });
        setWorkouts(w);
        setSessions([...all].reverse());
      })
      .catch((e) => {
        setWorkouts([]);
        setError(traduzErro(e));
      });
  }, []);

  async function create() {
    if (!fits(1)) return;
    try {
      setBusy(true);
      const w = newWorkout();
      await saveWorkout(w);
      navigate(`/app/treino/${w.id}`);
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setBusy(false);
    }
  }

  async function fromTemplate(t) {
    setBusy(true);
    setError('');
    try {
      const created = workoutsFromTemplate(t, findInLibrary);
      if (!fits(created.length)) return;
      for (const w of created) await saveWorkout(w);
      setPicker(false);
      if (created.length === 1) return navigate(`/app/treino/${created[0].id}`);
      setWorkouts(await listWorkouts());
      setNotice(`${t.name}: ${created.length} treinos criados. Toque em um para ajustar as cargas.`);
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setBusy(false);
    }
  }

  async function fromPlan(plan) {
    setBusy(true);
    setError('');
    try {
      const created = workoutsFromPlan(plan, findInLibrary);
      if (!fits(created.length)) return;
      for (const w of created) await saveWorkout(w);
      setAi(false);
      setWorkouts(await listWorkouts());
      setNotice(`${plan.nome_plano}: ${created.length} ${created.length === 1 ? 'treino criado' : 'treinos criados'}. Toque em um para ajustar as cargas.`);
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setBusy(false);
    }
  }

  // Treinos iniciados e não finalizados (guardados no aparelho).
  async function removeWorkout(w) {
    if (!window.confirm(`Apagar o treino "${w.name || 'Sem nome'}"? O histórico dos treinos já feitos continua salvo.`)) return;
    try {
      await deleteWorkout(w.id);
      localStorage.removeItem(`evolufit-run-${w.id}`);
      setWorkouts((list) => list.filter((x) => x.id !== w.id));
      setNotice(`Treino "${w.name || 'Sem nome'}" apagado.`);
    } catch (e) {
      setError(traduzErro(e));
    }
  }

  const running = (workouts || []).filter((w) => localStorage.getItem(`evolufit-run-${w.id}`));

  const lastByWorkout = {};
  for (const s of sessions) if (s.workout_id && !lastByWorkout[s.workout_id]) lastByWorkout[s.workout_id] = s;

  const week = weekDays(sessions);
  const weekCount = week.filter((d) => d.done).length;
  const stats = computeStats(sessions);
  // Nos primeiros 7 dias do mês, convida a ver o resumo do mês anterior.
  const lastMonth = (() => {
    const now = new Date();
    if (now.getDate() > 7) return null;
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const count = sessions.filter((x) => {
      const d = new Date(x.finished_at);
      return d.getFullYear() === pm.getFullYear() && d.getMonth() === pm.getMonth();
    }).length;
    if (!count) return null;
    return { key: `${pm.getFullYear()}-${String(pm.getMonth() + 1).padStart(2, '0')}`, name: new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(pm), count };
  })();
  const unlocked = achievementStatus(stats).filter((a) => a.done).length;

  return (
    <main className="screen tab-screen">
      <div className="row-between">
        <Logo />
      </div>

      <div className="stack-4">
        <p className="muted">{greeting()}{firstName ? `, ${firstName}` : ''}</p>
        <h1 className="title">Bora treinar?</h1>
      </div>

      <section className="card week-card" aria-label="Sua semana">
        <div className="row-between">
          <span className="strong">Sua semana</span>
          {stats.streak > 0 ? (
            <span className="streak-pill" aria-label={`Sequência de ${stats.streak} ${stats.streak === 1 ? 'semana' : 'semanas'}`}>
              <Flame size={16} /> {stats.streak} {stats.streak === 1 ? 'semana' : 'semanas'}
            </span>
          ) : (
            <span className="muted small">{weekCount} {weekCount === 1 ? 'treino' : 'treinos'}</span>
          )}
        </div>
        <ol className="week">
          {week.map((d, i) => (
            <li key={i} className={`wday${d.done ? ' done' : ''}${d.today ? ' today' : ''}${d.future ? ' future' : ''}`} aria-label={`${d.day}: ${d.done ? 'treinou' : 'sem treino'}`}>
              <span className="wlabel">{d.label}</span>
              <span className="wdot">
                {d.done ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                ) : d.day}
              </span>
            </li>
          ))}
        </ol>
        {sessions.length > 0 && (
          <div className="row-between week-foot">
            <span className="small muted">
              {stats.streak > 0 && !stats.trainedThisWeek
                ? 'Treine esta semana para manter a sequência.'
                : `${weekCount} ${weekCount === 1 ? 'treino' : 'treinos'} esta semana · recorde: ${stats.bestStreak} ${stats.bestStreak === 1 ? 'semana' : 'semanas'}`}
            </span>
            <Link to="/app/evolucao#conquistas" className="small link-accent">{unlocked} conquistas</Link>
          </div>
        )}
      </section>

      {st.kind === 'trial' && (
        <Link to="/app/pro" className="trial-banner">
          <ProBadge />
          <span className="grow-min small">Teste grátis do Pro: {st.daysLeft === 1 ? 'falta 1 dia' : `faltam ${st.daysLeft} dias`}</span>
          <span className="small strong">Ver planos</span>
        </Link>
      )}
      {st.kind === 'free' && st.trialEnded && (
        <Link to="/app/pro" className="trial-banner ended">
          <ProBadge />
          <span className="grow-min small">Seu teste do Pro acabou. Assine e continue com tudo liberado.</span>
          <span className="small strong">Assinar</span>
        </Link>
      )}

      {lastMonth && (
        <Link to={`/app/resumo?mes=${lastMonth.key}`} className="card tools-link month-teaser">
          <span className="reminder-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6" /></svg>
          </span>
          <span className="grow-min stack-0">
            <span className="strong">Seu resumo de {lastMonth.name} está pronto</span>
            <span className="muted small">{lastMonth.count} {lastMonth.count === 1 ? 'treino' : 'treinos'} no mês. Veja recordes e músculos.</span>
          </span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </Link>
      )}

      <h2 className="h2">Seus treinos</h2>

      {error && <p className="msg error" role="alert">{error}</p>}

      {running.map((w) => (
        <Link key={w.id} to={`/app/treino/${w.id}/iniciar`} className="resume-banner">
          <span className="pulse" aria-hidden="true" />
          <span className="grow-min stack-0">
            <span className="strong">Treino em andamento</span>
            <span className="small">{w.name}</span>
          </span>
          <span className="strong">Continuar</span>
        </Link>
      ))}

      {workouts === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : workouts.length === 0 ? (
        <section className="card empty">
          <div className="card-title">Nenhum treino ainda</div>
          <p className="muted">Comece com um modelo pronto, como ABC ou Full Body, ou monte o seu do zero em "Novo treino".</p>
        </section>
      ) : (
        <ul className="list">
          {workouts.map((w) => {
            const nEx = w.exercises?.length ?? 0;
            const nSets = (w.exercises ?? []).reduce((a, e) => a + (e.sets?.length ?? 0), 0);
            const last = lastByWorkout[w.id];
            return (
              <li key={w.id} className="card workout-card">
                <Link to={`/app/treino/${w.id}`} className="workout-link">
                  <span className="card-title">{w.name || 'Sem nome'}</span>
                  <span className="muted small">
                    {nEx} {nEx === 1 ? 'exercício' : 'exercícios'} · {nSets} {nSets === 1 ? 'série' : 'séries'}
                    {last && ` · último: ${dateFmt.format(new Date(last.finished_at))}`}
                  </span>
                </Link>
                <button type="button" className="icon-btn small delete-btn" aria-label={`Apagar ${w.name || 'treino'}`} onClick={() => removeWorkout(w)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg>
                </button>
                <Link
                  to={`/app/treino/${w.id}/iniciar`}
                  className={`play-btn${nEx === 0 ? ' disabled' : ''}`}
                  aria-label={`Iniciar ${w.name}`}
                  aria-disabled={nEx === 0}
                  onClick={(e) => nEx === 0 && e.preventDefault()}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {notice && <p className="msg info" role="status">{notice}</p>}

      {picker && <TemplatePicker busy={busy} onClose={() => setPicker(false)} onBlank={create} onTemplate={fromTemplate} onAI={() => { setPicker(false); if (st.pro) setAi(true); else navigate('/app/pro?de=ia'); }} />}
      {ai && <AIBuilder busy={busy} onClose={() => setAi(false)} onSave={fromPlan} />}

      {!st.pro && workouts?.length > 0 && (
        <p className="muted small center-text">
          Plano grátis: {Math.min(workouts.length, FREE_WORKOUTS)} de {FREE_WORKOUTS} treinos.{' '}
          {workouts.length >= FREE_WORKOUTS && <Link to="/app/pro?de=treinos" className="link-accent">Treinos ilimitados no Pro</Link>}
        </p>
      )}
      <button type="button" className="btn btn-outline" onClick={() => (fits(1) ? setPicker(true) : null)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        Novo treino
      </button>

      {sessions.length > 0 && (
        <section className="stack-12">
          <h2 className="h2">Histórico</h2>
          <ul className="list">
            {sessions.slice(0, 5).map((s) => (
              <li key={s.id} className="history-row">
                <div className="stack-4">
                  <span className="strong">{s.workout_name}</span>
                  <span className="muted small">
                    {dateFmt.format(new Date(s.finished_at))} · {s.sets_done} {s.sets_done === 1 ? 'série' : 'séries'} · {Math.round(s.volume_kg).toLocaleString('pt-BR')} kg
                  </span>
                </div>
                <span className="mono">{formatDuration(s.duration_seconds)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
