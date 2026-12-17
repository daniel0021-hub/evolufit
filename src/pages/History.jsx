// Todos os treinos feitos, por mês. Tocar em um abre para ver, corrigir ou apagar.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listAllSessions, formatDuration } from '../data.js';
import { traduzErro } from '../supabase.js';

const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });

export function SessionRow({ s }) {
  return (
    <li>
      <Link to={`/app/historico/${s.id}`} className="history-row history-link">
        <div className="stack-4 grow-min">
          <span className="strong ellipsis">{s.workout_name}{s._pending && <span className="pending-dot" title="Ainda não enviado para a nuvem" />}</span>
          <span className="muted small">
            {dayFmt.format(new Date(s.finished_at))} · {s.sets_done} {s.sets_done === 1 ? 'série' : 'séries'} · {Math.round(s.volume_kg || 0).toLocaleString('pt-BR')} kg
          </span>
        </div>
        <span className="mono">{formatDuration(s.duration_seconds)}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="muted"><path d="M9 6l6 6-6 6" /></svg>
      </Link>
    </li>
  );
}

export default function History() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    listAllSessions().then((all) => setSessions([...all].reverse())).catch((e) => { setSessions([]); setError(traduzErro(e)); });
  }, []);

  const groups = [];
  for (const s of sessions || []) {
    const key = monthFmt.format(new Date(s.finished_at));
    if (groups.at(-1)?.key !== key) groups.push({ key, items: [] });
    groups.at(-1).items.push(s);
  }

  return (
    <main className="screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => navigate('/app')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>
      <h1 className="title">Histórico</h1>
      {params.get('apagado') && <p className="msg info small" role="status">Treino apagado do histórico.</p>}
      {error && <p className="msg error" role="alert">{error}</p>}
      {sessions === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : sessions.length === 0 ? (
        <section className="card empty">
          <div className="card-title">Nenhum treino feito ainda</div>
          <p className="muted">Quando você finalizar um treino, ele aparece aqui. Dá para abrir e corrigir cargas, séries e data.</p>
          <Link to="/app" className="btn btn-primary">Ir para os treinos</Link>
        </section>
      ) : (
        <>
          <p className="muted small">{sessions.length} {sessions.length === 1 ? 'treino feito' : 'treinos feitos'}. Toque em um para ver, corrigir ou apagar.</p>
          {groups.map((g) => (
            <section key={g.key} className="stack-8">
              <h2 className="label-up cap">{g.key} · {g.items.length}</h2>
              <ul className="list">{g.items.map((s) => <SessionRow key={s.id} s={s} />)}</ul>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
