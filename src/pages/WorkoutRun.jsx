import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { traduzErro } from '../supabase.js';
import { getWorkout, saveWorkout, saveSession, formatDuration, toNumber, listAllSessions, exerciseKey, setLabel, uid } from '../data.js';
import { kindOf, KINDS, valuesOf, blankSet, prevSetFor, fmtSet, cleanSet, isWorkSet } from '../sets.js';
import SetInputs from '../components/SetInputs.jsx';
import { SetMenu, ExerciseMenu, MoreButton } from '../components/Menus.jsx';
import ExercisePicker from '../components/ExercisePicker.jsx';
import { computeStats, newlyUnlocked, progressionFor } from '../achievements.js';
import { findInLibrary } from '../library.js';
import Medal, { Flame } from '../components/Medal.jsx';
import ExerciseDemo, { HowToButton } from '../components/ExerciseDemo.jsx';
import Sheet from '../components/Sheet.jsx';
import PlateCalc from '../components/PlateCalc.jsx';
import { guideFor } from '../exerciseGuide.js';
import { restPushState, enableRestPush, scheduleRest, cancelRest } from '../push.js';

// Exercícios em que se montam anilhas (barra ou aparelho carregado com anilhas).
const usesPlates = (name) => findInLibrary(name)?.equipment === 'Barra' || /leg press|hack|smith|cavalinho/i.test(name || '');

const fmtKg = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const equipmentOf = (name) => findInLibrary(name)?.equipment;

// Por exercício: séries da última vez, melhor série da última vez e maior carga de todos os tempos.
// As sessões vêm da mais antiga para a mais nova.
function buildHistory(sessions) {
  const h = {};
  for (const s of sessions) {
    for (const e of s.exercises || []) {
      const k = exerciseKey(e.name);
      if (!k || !e.sets?.length) continue;
      const work = e.sets.filter(isWorkSet).map((x) => ({ kg: toNumber(x.kg), reps: toNumber(x.reps) }));
      const top = work.length ? work.reduce((a, x) => (x.kg > a.kg || (x.kg === a.kg && x.reps > a.reps) ? x : a), work[0]) : null;
      const prev = h[k] || { max: 0 };
      h[k] = { sets: e.sets, last: top, max: Math.max(prev.max, top?.kg || 0) };
    }
  }
  return h;
}

const runKey = (id) => `evolufit-run-${id}`;

function loadRun(id) {
  try {
    return JSON.parse(localStorage.getItem(runKey(id)));
  } catch {
    return null;
  }
}

function startRun(workout) {
  return {
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: Date.now(),
    pausedAt: null,
    pausedTotal: 0,
    restEndsAt: null,
    restTotal: 0,
    exercises: workout.exercises.map((e) => {
      const kind = kindOf(e);
      return {
        id: e.id,
        name: e.name || 'Exercício',
        kind,
        note: e.note || '',
        photo: e.photo ?? null,
        rest: e.rest ?? 90,
        suggest: kind === 'reps' ? e.suggest ?? null : null,
        superset: !!e.superset,
        suggestState: null,
        sets: e.sets.map((s) => ({ id: s.id, ...valuesOf(s, kind), done: false, ...(s.type ? { type: s.type } : {}) })),
      };
    }),
  };
}

// Bipe curto sem arquivo de áudio.
function beep(ctx) {
  if (!ctx) return;
  [0, 0.25, 0.5].forEach((t) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.25, ctx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + t);
    o.stop(ctx.currentTime + t + 0.2);
  });
}

