import { exerciseKey, toNumber } from './data.js';

// Segunda-feira 00:00 (hora local) da semana da data.
export function weekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
const WEEK_MS = 7 * 864e5;
// Semanas entre duas segundas (arredonda por causa do horário de verão).
const weeksBetween = (a, b) => Math.round((b - a) / WEEK_MS);

// Tudo o que as conquistas precisam, calculado de uma vez a partir das sessões.
export function computeStats(sessions, now = new Date()) {
  const list = [...sessions].sort((a, b) => a.finished_at.localeCompare(b.finished_at));
  const weeks = new Map();
  const maxByEx = {};
  let volume = 0, seconds = 0, records = 0, early = false, late = false;

  for (const s of list) {
    const w = weekStart(s.finished_at);
    weeks.set(w, (weeks.get(w) || 0) + 1);
    volume += toNumber(s.volume_kg);
    seconds += toNumber(s.duration_seconds);
    const h = new Date(s.started_at || s.finished_at).getHours();
    if (h < 7 && h >= 4) early = true;
    if (h >= 21 || h < 2) late = true;
    for (const e of s.exercises || []) {
      const k = exerciseKey(e.name);
      if (!k) continue;
      const best = Math.max(0, ...(e.sets || []).map((x) => toNumber(x.kg)));
      if (maxByEx[k] !== undefined && best > maxByEx[k]) records += 1;
      maxByEx[k] = Math.max(maxByEx[k] ?? 0, best);
    }
  }

  // Sequência: semanas seguidas com pelo menos 1 treino. A semana atual ainda
  // não conta como falha: a sequência só quebra se a semana passada ficou vazia.
  const sorted = [...weeks.keys()].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const w of sorted) {
    run = prev !== null && weeksBetween(prev, w) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  const thisWeek = weekStart(now);
  const last = sorted.at(-1);
  const alive = last !== undefined && weeksBetween(last, thisWeek) <= 1;
  const streak = alive ? run : 0;

  return {
    count: list.length,
    volume,
    hours: seconds / 3600,
    records,
    streak,
    bestStreak: best,
    thisWeek: weeks.get(thisWeek) || 0,
    trainedThisWeek: weeks.has(thisWeek),
    maxWeek: Math.max(0, ...weeks.values()),
    exercises: Object.keys(maxByEx).length,
    early,
    late,
  };
}

const tier = (id, title, desc, key, goal, group) => ({ id, title, desc, group, goal, value: (s) => s[key] });
const flag = (id, title, desc, key, group) => ({ id, title, desc, group, goal: 1, value: (s) => (s[key] ? 1 : 0) });

export const ACHIEVEMENTS = [
  tier('t1', 'Primeiro passo', 'Finalize o seu primeiro treino', 'count', 1, 'treinos'),
  tier('t10', 'Pegando o ritmo', 'Finalize 10 treinos', 'count', 10, 'treinos'),
  tier('t25', 'Rotina de atleta', 'Finalize 25 treinos', 'count', 25, 'treinos'),
  tier('t50', 'Meio centenário', 'Finalize 50 treinos', 'count', 50, 'treinos'),
  tier('t100', 'Clube dos 100', 'Finalize 100 treinos', 'count', 100, 'treinos'),
  tier('s2', 'Constância', '2 semanas seguidas treinando', 'bestStreak', 2, 'sequencia'),
  tier('s4', 'Um mês firme', '4 semanas seguidas treinando', 'bestStreak', 4, 'sequencia'),
  tier('s12', 'Três meses sem parar', '12 semanas seguidas treinando', 'bestStreak', 12, 'sequencia'),
  tier('s26', 'Meio ano de foco', '26 semanas seguidas treinando', 'bestStreak', 26, 'sequencia'),
  tier('r1', 'Mais forte', 'Bata o seu primeiro recorde de carga', 'records', 1, 'forca'),
  tier('r10', 'Máquina de recordes', 'Bata 10 recordes de carga', 'records', 10, 'forca'),
  tier('v10', '10 toneladas', 'Levante 10.000 kg somando todos os treinos', 'volume', 10000, 'forca'),
  tier('v100', '100 toneladas', 'Levante 100.000 kg somando todos os treinos', 'volume', 100000, 'forca'),
  tier('h10', '10 horas de treino', 'Some 10 horas treinando', 'hours', 10, 'treinos'),
  tier('w5', 'Semana cheia', 'Treine 5 vezes na mesma semana', 'maxWeek', 5, 'sequencia'),
  tier('e10', 'Repertório', 'Faça 10 exercícios diferentes', 'exercises', 10, 'forca'),
  flag('early', 'Madrugador', 'Comece um treino antes das 7h', 'early', 'extra'),
  flag('late', 'Coruja', 'Comece um treino depois das 21h', 'late', 'extra'),
];

export function achievementStatus(stats) {
  return ACHIEVEMENTS.map((a) => {
    const v = Math.min(a.value(stats), a.goal);
    return { ...a, current: a.value(stats), done: v >= a.goal, pct: a.goal ? v / a.goal : 0 };
  });
}

// Conquistas que passaram a valer com a sessão nova.
export function newlyUnlocked(before, after) {
  const was = new Set(achievementStatus(before).filter((a) => a.done).map((a) => a.id));
  return achievementStatus(after).filter((a) => a.done && !was.has(a.id));
}

// ---- Sobrecarga progressiva ----
// Passo de carga conforme o equipamento.
export function loadStep(equipment, kg) {
  if (equipment === 'Halteres' || equipment === 'Kettlebell') return 2;
  if (kg > 0 && kg < 10) return 1;
  return 2.5;
}

// Decide a sugestão para a próxima vez: todas as séries planejadas feitas,
// e cada uma com pelo menos as repetições planejadas.
export function progressionFor(plannedAll, performedAll, equipment) {
  // Só as séries de trabalho contam (aquecimento e drop-set ficam de fora; até a falha conta).
  const work = (x) => !x.type || x.type === 'failure';
  const planned = plannedAll.filter(work);
  const performed = performedAll.filter(work);
  const target = planned.map((s) => toNumber(s.reps));
  if (!planned.length || target.some((r) => !r)) return null;
  if (performed.length < planned.length) return null;
  const hit = performed.every((s, i) => toNumber(s.reps) >= (target[i] ?? target.at(-1)));
  if (!hit) return null;
  const top = Math.max(...performed.map((s) => toNumber(s.kg)));
  if (equipment === 'Peso do corpo' || top === 0) return { type: 'reps', step: 1 };
  return { type: 'kg', step: loadStep(equipment, top), from: top, to: top + loadStep(equipment, top) };
}
