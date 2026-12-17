import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { formatDuration } from '../data.js';

const WEEK = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Sigla do treino: "A · Peito" -> "A", "Treino B" -> "B", "Pernas" -> "PE".
export function workoutTag(name = '') {
  const first = name.split('·')[0].trim();
  const m = first.match(/^(?:treino\s+)?([A-Z0-9])$/i) || first.match(/^treino\s+([A-Z0-9])\b/i);
  if (m) return m[1].toUpperCase();
  return first.slice(0, 2).toUpperCase() || '•';
}

export default function MonthCalendar({ sessions }) {
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState(null);

  const byDay = useMemo(() => {
    const map = new Map();
    for (const s of sessions) {
      const k = keyOf(new Date(s.finished_at));
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    return map;
  }, [sessions]);

  const today = new Date();
  const base = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const lead = (base.getDay() + 6) % 7;
  const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(base.getFullYear(), base.getMonth(), i + 1))];
  const monthCount = cells.filter((d) => d && byDay.has(keyOf(d))).length;
  const firstSession = sessions.length ? new Date(sessions[0].finished_at) : today;
  const canBack = base > new Date(firstSession.getFullYear(), firstSession.getMonth(), 1);
  const pickedList = picked ? byDay.get(keyOf(picked)) || [] : [];

  const go = (n) => { setOffset((o) => o + n); setPicked(null); };

  return (
    <section className="card cal" aria-label="Calendário de treinos">
      <div className="row-between">
        <button type="button" className="icon-btn small" aria-label="Mês anterior" onClick={() => go(-1)} disabled={!canBack}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="stack-0 center-text">
          <span className="strong cal-title">{monthFmt.format(base)}</span>
          <span className="muted small">{monthCount} {monthCount === 1 ? 'dia treinado' : 'dias treinados'}</span>
        </div>
        <button type="button" className="icon-btn small" aria-label="Próximo mês" onClick={() => go(1)} disabled={offset >= 0}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="cal-grid" role="grid">
        {WEEK.map((w, i) => <span key={i} className="cal-wd" aria-hidden="true">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const list = byDay.get(keyOf(d));
          const isToday = keyOf(d) === keyOf(today);
          const isPicked = picked && keyOf(d) === keyOf(picked);
          const future = d > today;
          const label = `${d.getDate()}: ${list ? list.map((s) => s.workout_name).join(', ') : 'sem treino'}`;
          return (
            <button
              key={i}
              type="button"
              className={`cal-day${list ? ' on' : ''}${isToday ? ' today' : ''}${isPicked ? ' picked' : ''}${future ? ' future' : ''}`}
              aria-label={label}
              aria-pressed={!!isPicked}
              disabled={!list}
              onClick={() => setPicked(isPicked ? null : d)}
            >
              <span className="cal-n">{d.getDate()}</span>
              {list && <span className="cal-tag">{list.length > 1 ? `${workoutTag(list[0].workout_name)}+` : workoutTag(list[0].workout_name)}</span>}
            </button>
          );
        })}
      </div>
      {picked && (
        <div className="cal-detail" aria-live="polite">
          <span className="small strong cap">{dayFmt.format(picked)}</span>
          <ul className="list tight">
            {pickedList.map((s, i) => (
              <li key={s.id ?? i}>
                <Link to={`/app/historico/${s.id}`} className="row-between cal-link">
                  <span className="row-left nowrap"><span className="cal-tag solo">{workoutTag(s.workout_name)}</span>{s.workout_name}</span>
                  <span className="muted small">{formatDuration(s.duration_seconds)} · {Math.round(s.volume_kg || 0).toLocaleString('pt-BR')} kg</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!picked && monthCount > 0 && <p className="muted small">Toque em um dia marcado para ver o treino feito. Tocando no treino, dá para corrigir.</p>}
    </section>
  );
}