export default function WorkoutRun() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workout, setWorkout] = useState(null);
  const [run, setRun] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [summary, setSummary] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [bigPhoto, setBigPhoto] = useState(null);
  const [demo, setDemo] = useState(null);
  const [plates, setPlates] = useState(null);
  const [history, setHistory] = useState({});
  const [setMenu, setSetMenu] = useState(null); // { ei, si }
  const [exMenu, setExMenu] = useState(null); // índice do exercício
  const [picker, setPicker] = useState(null); // { mode: 'add' } ou { mode: 'swap', ei }
  const [noteEdit, setNoteEdit] = useState(null); // id do exercício
  const [allSessions, setAllSessions] = useState([]);
  const audio = useRef(null);

  // Carrega o treino e retoma um treino em andamento, se houver.
  useEffect(() => {
    getWorkout(id)
      .then((w) => {
        if (!w) return navigate('/app', { replace: true });
        setWorkout(w);
        setRun(loadRun(id) ?? startRun(w));
      })
      .catch((e) => setError(traduzErro(e)));
    listAllSessions().then((all) => { setAllSessions(all); setHistory(buildHistory(all)); }).catch(() => {});
  }, [id, navigate]);

  // Guarda o progresso no aparelho: sobrevive a recarregar a página ou bloquear a tela.
  useEffect(() => {
    if (run && !summary) localStorage.setItem(runKey(id), JSON.stringify(run));
  }, [run, id, summary]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Mantém a tela acesa durante o treino, quando o navegador permite.
  useEffect(() => {
    let lock = null;
    const ask = () => navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    ask();
    const onVis = () => document.visibilityState === 'visible' && ask();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  const clockNow = run?.pausedAt ?? now;
  const restLeft = run?.restEndsAt ? Math.ceil((run.restEndsAt - clockNow) / 1000) : null;

  // Aviso pelo servidor: chega mesmo com a tela bloqueada ou o app em segundo plano.
  const [restPush, setRestPush] = useState(null);
  const restScheduled = useRef(false);
  useEffect(() => {
    restPushState().then(setRestPush).catch(() => setRestPush('unsupported'));
  }, []);
  const restTarget = run && run.restEndsAt && !run.pausedAt ? run.restEndsAt : null;
  useEffect(() => {
    if (restPush !== 'on') return;
    const t = setTimeout(() => {
      if (restTarget && restTarget > Date.now() + 2000) {
        restScheduled.current = true;
        scheduleRest(restTarget);
      } else if (restScheduled.current) {
        restScheduled.current = false;
        cancelRest();
      }
    }, 400);
    return () => clearTimeout(t);
  }, [restTarget, restPush]);

  async function turnOnRestPush() {
    try {
      await enableRestPush();
      setRestPush('on');
      setToast('Pronto: o aviso do descanso chega mesmo com a tela bloqueada.');
    } catch (e) {
      setToast(e.code === 'DENIED' ? 'Notificações bloqueadas. Libere nas configurações do celular.' : e.message);
      if (e.code === 'DENIED') setRestPush('denied');
    }
    setTimeout(() => setToast(''), 4000);
  }

  // Fim do descanso: bipe, vibração e aviso.
  useEffect(() => {
    if (restLeft !== null && restLeft <= 0) {
      beep(audio.current);
      navigator.vibrate?.([400, 150, 400, 150, 400]);
      if (document.visibilityState === 'hidden' && window.Notification?.permission === 'granted') {
        navigator.serviceWorker?.getRegistration().then((reg) => reg?.showNotification('Descanso acabou', {
          body: 'Bora para a próxima série!', tag: 'evolufit-descanso', icon: '/icon-192.png', renotify: true, data: { url: window.location.pathname },
        })).catch(() => {});
      }
      setToast('Descanso acabou. Bora para a próxima série!');
      setRun((r) => ({ ...r, restEndsAt: null }));
      const t = setTimeout(() => setToast(''), 4000);
      return () => clearTimeout(t);
    }
  }, [restLeft]);

  if (error) return <main className="screen center"><p className="msg error" role="alert">{error}</p></main>;
  if (!run) return <main className="screen center"><div className="spinner" aria-label="Carregando" /></main>;

  const paused = run.pausedAt !== null;
  const elapsed = ((paused ? run.pausedAt : now) - run.startedAt - run.pausedTotal) / 1000;
  const allSets = run.exercises.flatMap((e) => e.sets);
  const doneCount = allSets.filter((s) => s.done).length;

  const change = (fn) => setRun((r) => fn(structuredClone(r)));

  function togglePause() {
    change((r) => {
      if (r.pausedAt) {
        r.pausedTotal += Date.now() - r.pausedAt;
        if (r.restEndsAt) r.restEndsAt += Date.now() - r.pausedAt;
        r.pausedAt = null;
      } else {
        r.pausedAt = Date.now();
      }
      return r;
    });
  }

  function toggleSet(ei, si) {
    if (!audio.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audio.current = new Ctx();
    }
    audio.current?.resume?.();
    change((r) => {
      const exr = r.exercises[ei];
      const s = exr.sets[si];
      s.done = !s.done;
      if (!s.done) r.hint = null;
      // Marcou sem preencher: usa o que foi feito da última vez nesta série.
      if (s.done) {
        const vals = valuesOf(s, exr.kind);
        if (Object.values(vals).every((v) => v === '' || v === null || v === undefined)) {
          const prev = prevSetFor(history[exerciseKey(exr.name)]?.sets, exr.sets, si);
          if (prev) Object.assign(s, valuesOf(prev, exr.kind));
        }
      }
      if (s.done && !r.pausedAt) {
        const nextSet = exr.sets.slice(si + 1).find((x) => !x.done);
        const nextEx = r.exercises[ei + 1];
        if (nextSet?.type === 'drop') {
          // Drop-set: tira peso e continua, sem descanso.
          r.restEndsAt = null;
          r.hint = 'Drop-set: diminua a carga e faça a próxima série sem descanso.';
        } else if (exr.superset && nextEx) {
          // Supersérie: vai direto para o próximo exercício.
          r.restEndsAt = null;
          r.hint = `Supersérie: vá direto para ${nextEx.name}.`;
        } else if (exr.rest > 0) {
          r.restEndsAt = Date.now() + exr.rest * 1000;
          r.restTotal = exr.rest;
          r.hint = null;
        } else {
          r.restEndsAt = null;
          r.hint = null;
        }
      }
      return r;
    });
  }

  const adjustRest = (delta) =>
    change((r) => {
      r.restEndsAt = Math.max(Date.now() + 1000, r.restEndsAt + delta * 1000);
      r.restTotal = Math.max(r.restTotal + delta, 1);
      return r;
    });

  // Aceita ou recusa a sugestão de sobrecarga progressiva.
  function answerSuggest(ei, accept) {
    change((r) => {
      const e = r.exercises[ei];
      if (accept && e.suggest) {
        for (const set of e.sets) {
          if (set.type === 'warmup') continue;
          if (e.suggest.type === 'kg') {
            const kg = toNumber(set.kg);
            if (kg > 0) set.kg = fmtKg(kg + e.suggest.step);
          } else {
            set.reps = String(toNumber(set.reps) + e.suggest.step);
          }
        }
      }
      e.suggestState = accept ? 'applied' : 'skipped';
      return r;
    });
  }

  // ---- Ações do menu do exercício e da série ----
  const setField = (ei, si, patch) => change((r) => { Object.assign(r.exercises[ei].sets[si], patch); return r; });

  function addSet(ei) {
    change((r) => {
      const e = r.exercises[ei];
      const last = e.sets.at(-1);
      e.sets.push({ id: uid(), ...blankSet(e.kind, last), done: false });
      return r;
    });
  }

  function moveExercise(ei, dir) {
    change((r) => {
      const j = ei + dir;
      if (j < 0 || j >= r.exercises.length) return r;
      [r.exercises[ei], r.exercises[j]] = [r.exercises[j], r.exercises[ei]];
      // Supersérie só vale entre vizinhos: ao reordenar, desfaz para não ligar exercícios errados.
      r.exercises[ei].superset = false;
      r.exercises[j].superset = false;
      if (r.exercises[Math.min(ei, j) - 1]) r.exercises[Math.min(ei, j) - 1].superset = false;
      return r;
    });
  }

  function changeKind(ei, kind) {
    change((r) => {
      const e = r.exercises[ei];
      if (e.kind === kind) return r;
      e.kind = kind;
      e.suggest = null;
      e.sets = e.sets.map((x) => ({ id: x.id, ...blankSet(kind), done: false, ...(x.type ? { type: x.type } : {}) }));
      return r;
    });
  }

  function removeExercise(ei) {
    const e = run.exercises[ei];
    if (run.exercises.length === 1) {
      setToast('O treino precisa ter pelo menos um exercício.');
      setTimeout(() => setToast(''), 3000);
      return;
    }
    if (e.sets.some((x) => x.done) && !window.confirm(`Tirar ${e.name} do treino de hoje? As séries feitas nele não serão salvas.`)) return;
    change((r) => {
      if (r.exercises[ei - 1]?.superset && !r.exercises[ei].superset) r.exercises[ei - 1].superset = false;
      r.exercises.splice(ei, 1);
      return r;
    });
  }

  function pickExercise(item) {
    const kind = item.kind || findInLibrary(item.name)?.kind || 'reps';
    if (picker.mode === 'swap') {
      change((r) => {
        const e = r.exercises[picker.ei];
        const count = e.sets.length;
        Object.assign(e, {
          name: item.name, kind, muscle: item.muscle, photo: null, suggest: null, suggestState: null, replaced: true,
          sets: Array.from({ length: count }, (_, i) => ({ id: e.sets[i].id, ...blankSet(kind), done: false, ...(e.sets[i].type ? { type: e.sets[i].type } : {}) })),
        });
        return r;
      });
    } else {
      change((r) => {
        r.exercises.push({
          id: uid(), name: item.name, kind, muscle: item.muscle, note: '', photo: null, rest: item.rest ?? 90,
          suggest: null, superset: false, suggestState: null, added: true,
          sets: [0, 1, 2].map(() => ({ id: uid(), ...blankSet(kind), done: false })),
        });
        return r;
      });
      setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
    }
    setPicker(null);
  }

  function discard() {
    if (!window.confirm('Descartar este treino? O progresso de hoje não será salvo.')) return;
    if (restScheduled.current) cancelRest();
    localStorage.removeItem(runKey(id));
    navigate(`/app/treino/${id}`, { replace: true });
  }

  async function finish() {
    if (doneCount === 0) {
      setToast('Marque pelo menos uma série como feita para finalizar.');
      setTimeout(() => setToast(''), 3000);
      return;
    }
    if (doneCount < allSets.length && !window.confirm(`Você fez ${doneCount} de ${allSets.length} séries. Finalizar mesmo assim?`)) return;
    setSaving(true);
    if (restScheduled.current) cancelRest();
    const performed = run.exercises
      .map((e) => ({
        name: e.name,
        ...(e.kind !== 'reps' ? { kind: e.kind } : {}),
        ...(e.note?.trim() ? { note: e.note.trim() } : {}),
        sets: e.sets.filter((s) => s.done).map((s) => cleanSet(s, e.kind)),
      }))
      .filter((e) => e.sets.length);
    const isReps = (e) => !e.kind || e.kind === 'reps';
    const volume = performed.filter(isReps).reduce((a, e) => a + e.sets.filter(isWorkSet).reduce((b, s) => b + toNumber(s.kg) * toNumber(s.reps), 0), 0);
    const session = {
      workout_id: workout.id,
      workout_name: workout.name,
      started_at: new Date(run.startedAt).toISOString(),
      finished_at: new Date().toISOString(),
      duration_seconds: Math.round(elapsed),
      sets_done: doneCount,
      volume_kg: Math.round(volume * 10) / 10,
      exercises: performed,
    };
    // Novos recordes de carga em relação ao histórico.
    const records = performed
      .filter(isReps)
      .map((e) => {
        const work = e.sets.filter(isWorkSet);
        if (!work.length) return null;
        const best = Math.max(...work.map((x) => toNumber(x.kg)));
        const old = history[exerciseKey(e.name)]?.max;
        return old && best > old ? { name: e.name, kg: best, before: old } : null;
      })
      .filter(Boolean);
    // Sobrecarga progressiva: compara o que foi planejado com o que foi feito.
    const next = [];
    const progression = {};
    for (const re of run.exercises) {
      if (re.kind !== 'reps' || re.replaced || re.added) continue;
      const planned = workout.exercises.find((x) => x.id === re.id)?.sets ?? [];
      const performedSets = re.sets.filter((x) => x.done);
      const sug = progressionFor(planned, performedSets, equipmentOf(re.name));
      progression[re.id] = sug;
      if (sug) next.push({ name: re.name, ...sug });
    }
    const achievements = newlyUnlocked(computeStats(allSessions), computeStats([...allSessions, session]));
    const streak = computeStats([...allSessions, session]).streak;
    try {
      const saved = await saveSession(session);
      // A próxima vez começa com as cargas e repetições usadas hoje.
      // Trocas e exercícios extras valem só para hoje; anotações e tipo de medida ficam salvos.
      const updated = structuredClone(workout);
      for (const e of updated.exercises) {
        const r = run.exercises.find((x) => x.id === e.id);
        if (!r || r.replaced) continue;
        if (r.note?.trim()) e.note = r.note.trim(); else delete e.note;
        if (kindOf(e) !== r.kind) {
          e.kind = r.kind;
          e.sets = e.sets.map((s) => ({ id: s.id, ...blankSet(r.kind), ...(s.type ? { type: s.type } : {}) }));
        }
        for (const s of e.sets) {
          const rs = r.sets.find((x) => x.id === s.id);
          if (rs) Object.assign(s, valuesOf(rs, r.kind));
        }
        e.suggest = progression[e.id] ?? null;
      }
      await saveWorkout(updated);
      localStorage.removeItem(runKey(id));
      setSummary({ ...session, records, next, achievements, streak, offline: !!saved?._pending });
    } catch (e) {
      setError(traduzErro(e));
    } finally {
      setSaving(false);
    }
  }

  if (summary) {
    return (
      <main className="screen">
        <div className="grow" />
        <div className="done-badge" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#0E0F11" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h1 className="title center-text">Treino concluído!</h1>
        <p className="muted center-text">{summary.workout_name}</p>
        {summary.offline && (
          <p className="msg info small center-text" role="status">Sem internet agora: o treino ficou salvo no aparelho e vai para a nuvem sozinho quando o sinal voltar.</p>
        )}
        <div className="stats">
          <div className="stat"><span className="stat-value">{formatDuration(summary.duration_seconds)}</span><span className="muted small">duração</span></div>
          <div className="stat"><span className="stat-value">{summary.sets_done}</span><span className="muted small">séries</span></div>
          <div className="stat"><span className="stat-value">{Math.round(summary.volume_kg).toLocaleString('pt-BR')}</span><span className="muted small">kg levantados</span></div>
        </div>
        {summary.records?.length > 0 && (
          <section className="card records">
            <span className="strong">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></svg>
              {summary.records.length === 1 ? 'Novo recorde!' : `${summary.records.length} novos recordes!`}
            </span>
            <ul className="list tight">
              {summary.records.map((r) => (
                <li key={r.name} className="row-between">
                  <span>{r.name}</span>
                  <span className="mono">{fmtKg(r.before)} → {fmtKg(r.kg)} kg</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {summary.achievements?.length > 0 && (
          <section className="card unlocked" aria-label="Conquistas desbloqueadas">
            <span className="strong">{summary.achievements.length === 1 ? 'Conquista desbloqueada' : `${summary.achievements.length} conquistas desbloqueadas`}</span>
            <ul className="list tight">
              {summary.achievements.map((a) => (
                <li key={a.id} className="row-left nowrap">
                  <Medal group={a.group} done size={40} />
                  <span className="stack-0 grow-min"><span className="strong">{a.title}</span><span className="muted small">{a.desc}</span></span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {summary.next?.length > 0 && (
          <section className="card next-card">
            <span className="strong">Próximo treino: hora de evoluir</span>
            <p className="muted small">Você fez todas as repetições nestes exercícios. Na próxima vez o Evolufit vai sugerir:</p>
            <ul className="list tight">
              {summary.next.map((n) => (
                <li key={n.name} className="row-between">
                  <span>{n.name}</span>
                  <span className="mono accent">{n.type === 'kg' ? `${fmtKg(n.from)} → ${fmtKg(n.to)} kg` : `+${n.step} rep.`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {summary.streak > 1 && (
          <p className="streak-line center-self"><Flame /> {summary.streak} semanas seguidas treinando</p>
        )}
        <div className="grow" />
        <Link to="/app" className="btn btn-primary">Voltar aos treinos</Link>
      </main>
    );
  }

  const restPct = restLeft !== null ? Math.max(0, Math.min(100, (restLeft / run.restTotal) * 100)) : 0;

  return (
    <main className="screen run-screen with-bottom-bar">
      <header className="run-header">
        <Link to={`/app/treino/${id}`} className="icon-btn" aria-label="Voltar (o treino continua salvo)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <div className="run-title">
          <span className="muted small">{workout.name}</span>
          <span className={`clock${paused ? ' paused' : ''}`} role="timer" aria-label="Tempo de treino">{formatDuration(elapsed)}</span>
        </div>
        <button type="button" className="icon-btn" aria-label={paused ? 'Continuar cronômetro' : 'Pausar cronômetro'} onClick={togglePause}>
          {paused ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          )}
        </button>
      </header>

      <div className="progress" aria-label={`${doneCount} de ${allSets.length} séries feitas`}>
        <div className="progress-fill" style={{ width: `${(doneCount / Math.max(allSets.length, 1)) * 100}%` }} />
      </div>
      <p className="muted small">{doneCount} de {allSets.length} séries</p>

      {run.exercises.map((e, ei) => {
        const exDone = e.sets.every((s) => s.done);
        const kind = e.kind || 'reps';
        const past = history[exerciseKey(e.name)];
        const lastText = kind === 'reps' ? (past?.last ? fmtSet(past.last, kind) : '') : fmtSet(past?.sets?.filter(isWorkSet).at(-1), kind);
        const [c1, c2] = KINDS[kind].cols;
        return (
          <section key={e.id} className={`card exercise-card${exDone ? ' ex-done' : ''}`} aria-label={e.name}>
            <div className="run-ex-head">
              {e.photo ? (
                <button type="button" className="photo-thumb" aria-label={`Ver foto de ${e.name}`} onClick={() => setBigPhoto(e)}>
                  <img src={e.photo} alt="" />
                </button>
              ) : guideFor(e.name) && (
                <button type="button" className="guide-thumb" aria-label={`Como fazer ${e.name}`} onClick={() => setDemo(e.name)}>
                  <img src={guideFor(e.name).images[1]} alt="" width="52" height="52" />
                </button>
              )}
              <div className="stack-4 grow-min">
                <span className="card-title">{e.name}</span>
                {(e.superset || run.exercises[ei - 1]?.superset) && (
                  <span className="tag ss-tag">Supersérie {e.superset ? `com ${run.exercises[ei + 1]?.name}` : `com ${run.exercises[ei - 1]?.name}`}</span>
                )}
                <span className="muted small">
                  {lastText ? `Última vez: ${lastText}` : 'Primeira vez'} · {e.rest > 0 ? `descanso ${formatDuration(e.rest)}` : 'sem descanso'}
                </span>
              </div>
              <MoreButton label={`Opções de ${e.name}`} onClick={() => setExMenu(ei)} />
            </div>
            {noteEdit === e.id ? (
              <div className="note-edit">
                <label className="sr-only" htmlFor={`note-${e.id}`}>Anotação de {e.name}</label>
                <textarea
                  id={`note-${e.id}`}
                  className="input note-input"
                  rows={2}
                  maxLength={300}
                  autoFocus
                  placeholder="Ex.: banco na posição 4, pegada fechada"
                  value={e.note || ''}
                  onChange={(ev) => change((r) => { r.exercises[ei].note = ev.target.value; return r; })}
                />
                <button type="button" className="chip strong" onClick={() => setNoteEdit(null)}>Pronto</button>
              </div>
            ) : e.note?.trim() ? (
              <button type="button" className="ex-note" onClick={() => setNoteEdit(e.id)} aria-label={`Anotação: ${e.note}. Toque para editar`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v12l-4 4H4z" /><path d="M8 9h8M8 13h5" /></svg>
                <span>{e.note}</span>
              </button>
            ) : null}
            {e.replaced && <p className="muted small">Troca só para hoje. O treino salvo continua igual.</p>}
            <div className="ex-tools">
              <HowToButton name={e.name} onOpen={setDemo} />
              {usesPlates(e.name) && (
                <button
                  type="button"
                  className="howto-btn"
                  onClick={() => setPlates({ name: e.name, kg: toNumber((e.sets.find((s) => !s.done) || e.sets.at(-1))?.kg) || '' })}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2 12h20" /><rect x="5" y="6" width="3" height="12" rx="1" /><rect x="16" y="6" width="3" height="12" rx="1" /></svg>
                  Anilhas
                </button>
              )}
            </div>
            {e.suggest && !e.suggestState && (
              <div className="suggest" role="note">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 17l6-6 4 4 6-7" /><path d="M14 8h6v6" /></svg>
                <div className="grow-min stack-4">
                  <span className="strong">Hora de subir a carga</span>
                  <span className="small">
                    {e.suggest.type === 'kg'
                      ? <>Você fez todas as repetições da última vez. Suba para <strong>{fmtKg(e.suggest.to)} kg</strong> (+{fmtKg(e.suggest.step)} kg em cada série).</>
                      : <>Você fez todas as repetições da última vez. Tente <strong>+1 repetição</strong> em cada série.</>}
                  </span>
                  <div className="suggest-actions">
                    <button type="button" className="chip strong" onClick={() => answerSuggest(ei, true)}>Aplicar</button>
                    <button type="button" className="chip" onClick={() => answerSuggest(ei, false)}>Agora não</button>
                  </div>
                </div>
              </div>
            )}
            {e.suggestState === 'applied' && <p className="small accent">Carga nova aplicada. Bom treino!</p>}
            <div className="set-grid run">
              <span className="th">SÉRIE</span>
              <span className="th">ANTERIOR</span>
              <span className="th">{c1}</span>
              <span className="th">{c2}</span>
              <span />
              {e.sets.map((s, si) => {
                const prev = prevSetFor(past?.sets, e.sets, si);
                const prevText = fmtSet(prev, kind);
                const label = `${e.name}, série ${setLabel(e.sets, si)}`;
                return (
                  <div className={`set-row${s.done ? ' done' : ''}`} key={s.id}>
                    <button
                      type="button"
                      className={`set-n set-n-btn${s.type ? ` set-type t-${s.type}` : ''}`}
                      aria-label={`${label}: tipo e esforço`}
                      onClick={() => setSetMenu({ ei, si })}
                    >
                      {setLabel(e.sets, si)}
                      {s.rpe ? <span className="rpe-badge" aria-hidden="true">{String(s.rpe).replace('.', ',')}</span> : null}
                    </button>
                    <button
                      type="button"
                      className="prev-btn"
                      disabled={!prev || !prevText}
                      aria-label={prevText ? `${label}: usar ${prevText} da última vez` : `${label}: sem registro anterior`}
                      onClick={() => setField(ei, si, valuesOf(prev, kind))}
                    >
                      {prevText || '–'}
                    </button>
                    <SetInputs kind={kind} set={s} prev={prev} label={label} onChange={(patch) => setField(ei, si, patch)} />
                    <button
                      type="button"
                      className={`check-btn${s.done ? ' on' : ''}`}
                      aria-pressed={s.done}
                      aria-label={`${label}: ${s.done ? 'feita' : 'marcar como feita'}`}
                      onClick={() => toggleSet(ei, si)}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    </button>
                  </div>
                );
              })}
            </div>
            <button type="button" className="add-set-btn" onClick={() => addSet(ei)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              Adicionar série
            </button>
          </section>
        );
      })}

      <button type="button" className="btn btn-outline" onClick={() => setPicker({ mode: 'add' })}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        Adicionar exercício
      </button>
      <button type="button" className="link-btn danger center-self" onClick={discard}>Descartar treino</button>

      {setMenu && run.exercises[setMenu.ei]?.sets[setMenu.si] && (
        <SetMenu
          exName={run.exercises[setMenu.ei].name}
          sets={run.exercises[setMenu.ei].sets}
          index={setMenu.si}
          showRpe={(run.exercises[setMenu.ei].kind || 'reps') === 'reps'}
          onType={(type) => change((r) => {
            const x = r.exercises[setMenu.ei].sets[setMenu.si];
            if (type) x.type = type; else delete x.type;
            return r;
          })}
          onRpe={(rpe) => change((r) => {
            const x = r.exercises[setMenu.ei].sets[setMenu.si];
            if (rpe) x.rpe = rpe; else delete x.rpe;
            return r;
          })}
          onRemove={() => change((r) => { r.exercises[setMenu.ei].sets.splice(setMenu.si, 1); return r; })}
          onClose={() => setSetMenu(null)}
        />
      )}
      {exMenu !== null && run.exercises[exMenu] && (
        <ExerciseMenu
          exercise={run.exercises[exMenu]}
          kind={run.exercises[exMenu].kind || 'reps'}
          index={exMenu}
          count={run.exercises.length}
          onClose={() => setExMenu(null)}
          onNote={() => setNoteEdit(run.exercises[exMenu].id)}
          onSwap={() => setPicker({ mode: 'swap', ei: exMenu })}
          onMove={(dir) => moveExercise(exMenu, dir)}
          onRest={(rest) => change((r) => { r.exercises[exMenu].rest = rest; return r; })}
          onKind={(k) => changeKind(exMenu, k)}
          onRemove={() => removeExercise(exMenu)}
          removeLabel="Tirar do treino de hoje"
        />
      )}
      {picker && (
        <ExercisePicker
          title={picker.mode === 'swap' ? `Trocar ${run.exercises[picker.ei]?.name}` : 'Adicionar exercício'}
          actionLabel={picker.mode === 'swap' ? 'Trocar por este' : 'Adicionar ao treino'}
          onClose={() => setPicker(null)}
          onPick={pickExercise}
        />
      )}

      {demo && <ExerciseDemo name={demo} onClose={() => setDemo(null)} />}
      {plates && (
        <Sheet title={`Anilhas · ${plates.name}`} onClose={() => setPlates(null)}>
          <PlateCalc initialKg={plates.kg} />
        </Sheet>
      )}
      {bigPhoto && (
        <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={`Foto de ${bigPhoto.name}`} onClick={() => setBigPhoto(null)}>
          <img src={bigPhoto.photo} alt={`Foto do exercício ${bigPhoto.name}`} />
          <button type="button" className="btn btn-outline" onClick={() => setBigPhoto(null)}>Fechar</button>
        </div>
      )}

      <div className="bottom-bar">
        {toast && <p className="toast" role="status">{toast}</p>}
        {!toast && run.hint && restLeft === null && <p className="toast hint-toast" role="status">{run.hint}</p>}
        {restLeft !== null && restLeft > 0 && (
          <div className="rest-bar" role="timer" aria-label="Descanso">
            <div className="rest-fill" style={{ width: `${restPct}%` }} />
            <div className="rest-content">
              <div className="stack-0">
                <span className="small rest-label">Descanso</span>
                <span className="rest-time">{formatDuration(restLeft)}</span>
              </div>
              <div className="rest-actions">
                <button type="button" className="chip" onClick={() => adjustRest(-15)} aria-label="Menos 15 segundos">−15s</button>
                <button type="button" className="chip" onClick={() => adjustRest(15)} aria-label="Mais 15 segundos">+15s</button>
                <button type="button" className="chip strong" onClick={() => change((r) => { r.restEndsAt = null; return r; })}>Pular</button>
              </div>
            </div>
            {restPush === 'off' && (
              <button type="button" className="rest-push" onClick={turnOnRestPush}>Avisar com a tela bloqueada</button>
            )}
            {restPush === 'ios-browser' && (
              <p className="rest-push-hint">Para o aviso chegar com a tela bloqueada, adicione o Evolufit à Tela de Início.</p>
            )}
          </div>
        )}
        <button type="button" className="btn btn-primary" onClick={finish} disabled={saving}>
          {saving ? 'Salvando…' : 'Finalizar treino'}
        </button>
      </div>
    </main>
  );
}
