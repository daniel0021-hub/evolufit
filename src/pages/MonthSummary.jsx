import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { listAllSessions, listWorkouts, exerciseKey, toNumber, formatDuration } from '../data.js';
import { isWorkSet } from '../sets.js';
import { setsByMuscle, customMuscles, cardioTotals, GROUPS, labelOf } from '../muscles.js';
import MuscleMap from '../components/MuscleMap.jsx';
import { usePlan, planState } from '../plan.jsx';
import { ProLock } from '../components/ProGate.jsx';

const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const fmt = (v, d = 1) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const parseKey = (k) => {
  const m = /^(\d{4})-(\d{2})$/.exec(k || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : null;
};
const inMonth = (s, d) => {
  const f = new Date(s.finished_at);
  return f.getFullYear() === d.getFullYear() && f.getMonth() === d.getMonth();
};

// Números de um mês.
function monthStats(list) {
  const days = new Set(list.map((s) => new Date(s.finished_at).toDateString()));
  let sets = 0;
  for (const s of list) for (const e of s.exercises || []) sets += (e.sets || []).filter(isWorkSet).length;
  return {
    count: list.length,
    days: days.size,
    seconds: list.reduce((a, s) => a + toNumber(s.duration_seconds), 0),
    volume: list.reduce((a, s) => a + toNumber(s.volume_kg), 0),
    sets,
  };
}

// Recordes de carga batidos no mês (comparando com tudo o que veio antes).
function monthRecords(all, month) {
  const max = {};
  const out = [];
  for (const s of all) {
    for (const e of s.exercises || []) {
      if (e.kind && e.kind !== 'reps') continue;
      const k = exerciseKey(e.name);
      const best = Math.max(0, ...(e.sets || []).filter(isWorkSet).map((x) => toNumber(x.kg)));
      if (!k || !best) continue;
      if (inMonth(s, month) && max[k] !== undefined && best > max[k]) {
        const prev = out.find((r) => r.key === k);
        if (prev) Object.assign(prev, { kg: best, t: new Date(s.finished_at) });
        else out.push({ key: k, name: e.name.trim(), before: max[k], kg: best, t: new Date(s.finished_at) });
      }
      max[k] = Math.max(max[k] ?? 0, best);
    }
  }
  return out;
}

function Delta({ now, before, unit = '', format = (v) => fmt(v) }) {
  const diff = now - before;
  if (!before && !now) return <span className="muted small">&nbsp;</span>;
  if (Math.abs(diff) < 1e-9) return <span className="muted small">igual ao mês anterior</span>;
  return (
    <span className={`small mdelta${diff > 0 ? ' up' : ''}`}>
      {diff > 0 ? '▲' : '▼'} {format(Math.abs(diff))}{unit}
    </span>
  );
}

export default function MonthSummary() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [sessions, setSessions] = useState(null);
  const [custom, setCustom] = useState({});
  const [error, setError] = useState('');
  const pro = planState(usePlan().plan).pro;

  useEffect(() => {
    listAllSessions().then(setSessions).catch((e) => { setSessions([]); setError(traduzErro(e)); });
    listWorkouts().then((w) => setCustom(customMuscles(w))).catch(() => {});
  }, []);

  const today = new Date();
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  const asked = parseKey(params.get('mes'));
  const month = asked && asked <= current ? asked : current;
  const prevMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const first = sessions?.length ? new Date(sessions[0].finished_at) : today;
  const canBack = month > new Date(first.getFullYear(), first.getMonth(), 1);
  const canNext = nextMonth <= current;
  const mKey = keyOf(month);
  const go = (d) => setParams(keyOf(d) === keyOf(current) ? {} : { mes: keyOf(d) }, { replace: true });

  const data = useMemo(() => {
    if (!sessions) return null;
    const list = sessions.filter((s) => inMonth(s, month));
    const prevList = sessions.filter((s) => inMonth(s, prevMonth));
    const { groups } = setsByMuscle(list, custom);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const weeks = daysInMonth / 7;
    const perWeek = Object.fromEntries(GROUPS.map((g) => [g, groups[g].sets / weeks]));
    const topMuscles = GROUPS.filter((g) => groups[g].sets > 0).sort((a, b) => groups[b].sets - groups[a].sets).slice(0, 3);
    const exCount = new Map();
    for (const s of list) for (const e of s.exercises || []) exCount.set(e.name.trim(), (exCount.get(e.name.trim()) || 0) + 1);
    const topExercises = [...exCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const biggest = list.reduce((a, s) => (!a || toNumber(s.volume_kg) > toNumber(a.volume_kg) ? s : a), null);
    return {
      list, st: monthStats(list), prev: monthStats(prevList), perWeek, topMuscles, groups,
      topExercises, biggest, records: monthRecords(sessions, month), cardio: cardioTotals(list),
    };
  }, [sessions, custom, mKey]); // month e prevMonth mudam junto com mKey

  const prevName = monthName.format(prevMonth);
  const title = monthYear.format(month);
  const isCurrent = keyOf(month) === keyOf(current);

  return (
    <main className="screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/evolucao'))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>

      <div className="month-nav">
        <button type="button" className="icon-btn" aria-label="Mês anterior" disabled={!canBack} onClick={() => go(prevMonth)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="stack-0 center-text">
          <span className="muted small">Resumo do mês</span>
          <h1 className="title month-title">{title}</h1>
        </div>
        <button type="button" className="icon-btn" aria-label="Próximo mês" disabled={!canNext} onClick={() => go(nextMonth)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}

      {!pro ? (
        <ProLock feature="resumo" />
      ) : !data ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : data.st.count === 0 ? (
        <section className="card empty">
          <div className="card-title">Nenhum treino em {monthName.format(month)}</div>
          <p className="muted">{isCurrent ? 'Finalize um treino e o resumo do mês começa a aparecer aqui.' : 'Use as setas para ver outros meses.'}</p>
          {isCurrent && <Link to="/app" className="btn btn-primary">Ir para os treinos</Link>}
        </section>
      ) : (
        <>
          {isCurrent && <p className="muted small center-text">Mês em andamento: os números ainda vão mudar.</p>}
          <section className="msum-grid" aria-label={`Números de ${title}, comparados com ${prevName}`}>
            <div className="msum">
              <span className="muted small">Treinos</span>
              <span className="pr-value">{data.st.count}</span>
              <Delta now={data.st.count} before={data.prev.count} />
            </div>
            <div className="msum">
              <span className="muted small">Dias treinados</span>
              <span className="pr-value">{data.st.days}</span>
              <Delta now={data.st.days} before={data.prev.days} />
            </div>
            <div className="msum">
              <span className="muted small">Tempo treinando</span>
              <span className="pr-value">{data.st.seconds >= 3600 ? `${fmt(data.st.seconds / 3600)} h` : `${Math.round(data.st.seconds / 60)} min`}</span>
              <Delta now={data.st.seconds / 60} before={data.prev.seconds / 60} unit=" min" format={(v) => fmt(v, 0)} />
            </div>
            <div className="msum">
              <span className="muted small">Volume</span>
              <span className="pr-value">{data.st.volume >= 1000 ? `${fmt(data.st.volume / 1000)} t` : `${fmt(data.st.volume, 0)} kg`}</span>
              <Delta now={data.st.volume} before={data.prev.volume} unit=" kg" format={(v) => fmt(v, 0)} />
            </div>
            <div className="msum">
              <span className="muted small">Séries</span>
              <span className="pr-value">{data.st.sets}</span>
              <Delta now={data.st.sets} before={data.prev.sets} />
            </div>
            <div className="msum">
              <span className="muted small">Recordes</span>
              <span className="pr-value">{data.records.length}</span>
              <span className="muted small">de carga batidos</span>
            </div>
          </section>
          <p className="muted small center-text">Setas comparam com {prevName}.</p>

          {data.records.length > 0 && (
            <section className="card records" aria-label="Recordes do mês">
              <span className="strong">Recordes do mês</span>
              <ul className="list tight">
                {data.records.map((r) => (
                  <li key={r.key} className="row-between">
                    <Link to={`/app/exercicio/${encodeURIComponent(r.name)}`} className="plain-link">{r.name}</Link>
                    <span className="mono">{fmt(r.before)} → {fmt(r.kg)} kg</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card stack-12" aria-label="Músculos do mês">
            <div className="row-between">
              <span className="strong">Músculos do mês</span>
              <Link to="/app/musculos?periodo=30" className="small">Ver detalhes</Link>
            </div>
            <MuscleMap perWeek={data.perWeek} compact />
            {data.topMuscles.length > 0 && (
              <p className="muted small">
                Mais treinados: {data.topMuscles.map((g) => `${labelOf(g)} (${fmt(data.groups[g].sets, 0)} séries)`).join(', ')}.
              </p>
            )}
          </section>

          <section className="card stack-12" aria-label="Destaques">
            <span className="strong">Destaques</span>
            <ul className="list tight">
              {data.topExercises.map(([name, n], i) => (
                <li key={name} className="row-between">
                  <Link to={`/app/exercicio/${encodeURIComponent(name)}`} className="plain-link">{i === 0 ? 'Exercício mais feito: ' : ''}{name}</Link>
                  <span className="mono">{n}×</span>
                </li>
              ))}
              {data.biggest && (
                <li className="row-between">
                  <span>Maior treino: {data.biggest.workout_name} · {dayFmt.format(new Date(data.biggest.finished_at))}</span>
                  <span className="mono">{fmt(toNumber(data.biggest.volume_kg), 0)} kg</span>
                </li>
              )}
              {data.cardio.count > 0 && (
                <li className="row-between">
                  <span>Cardio</span>
                  <span className="mono">{formatDuration(Math.round(data.cardio.min * 60))}{data.cardio.km > 0 ? ` · ${fmt(data.cardio.km, 2)} km` : ''}</span>
                </li>
              )}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
