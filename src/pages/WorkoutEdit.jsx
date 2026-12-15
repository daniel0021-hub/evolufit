import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import {
  getWorkout, saveWorkout, deleteWorkout, newExercise, newSet, EXERCISE_SUGGESTIONS, formatDuration,
  uploadExercisePhoto, removeExercisePhoto, exerciseFrom,
  setLabel, SET_TYPES,
} from '../data.js';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { findInLibrary } from '../library.js';
import ExerciseDemo, { HowToButton } from '../components/ExerciseDemo.jsx';
import SetInputs from '../components/SetInputs.jsx';
import { usePlan, planState } from '../plan.jsx';
import { ExerciseMenu, MoreButton } from '../components/Menus.jsx';
import { kindOf, KINDS, blankSet, nextSetType, REST_OPTIONS } from '../sets.js';

export default function WorkoutEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workout, setWorkout] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(null);
  const [picking, setPicking] = useState(false);
  const [demo, setDemo] = useState(null);
  const [exMenu, setExMenu] = useState(null);
  const pro = planState(usePlan().plan).pro;
  const [noteOpen, setNoteOpen] = useState(null);
  const saveTimer = useRef(null);
  const pending = useRef(null);
  const current = useRef(null);

  useEffect(() => {
    getWorkout(id)
      .then((w) => {
        if (!w) return navigate('/app', { replace: true });
        current.current = w;
        setWorkout(w);
      })
      .catch((e) => setError(traduzErro(e)));
  }, [id, navigate]);

  // Salva na hora ao sair da tela, trocar de app, bloquear o celular ou voltar a ficar online.
  useEffect(() => {
    const flush = () => {
      if (!pending.current) return;
      clearTimeout(saveTimer.current);
      const w = pending.current;
      saveWorkout(w)
        .then(() => { if (pending.current === w) pending.current = null; setStatus('Salvo'); setError(''); })
        .catch(() => {});
    };
    const onVis = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    window.addEventListener('online', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('online', flush);
      flush();
    };
  }, []);


  function update(fn) {
    const next = fn(structuredClone(current.current));
    current.current = next;
    pending.current = next;
    setWorkout(next);
    setStatus('Salvando…');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await saveWorkout(next);
        if (pending.current === next) pending.current = null;
        setStatus('Salvo');
        setError('');
      } catch (e) {
        setStatus('');
        setError(traduzErro(e));
      }
    }, 600);
  }

  const ex = (i, fn) => update((w) => { fn(w.exercises[i]); return w; });

  async function pickPhoto(exId, file) {
    if (!file) return;
    setUploading(exId);
    setError('');
    try {
      const url = await uploadExercisePhoto(file);
      const i = current.current.exercises.findIndex((x) => x.id === exId);
      if (i < 0) return;
      const old = current.current.exercises[i].photo;
      ex(i, (x) => { x.photo = url; });
      removeExercisePhoto(old).catch(() => {});
    } catch (e) {
      setError(e.message === 'Escolha um arquivo de imagem.' ? e.message : 'Não foi possível enviar a foto. ' + traduzErro(e));
    } finally {
      setUploading(null);
    }
  }

  function clearPhoto(i) {
    const old = current.current.exercises[i].photo;
    ex(i, (x) => { delete x.photo; });
    removeExercisePhoto(old).catch(() => {});
  }

  function removeExercise(i) {
    update((w) => {
      if (w.exercises[i - 1]?.superset && !w.exercises[i].superset) w.exercises[i - 1].superset = false;
      w.exercises.splice(i, 1);
      const lastEx = w.exercises.at(-1);
      if (lastEx) lastEx.superset = false;
      return w;
    });
  }

  function moveExercise(i, dir) {
    update((w) => {
      const j = i + dir;
      if (j < 0 || j >= w.exercises.length) return w;
      [w.exercises[i], w.exercises[j]] = [w.exercises[j], w.exercises[i]];
      w.exercises[i].superset = false;
      w.exercises[j].superset = false;
      if (w.exercises[Math.min(i, j) - 1]) w.exercises[Math.min(i, j) - 1].superset = false;
      return w;
    });
  }

  function changeKind(i, kind) {
    ex(i, (x) => {
      if (kindOf(x) === kind) return;
      x.kind = kind;
      delete x.suggest;
      x.sets = x.sets.map((s) => ({ id: s.id, ...blankSet(kind), ...(s.type ? { type: s.type } : {}) }));
    });
  }

  async function remove() {
    if (!window.confirm(`Excluir o treino "${workout.name}"? Isso não pode ser desfeito.`)) return;
    clearTimeout(saveTimer.current);
    pending.current = null;
    try {
      await deleteWorkout(workout.id);
      navigate('/app', { replace: true });
    } catch (e) {
      setError(traduzErro(e));
    }
  }

  if (!workout) {
    return (
      <main className="screen center">
        {error ? <p className="msg error" role="alert">{error}</p> : <div className="spinner" aria-label="Carregando" />}
      </main>
    );
  }

  const canStart = workout.exercises.length > 0;

  return (
    <main className="screen with-bottom-bar">
      <div className="row-between">
        <Link to="/app" className="icon-btn" aria-label="Voltar para seus treinos">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <span className="muted small" role="status" aria-live="polite">{status}</span>
      </div>

      <div>
        <label htmlFor="wname" className="sr-only">Nome do treino</label>
        <input
          id="wname"
          className="title-input"
          value={workout.name}
          placeholder="Nome do treino"
          onChange={(e) => update((w) => { w.name = e.target.value; return w; })}
          onFocus={(e) => workout.name === 'Novo treino' && e.target.select()}
        />
      </div>

      {error && <p className="msg error" role="alert">{error}</p>}

      <datalist id="exercise-suggestions">
        {EXERCISE_SUGGESTIONS.map((n) => <option key={n} value={n} />)}
      </datalist>

      {workout.exercises.length === 0 && (
        <p className="muted">Toque em "Adicionar exercício" para escolher na biblioteca. Cada um já vem com 3 séries para você ajustar a carga e as repetições.</p>
      )}

      {workout.exercises.map((e, i) => {
        const kind = kindOf(e);
        const [c1, c2] = KINDS[kind].cols;
        return (
        <Fragment key={e.id}>
        <section className={`card exercise-card${workout.exercises[i - 1]?.superset ? ' ss-in' : ''}${e.superset ? ' ss-out' : ''}`} aria-label={e.name || `Exercício ${i + 1}`}>
          <div className="exercise-head">
            {!pro && !e.photo ? (
              <Link to="/app/pro?de=fotos" className="photo-slot locked" aria-label="Fotos nos exercícios: recurso do Pro">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                <span className="photo-lock" aria-hidden="true">PRO</span>
              </Link>
            ) : (
              <label className={`photo-slot${e.photo ? ' has-photo' : ''}`} aria-label={e.photo ? `Trocar foto de ${e.name || 'exercício'}` : `Adicionar foto de ${e.name || 'exercício'}`}>
                <input type="file" accept="image/*" className="sr-only" onChange={(ev) => { pickPhoto(e.id, ev.target.files?.[0]); ev.target.value = ''; }} />
                {uploading === e.id ? (
                  <span className="spinner small" aria-label="Enviando foto" />
                ) : e.photo ? (
                  <img src={e.photo} alt="" />
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                )}
              </label>
            )}
            <label htmlFor={`exn-${e.id}`} className="sr-only">Nome do exercício</label>
            <input
              id={`exn-${e.id}`}
              className="ex-name"
              list="exercise-suggestions"
              placeholder="Nome do exercício"
              value={e.name}
              autoFocus={!e.name}
              onChange={(ev) => ex(i, (x) => { x.name = ev.target.value; })}
            />
            <MoreButton label={`Opções de ${e.name || 'exercício'}`} onClick={() => setExMenu(i)} />
          </div>

          {(e.muscle || findInLibrary(e.name)?.muscle || e.photo || e.name?.trim()) && (
            <div className="row-left">
              {(e.muscle || findInLibrary(e.name)?.muscle) && <span className="tag">{e.muscle || findInLibrary(e.name).muscle}</span>}
              {e.photo && <button type="button" className="link-btn small-link" onClick={() => clearPhoto(i)}>Remover foto</button>}
              <span className="grow" />
              <HowToButton name={e.name} onOpen={setDemo} />
            </div>
          )}

          {(e.note || noteOpen === e.id) && (
            <div className="field">
              <label htmlFor={`note-${e.id}`} className="sr-only">Anotação de {e.name || 'exercício'}</label>
              <textarea
                id={`note-${e.id}`}
                className="note-input"
                rows={2}
                maxLength={300}
                autoFocus={noteOpen === e.id && !e.note}
                placeholder="Ex.: banco na posição 4, pegada fechada"
                value={e.note || ''}
                onChange={(ev) => ex(i, (x) => { x.note = ev.target.value; })}
                onBlur={() => { setNoteOpen(null); if (!e.note?.trim()) ex(i, (x) => { delete x.note; }); }}
              />
            </div>
          )}

          <div className="set-grid">
            <span className="th">SÉRIE</span>
            <span className="th">{c1 === 'KG' ? 'CARGA (KG)' : c1}</span>
            <span className="th">{c2}</span>
            <span />
            {e.sets.map((s, j) => (
              <div className="set-row" key={s.id}>
                <button
                  type="button"
                  className={`set-n set-type${s.type ? ` t-${s.type}` : ''}`}
                  aria-label={`Série ${j + 1}: ${s.type ? SET_TYPES[s.type].label : 'normal'}. Toque para mudar o tipo`}
                  onClick={() => ex(i, (x) => {
                    const nextType = nextSetType(x.sets[j].type, j);
                    if (nextType) x.sets[j].type = nextType; else delete x.sets[j].type;
                  })}
                >
                  {setLabel(e.sets, j)}
                </button>
                <SetInputs kind={kind} set={s} label={`Série ${j + 1}`} onChange={(patch) => ex(i, (x) => { Object.assign(x.sets[j], patch); })} />
                <button
                  type="button"
                  className="icon-btn tiny"
                  aria-label={`Remover série ${j + 1}`}
                  disabled={e.sets.length === 1}
                  onClick={() => ex(i, (x) => { x.sets.splice(j, 1); })}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            ))}
          </div>

          {i === 0 && <p className="muted small hint">Toque no número da série para marcar <strong className="text-strong">A</strong> (aquecimento), <strong className="text-strong">D</strong> (drop-set) ou <strong className="text-strong">F</strong> (até a falha).</p>}

          <div className="row-between">
            <button type="button" className="link-btn" onClick={() => ex(i, (x) => { x.sets.push(newSet(x.sets.at(-1), kind)); })}>
              + Adicionar série
            </button>
            <label className="rest-select">
              <span className="muted small">Descanso</span>
              <select value={e.rest} onChange={(ev) => ex(i, (x) => { x.rest = Number(ev.target.value); })}>
                {REST_OPTIONS.map((r) => <option key={r} value={r}>{r ? formatDuration(r) : 'Sem'}</option>)}
              </select>
            </label>
          </div>
        </section>
        {i < workout.exercises.length - 1 && (
          <button
            type="button"
            className={`ss-link${e.superset ? ' on' : ''}`}
            aria-pressed={!!e.superset}
            onClick={() => ex(i, (x) => { x.superset = !x.superset; })}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 15l6-6M10 6l1.5-1.5a4.2 4.2 0 0 1 6 6L16 12M8 12l-1.5 1.5a4.2 4.2 0 0 0 6 6L14 18" /></svg>
            {e.superset ? 'Supersérie: sem descanso entre os dois' : 'Fazer supersérie com o próximo'}
          </button>
        )}
        </Fragment>
        );
      })}

      <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        Adicionar exercício
      </button>

      <button type="button" className="link-btn danger center-self" onClick={remove}>Excluir treino</button>

      {demo && <ExerciseDemo name={demo} onClose={() => setDemo(null)} />}
      {exMenu !== null && workout.exercises[exMenu] && (
        <ExerciseMenu
          exercise={workout.exercises[exMenu]}
          kind={kindOf(workout.exercises[exMenu])}
          index={exMenu}
          count={workout.exercises.length}
          onClose={() => setExMenu(null)}
          onNote={() => setNoteOpen(workout.exercises[exMenu].id)}
          onMove={(dir) => moveExercise(exMenu, dir)}
          onKind={(k) => changeKind(exMenu, k)}
          onRemove={() => removeExercise(exMenu)}
        />
      )}

      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(item) => {
            update((w) => { w.exercises.push(item.name ? exerciseFrom(item, 3) : newExercise()); return w; });
            setPicking(false);
          }}
        />
      )}

      <div className="bottom-bar">
        <Link
          to={`/app/treino/${workout.id}/iniciar`}
          className={`btn btn-primary${canStart ? '' : ' disabled'}`}
          aria-disabled={!canStart}
          onClick={(e) => !canStart && e.preventDefault()}
        >
          Iniciar treino
        </Link>
      </div>
    </main>
  );
}
