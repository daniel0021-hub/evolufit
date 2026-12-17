// Um treino já feito: ver os detalhes, corrigir séries, data e duração, ou apagar.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getSession, updateSession, deleteSession, sessionTotals, formatDuration } from '../data.js';
import { fmtSet, setLabel, SET_TYPES, kindOf, blankSet, nextSetType } from '../sets.js';
import SetInputs from '../components/SetInputs.jsx';
import { traduzErro } from '../supabase.js';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

// Data local AAAA-MM-DD de um ISO.
const localDate = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const Back = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);
const X = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export default function SessionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [s, setS] = useState(undefined);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getSession(id).then(setS).catch((e) => { setS(null); setError(traduzErro(e)); });
  }, [id]);

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/app/historico'));

  function startEdit() {
    setNotice('');
    setError('');
    setDraft({
      workout_name: s.workout_name,
      date: localDate(s.finished_at),
      minutes: String(Math.round((s.duration_seconds || 0) / 60)),
      exercises: structuredClone(s.exercises || []).map((e) => ({ ...e, kind: kindOf(e) })),
    });
  }

  const setEx = (i, fn) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, k) => (k === i ? fn(structuredClone(e)) : e)) }));

  async function save() {
    const exercises = draft.exercises
      .map((e) => {
        const { kind, ...rest } = e;
        return { ...rest, ...(kind !== 'reps' ? { kind } : {}), sets: e.sets.filter((x) => fmtSet(x, kind)) };
      })
      .filter((e) => e.sets.length);
    if (!exercises.length) {
      setError('O treino precisa ter pelo menos uma série preenchida. Para tirar o treino do histórico, use Apagar treino.');
      return;
    }
    // Mantém o horário original e muda só o dia, se ele foi trocado.
    const old = new Date(s.finished_at);
    const [y, m, d] = draft.date.split('-').map(Number);
    const finished = new Date(old);
    if (y && m && d) finished.setFullYear(y, m - 1, d);
    if (finished.getTime() > Date.now()) {
      setError('A data não pode ser no futuro.');
      return;
    }
    const duration = Math.max(0, Math.round(Number(draft.minutes.replace(',', '.')) || 0) * 60);
    setBusy(true);
    setError('');
    try {
      const updated = await updateSession({
        ...s,
        workout_name: draft.workout_name.trim() || s.workout_name,
        finished_at: finished.toISOString(),
        started_at: new Date(finished.getTime() - duration * 1000).toISOString(),
        duration_seconds: duration,
        exercises,
      });
      setS({ ...s, ...updated });
      setDraft(null);
      setNotice(updated._pending
        ? 'Correção salva no aparelho. Ela sobe para a nuvem quando a internet voltar.'
        : 'Treino corrigido. Gráficos, recordes e resumos já usam os valores novos.');
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Apagar o treino "${s.workout_name}" de ${new Date(s.finished_at).toLocaleDateString('pt-BR')}? Ele sai do histórico, dos gráficos e dos recordes.`)) return;
    setBusy(true);
    try {
      await deleteSession(s.id);
      navigate('/app/historico?apagado=1', { replace: true });
    } catch (e) {
      setError(traduzErro(e));
      setBusy(false);
    }
  }

  if (s === undefined) return <main className="screen center"><div className="spinner" aria-label="Carregando" /></main>;
  if (s === null) {
    return (
      <main className="screen">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={goBack}><Back /></button>
        <section className="card empty">
          <div className="card-title">Treino não encontrado</div>
          <p className="muted">{error || 'Ele pode ter sido apagado.'}</p>
          <Link to="/app/historico" className="btn btn-primary">Ver histórico</Link>
        </section>
      </main>
    );
  }

  const view = draft ? null : s;
  const totals = draft ? sessionTotals(draft.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => fmtSet(x, e.kind)) }))) : null;

  return (
    <main className="screen session-screen">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={draft ? () => setDraft(null) : goBack}><Back /></button>
        {!draft && <button type="button" className="btn-small" onClick={startEdit}>Editar</button>}
      </div>

      {view && (
        <>
          <div className="stack-4">
            <h1 className="title">{s.workout_name}</h1>
            <p className="muted cap">{dateFmt.format(new Date(s.finished_at))} · {timeFmt.format(new Date(s.finished_at))}</p>
          </div>
          {notice && <p className="msg info small" role="status">{notice}</p>}
          <div className="stats">
            <div className="stat"><span className="stat-value">{formatDuration(s.duration_seconds)}</span><span className="muted small">duração</span></div>
            <div className="stat"><span className="stat-value">{s.sets_done}</span><span className="muted small">séries</span></div>
            <div className="stat"><span className="stat-value">{Math.round(s.volume_kg || 0).toLocaleString('pt-BR')}</span><span className="muted small">kg levantados</span></div>
          </div>
          <ul className="list">
            {(s.exercises || []).map((e, i) => {
              const kind = kindOf(e);
              return (
                <li key={i} className="card ex-hist">
                  <Link to={`/app/exercicio/${encodeURIComponent(e.name)}`} className="strong plain-link">{e.name}</Link>
                  <ol className="hist-sets">
                    {e.sets.map((x, j) => (
                      <li key={j}>
                        <span className={`set-type static small${x.type ? ` t-${x.type}` : ''}`}>{setLabel(e.sets, j)}</span>
                        <span className="mono">{fmtSet(x, kind) || '–'}</span>
                        {x.rpe ? <span className="muted small">RPE {String(x.rpe).replace('.', ',')}</span> : null}
                      </li>
                    ))}
                  </ol>
                  {e.note && <p className="small hist-note">{e.note}</p>}
                </li>
              );
            })}
          </ul>
          {error && <p className="msg error" role="alert">{error}</p>}
          <button type="button" className="btn-small btn-small-ghost danger-text" disabled={busy} onClick={remove}>Apagar treino</button>
        </>
      )}

      {draft && (
        <>
          <h1 className="title">Corrigir treino</h1>
          <div className="card form">
            <div className="field">
              <label htmlFor="sd-name">Nome do treino</label>
              <input id="sd-name" value={draft.workout_name} onChange={(e) => setDraft({ ...draft, workout_name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="sd-date">Dia</label>
                <input id="sd-date" type="date" max={localDate(new Date().toISOString())} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="sd-min">Duração (min)</label>
                <input id="sd-min" inputMode="numeric" value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
              </div>
            </div>
          </div>

          {draft.exercises.map((e, i) => (
            <section key={i} className="card stack-8" aria-label={e.name}>
              <div className="row-between">
                <span className="strong">{e.name}</span>
                <button type="button" className="icon-btn small" aria-label={`Tirar ${e.name} deste treino`} onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter((_, k) => k !== i) })}><X /></button>
              </div>
              <div className="set-grid sd-grid">
                <span className="th center-text">SÉRIE</span>
                <span className="th">{e.kind === 'time' ? 'MIN' : e.kind === 'cardio' ? 'MIN' : 'KG'}</span>
                <span className="th">{e.kind === 'time' ? 'SEG' : e.kind === 'cardio' ? 'KM' : 'REPS'}</span>
                <span />
                {e.sets.map((x, j) => (
                  <div key={j} className="set-row">
                    <button type="button" className={`set-type set-n-btn${x.type ? ` t-${x.type}` : ''}`} aria-label={`Série ${setLabel(e.sets, j)}: ${x.type ? SET_TYPES[x.type].label : 'normal'}. Toque para mudar o tipo`}
                      onClick={() => setEx(i, (ex) => { const t = nextSetType(ex.sets[j].type, j); if (t) ex.sets[j].type = t; else delete ex.sets[j].type; return ex; })}>
                      {setLabel(e.sets, j)}
                    </button>
                    <SetInputs kind={e.kind} set={x} label={`Série ${setLabel(e.sets, j)}`} onChange={(patch) => setEx(i, (ex) => { Object.assign(ex.sets[j], patch); return ex; })} />
                    <button type="button" className="icon-btn small" aria-label={`Apagar série ${setLabel(e.sets, j)}`} onClick={() => setEx(i, (ex) => { ex.sets.splice(j, 1); return ex; })}><X /></button>
                  </div>
                ))}
              </div>
              <button type="button" className="add-set-btn" onClick={() => setEx(i, (ex) => { const last = ex.sets.at(-1); ex.sets.push({ ...blankSet(ex.kind, last) }); return ex; })}>+ Adicionar série</button>
            </section>
          ))}

          <p className="muted small">Agora: {totals.sets_done} {totals.sets_done === 1 ? 'série' : 'séries'} · {Math.round(totals.volume_kg).toLocaleString('pt-BR')} kg levantados. Séries vazias são ignoradas.</p>
          {error && <p className="msg error" role="alert">{error}</p>}
          <div className="stack-8 sd-actions">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar correção'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setDraft(null); setError(''); }}>Cancelar</button>
          </div>
        </>
      )}
    </main>
  );
}
