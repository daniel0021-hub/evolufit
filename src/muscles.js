// Músculos trabalhados: de qual grupo é cada exercício e quantas séries cada grupo recebeu.
import { findInLibrary } from './library.js';
import { exerciseKey, toNumber } from './data.js';
import { isWorkSet, parseTime } from './sets.js';

// Grupos do mapa do corpo. "Pernas" da biblioteca é dividido em frente e trás da coxa.
export const GROUPS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilha'];
export const GROUP_LABEL = { Posterior: 'Posterior de coxa' };
export const labelOf = (g) => GROUP_LABEL[g] || g;

// Exceções por nome: [principal, ...secundários]. O resto usa o grupo da biblioteca.
const BY_NAME = [
  [/levantamento terra/i, ['Posterior', 'Costas', 'Glúteos']],
  [/stiff/i, ['Posterior', 'Glúteos']],
  [/flexora/i, ['Posterior']],
  [/hiperextens/i, ['Costas', 'Glúteos', 'Posterior']],
  [/agachamento|leg press|hack|afundo|passada/i, ['Quadríceps', 'Glúteos']],
  [/extensora|adutora/i, ['Quadríceps']],
  [/hip thrust|elevação pélvica|ponte de glúteo/i, ['Glúteos', 'Posterior']],
  [/supino fechado/i, ['Tríceps', 'Peito']],
  [/supino|flexão de braço|paralelas/i, ['Peito', 'Tríceps', 'Ombros']],
  [/crucifixo invertido|face pull/i, ['Ombros', 'Costas']],
  [/puxada|barra fixa|remada|pulldown/i, ['Costas', 'Bíceps']],
  [/desenvolvimento/i, ['Ombros', 'Tríceps']],
  [/tríceps banco/i, ['Tríceps', 'Peito']],
];

// Grupo da biblioteca (ou do exercício criado pelo usuário) -> grupos do mapa.
const FROM_LIBRARY = { Pernas: ['Quadríceps', 'Glúteos'] };

/** Grupos de um exercício: { primary, secondary[] } ou null (cardio ou sem grupo conhecido). */
export function musclesOf(name, customMuscle) {
  for (const [re, groups] of BY_NAME) if (re.test(name || '')) return { primary: groups[0], secondary: groups.slice(1) };
  const lib = findInLibrary(name);
  const m = lib?.muscle || customMuscle;
  if (!m || m === 'Cardio') return null;
  const g = FROM_LIBRARY[m] || [m];
  return GROUPS.includes(g[0]) ? { primary: g[0], secondary: g.slice(1) } : null;
}

// Músculo informado nos treinos (para exercícios que não estão na biblioteca).
export function customMuscles(workouts) {
  const map = {};
  for (const w of workouts || []) for (const e of w.exercises || []) if (e.muscle && e.name) map[exerciseKey(e.name)] = e.muscle;
  return map;
}

/**
 * Séries por grupo nas sessões. Séries de trabalho apenas (aquecimento não conta).
 * Músculo principal conta 1 série; secundário conta meia.
 */
export function setsByMuscle(sessions, custom = {}) {
  const out = Object.fromEntries(GROUPS.map((g) => [g, { sets: 0, direct: 0, exercises: new Map() }]));
  let unknown = 0;
  for (const s of sessions) {
    for (const e of s.exercises || []) {
      if (e.kind === 'cardio') continue;
      const n = (e.sets || []).filter(isWorkSet).length;
      if (!n) continue;
      const m = musclesOf(e.name, custom[exerciseKey(e.name)]);
      if (!m) { unknown += n; continue; }
      const p = out[m.primary];
      p.sets += n;
      p.direct += n;
      p.exercises.set(e.name.trim(), (p.exercises.get(e.name.trim()) || 0) + n);
      for (const g of m.secondary) out[g].sets += n / 2;
    }
  }
  return { groups: out, unknown };
}

// Cardio somado: minutos e km.
export function cardioTotals(sessions) {
  let min = 0, km = 0, count = 0;
  for (const s of sessions) {
    for (const e of s.exercises || []) {
      if (e.kind === 'cardio') {
        for (const x of e.sets || []) { min += toNumber(x.min); km += toNumber(x.km); }
        count += 1;
      } else if (e.kind === 'time' && findInLibrary(e.name)?.muscle === 'Cardio') {
        for (const x of e.sets || []) min += parseTime(x.secs) / 60;
        count += 1;
      }
    }
  }
  return { min, km, count };
}

// Faixa recomendada de séries por semana para cada grupo (hipertrofia).
export const TARGET = { low: 10, high: 20 };

// Nível de cor (0 a 4) a partir das séries por semana.
export function levelOf(perWeek) {
  if (perWeek <= 0) return 0;
  if (perWeek < 5) return 1;
  if (perWeek < TARGET.low) return 2;
  if (perWeek <= TARGET.high) return 3;
  return 4;
}
export const LEVELS = [
  { label: 'Nada', color: '#2A2E34' },
  { label: '1 a 4', color: '#3E4B1E' },
  { label: '5 a 9', color: '#66852A' },
  { label: '10 a 20', color: '#A6CF2E' },
  { label: 'Mais de 20', color: '#D9FF66' },
];
