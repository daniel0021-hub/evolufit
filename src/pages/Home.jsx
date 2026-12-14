import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isConfigured, traduzErro } from '../supabase.js';
import { useSession } from '../App.jsx';
import Logo from '../components/Logo.jsx';
import { listWorkouts, listSessions, saveWorkout, newWorkout, formatDuration } from '../data.js';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

export default function Home() {
  const { session } = useSession();
  const navigate = useNavigate();
  const user = session?.user;
  const firstName = (user?.user_metadata?.full_name || user?.user_metadata?.name || '').split(' ')[0];

  const [workouts, setWorkouts] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([listWorkouts(), listSessions(5)])
      .then(([w, s]) => {
        setWorkouts(w);
        setSessions(s);
      })
      .catch((e) => {
        setWorkouts([]);
        setError(traduzErro(e));
      });
  }, []);

  async function create() {
    try {
      const w = newWorkout();
      await saveWorkout(w);
      navigate(`/app/treino/${w.id}`);
    } catch (e) {
      setError(traduzErro(e));
    }
  }

  // Treinos iniciados e não finalizados (guardados no aparelho).
  const running = (workouts || []).filter((w) => localStorage.getItem(`evolufit-run-${w.id}`));

  const lastByWorkout = {};
  for (const s of sessions) if (s.workout_id && !lastByWorkout[s.workout_id]) lastByWorkout[s.workout_id] = s;

  return (
    <main className="screen">
      <div className="row-between">
        <Logo />
        {isConfigured && (
          <button type="button" className="btn-small" onClick={() => supabase.auth.signOut()}>Sair</button>
        )}
      </div>

      <div className="stack-4">
        <p className="muted small">{firstName ? `Olá, ${firstName}` : 'Olá!'}</p>
        <h1 className="title">Seus treinos</h1>
      </div>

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
          <p className="muted">Crie seu primeiro treino, por exemplo "Treino A · Peito e tríceps", e adicione os exercícios com séries e repetições.</p>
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

      <button type="button" className="btn btn-outline" onClick={create}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        Novo treino
      </button>

      <Link to="/app/evolucao" className="card progress-link">
        <span className="progress-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19l5-6 4 3 7-9" /><path d="M15 7h5v5" /></svg>
        </span>
        <span className="grow-min stack-4">
          <span className="strong">Sua evolução</span>
          <span className="muted small">Gráfico de carga, 1RM e volume por exercício</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </Link>

      {sessions.length > 0 && (
        <section className="stack-12">
          <h2 className="h2">Histórico</h2>
          <ul className="list">
            {sessions.map((s) => (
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
