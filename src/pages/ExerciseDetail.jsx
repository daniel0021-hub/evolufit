import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { listAllSessions, exerciseKey, toNumber } from '../data.js';
import { estimate1RM } from '../calc.js';
import { findInLibrary } from '../library.js';
import { KINDS, fmtSet, fmtTime, parseTime, setLabel, isWorkSet } from '../sets.js';
import LineChart from '../components/LineChart.jsx';
import { GuideBody } from '../components/ExerciseDemo.jsx';
import { guideFor } from '../exerciseGuide.js';
import { usePlan, planState } from '../plan.jsx';
import { ProLock } from '../components/ProGate.jsx';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmt = (v, d = 1) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const rpeTxt = (v) => String(v).replace('.', ',');

// Números de um treino para o exercício, conforme o tipo.
function statsOf(sets, kind) {
  const work = sets.filter(isWorkSet);
  if (!work.length) return null;
  if (kind === 'time') {
    const secs = work.map((s) => parseTime(s.secs));
    return { best: Math.max(...secs), total: secs.reduce((a, b) => a + b, 0) };
  }
  if (kind === 'cardio') {
    const min = work.reduce((a, s) => a + toNumber(s.min), 0);
    const km = work.reduce((a, s) => a + toNumber(s.km), 0);
    return { min, km, pace: km > 0 && min > 0 ? min / km : null };
  }
  const xs = work.map((s) => ({ kg: toNumber(s.kg), reps: toNumber(s.reps) }));
  const top = xs.reduce((a, s) => (s.kg > a.kg || (s.kg === a.kg && s.reps > a.reps) ? s : a), xs[0]);
  const rms = xs.map((s) => (s.reps <= 12 ? estimate1RM(s.kg, s.reps) : null)).filter(Boolean);
  return {
    max: top.kg,
    top,
    rm: rms.length ? Math.max(...rms) : 0,
    volume: xs.reduce((a, s) => a + s.kg * s.reps, 0),
    reps: Math.max(...xs.map((s) => s.reps)),
  };
}

const METRICS = {
  reps: [
    { id: 'max', label: 'Carga máx.', unit: 'kg', help: 'Maior carga usada em uma série de trabalho.' },
    { id: 'rm', label: '1RM', unit: 'kg', help: 'Carga estimada para 1 repetição máxima (séries de até 12 repetições).' },
    { id: 'volume', label: 'Volume', unit: 'kg', help: 'Carga × repetições de todas as séries de trabalho.' },
  ],
  time: [
    { id: 'best', label: 'Melhor série', unit: 's', help: 'Maior tempo em uma série.' },
    { id: 'total', label: 'Tempo total', unit: 's', help: 'Soma do tempo de todas as séries do treino.' },
  ],
  cardio: [
    { id: 'km', label: 'Distância', unit: 'km', help: 'Distância somada no treino.' },
    { id: 'min', label: 'Tempo', unit: 'min', help: 'Minutos somados no treino.' },
    { id: 'pace', label: 'Ritmo', unit: 'min/km', help: 'Minutos por km (quanto menor, mais rápido).' },
  ],
};

function Records({ kind, rows }) {
  const best = (key, pick = Math.max) => {
    const vals = rows.map((r) => r.st[key]).filter((v) => v !== null && v !== undefined && v > 0);
    if (!vals.length) return null;
    const v = pick(...vals);
    return { v, row: rows.find((r) => r.st[key] === v) };
  };
  let items;
  if (kind === 'time') {
    items = [
      { label: 'Maior tempo', r: best('best'), show: (v) => fmtTime(v) },
      { label: 'Mais tempo em um treino', r: best('total'), show: (v) => fmtTime(v) },
    ];
  } else if (kind === 'cardio') {
    items = [
      { label: 'Maior distância', r: best('km'), show: (v) => `${fmt(v, 2)} km` },
      { label: 'Mais tempo', r: best('min'), show: (v) => `${fmt(v)} min` },
      { label: 'Melhor ritmo', r: best('pace', Math.min), show: (v) => `${fmtTime(v * 60)} /km` },
    ];
  } else {
    const heavy = best('max');
    items = [
      { label: 'Maior carga', r: heavy, show: (v) => `${fmt(v)} kg`, sub: heavy ? `× ${heavy.row.st.top.reps} rep.` : '' },
      { label: '1RM estimado', r: best('rm'), show: (v) => `${fmt(v)} kg` },
      { label: 'Maior volume', r: best('volume'), show: (v) => `${fmt(v, 0)} kg` },
      { label: 'Mais repetições', r: best('reps'), show: (v) => `${v} rep.` },
    ];
  }
  return (
    <section className="stack-12" aria-label="Recordes">
      <h2 className="h2">Recordes</h2>
      <div className="pr-grid">
        {items.map((it) => (
          <div key={it.label} className="pr-card">
            <span className="muted small">{it.label}</span>
            <span className="pr-value">{it.r ? it.show(it.r.v) : '–'}</span>
            <span className="muted small">{it.r ? [it.sub, dateFmt.format(it.r.row.t)].filter(Boolean).join(' · ') : 'Sem registro'}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// Melhor carga já feita para cada número de repetições (1 a 12).
function RepMaxTable({ rows }) {
  const table = [];
  for (let n = 1; n <= 12; n++) {
    let top = null;
    for (const r of rows) {
      for (const s of r.sets.filter(isWorkSet)) {
        const kg = toNumber(s.kg);
        if (toNumber(s.reps) >= n && kg > 0 && (!top || kg > top.kg)) top = { kg, t: r.t };
      }
    }
    if (top) table.push({ n, ...top });
  }
  // Mostra só quando a carga muda, para a tabela não repetir a mesma linha.
  const shown = table.filter((x, i) => i === table.length - 1 || x.kg !== table[i + 1].kg);
  if (!shown.length) return null;
  return (
    <section className="stack-12" aria-label="Melhor carga por repetições">
      <h2 className="h2">Melhor carga por repetições</h2>
      <div className="card">
        <table className="repmax-table">
          <thead><tr><th scope="col">Repetições</th><th scope="col">Carga</th><th scope="col">Quando</th></tr></thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.n}><td>{x.n}</td><td className="strong">{fmt(x.kg)} kg</td><td className="muted">{dateFmt.format(x.t)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">Maior carga com que você fez pelo menos esse número de repetições.</p>
      </div>
    </section>
  );
}

export default function ExerciseDetail() {
  const { nome } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') || 'resumo';
  const name = (() => { try { return decodeURIComponent(nome || ''); } catch { return nome || ''; } })().trim();
  const key = exerciseKey(name);
  const lib = findInLibrary(name);
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');
  const [metricId, setMetricId] = useState(null);
  const pro = planState(usePlan().plan).pro;

  useEffect(() => {
    listAllSessions().then(setSessions).catch((e) => { setSessions([]); setError(traduzErro(e)); });
  }, []);

  // Cada treino em que o exercício apareceu (do mais antigo ao mais novo).
  const rows = useMemo(() => (sessions || []).flatMap((s) => {
    const list = (s.exercises || []).filter((e) => exerciseKey(e.name) === key);
    if (!list.length) return [];
    const kind = list[0].kind || 'reps';
    const sets = list.flatMap((e) => e.sets || []);
    const note = list.map((e) => e.note).filter(Boolean).join(' · ');
    return [{ s, t: new Date(s.finished_at), kind, sets, note, st: statsOf(sets, kind) }];
  }), [sessions, key]);

  const kind = rows.at(-1)?.kind || lib?.kind || 'reps';
  const kindRows = rows.filter((r) => r.kind === kind && r.st);
  const metrics = METRICS[kind];
  const m = metrics.find((x) => x.id === metricId) ?? metrics[0];
  const points = kindRows
    .filter((r) => r.st[m.id] > 0)
    .map((r) => ({ t: r.t, v: Math.round(r.st[m.id] * 100) / 100, label: r.s.workout_name || '' }));
  const lastP = points.at(-1);
  const firstP = points[0];
  const change = firstP && lastP && points.length > 1 && firstP.v > 0 ? ((lastP.v - firstP.v) / firstP.v) * 100 : null;
  const better = m.id === 'pace' ? change !== null && change <= 0 : change !== null && change >= 0;
  const showVal = (v) => (m.unit === 's' ? fmtTime(v) : m.id === 'pace' ? fmtTime(v * 60) : fmt(v, m.unit === 'km' ? 2 : 1));

  const TABS = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'historico', label: 'Histórico' },
    { id: 'como', label: 'Como fazer' },
  ];

  return (
    <main className="screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/evolucao'))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
      </div>
      <div className="stack-8">
        <h1 className="title">{name || 'Exercício'}</h1>
        <div className="row-left">
          {lib?.muscle && <span className="tag">{lib.muscle}</span>}
          {lib?.equipment && <span className="tag">{lib.equipment}</span>}
          {kind !== 'reps' && <span className="tag">{KINDS[kind].label}</span>}
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="Seções">
        {TABS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'on' : ''}
            onClick={() => setParams(x.id === 'resumo' ? {} : { aba: x.id }, { replace: true })}>
            {x.label}
          </button>
        ))}
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}

      {tab === 'como' ? (
        guideFor(name) ? <GuideBody name={name} /> : (
          <section className="card">
            <p className="muted">Ainda não temos a demonstração deste exercício. Você pode colocar uma foto sua dele no editor do treino.</p>
            <a className="btn btn-outline" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`como fazer ${name}`)}`} target="_blank" rel="noreferrer">Buscar vídeo no YouTube</a>
          </section>
        )
      ) : sessions === null ? (
        <div className="center-pad"><div className="spinner" aria-label="Carregando" /></div>
      ) : rows.length === 0 ? (
        <section className="card empty">
          <div className="card-title">Você ainda não fez este exercício</div>
          <p className="muted">Quando você finalizar um treino com {name}, os recordes, gráficos e o histórico aparecem aqui.</p>
          <Link to="/app" className="btn btn-primary">Ir para os treinos</Link>
        </section>
      ) : tab === 'historico' ? (
        <section className="stack-12" aria-label="Histórico">
          <p className="muted small">{rows.length} {rows.length === 1 ? 'treino' : 'treinos'} com este exercício</p>
          <ul className="list">
            {[...rows].reverse().map((r) => (
              <li key={(r.s.id ?? r.s.finished_at) + r.kind} className="card ex-hist">
                <Link to={`/app/historico/${r.s.id}`} className="row-between plain-link" aria-label={`Abrir o treino de ${dateFmt.format(r.t)}`}>
                  <span className="strong">{dateFmt.format(r.t)}</span>
                  <span className="muted small">{r.s.workout_name} ›</span>
                </Link>
                <ol className="hist-sets">
                  {r.sets.map((x, i) => (
                    <li key={i}>
                      <span className={`set-type static small${x.type ? ` t-${x.type}` : ''}`} aria-label={x.type ? undefined : `Série ${setLabel(r.sets, i)}`}>{setLabel(r.sets, i)}</span>
                      <span className="mono">{fmtSet(x, r.kind) || '–'}</span>
                      {x.rpe ? <span className="muted small">RPE {rpeTxt(x.rpe)}</span> : null}
                      {r.kind === 'reps' && x.type !== 'warmup' && toNumber(x.reps) <= 12 && estimate1RM(toNumber(x.kg), toNumber(x.reps)) ? (
                        <span className="muted small grow-right">1RM {fmt(estimate1RM(toNumber(x.kg), toNumber(x.reps)))}</span>
                      ) : null}
                    </li>
                  ))}
                </ol>
                {r.note && <p className="small hist-note">{r.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      ) : !pro ? (
        <ProLock feature="graficos" />
      ) : (
        <>
          <Records kind={kind} rows={kindRows} />

          <section className="stack-12" aria-label="Gráfico">
            <h2 className="h2">Evolução</h2>
            <div className={`segmented${metrics.length === 2 ? ' two' : ''}`} role="radiogroup" aria-label="Métrica">
              {metrics.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === m.id} className={x.id === m.id ? 'on' : ''} onClick={() => setMetricId(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            {points.length > 0 && (
              <div className="card chart-card">
                <div className="row-between chart-head">
                  <div className="stack-4">
                    <span className="muted small">Último treino</span>
                    <span className="hero-num">{showVal(lastP.v)} <small>{m.unit === 's' ? '' : m.unit}</small></span>
                  </div>
                  {change !== null && (
                    <span className={`delta${better ? ' up' : ' down'}`}>
                      {change >= 0 ? '▲' : '▼'} {fmt(Math.abs(change))}%
                      <small> desde o início</small>
                    </span>
                  )}
                </div>
                {points.length > 1 ? (
                  <LineChart points={points} unit={m.unit} ariaLabel={`${m.label} de ${name} ao longo do tempo`} />
                ) : (
                  <p className="muted small">Faça este exercício em mais um treino para ver a linha de evolução.</p>
                )}
                <p className="muted small">{m.help}</p>
              </div>
            )}
          </section>

          {kind === 'reps' && <RepMaxTable rows={kindRows} />}
        </>
      )}
    </main>
  );
}
