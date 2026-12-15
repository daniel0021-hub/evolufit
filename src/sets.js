// Séries: tipos de exercício (carga, tempo, cardio), tipos de série e formatação.
import { findInLibrary } from './library.js';

const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// Como o exercício é medido.
export const KINDS = {
  reps: { label: 'Carga e repetições', cols: ['KG', 'REPS'] },
  time: { label: 'Tempo (prancha, corda)', cols: ['MIN', 'SEG'] },
  cardio: { label: 'Cardio (tempo e distância)', cols: ['MIN', 'KM'] },
};
export const kindOf = (e) => e?.kind || findInLibrary(e?.name)?.kind || 'reps';

// Campos de cada tipo, vazios.
export const blankSet = (kind, prev) => {
  if (kind === 'time') return { secs: prev?.secs ?? '' };
  if (kind === 'cardio') return { min: prev?.min ?? '', km: prev?.km ?? '' };
  return { kg: prev?.kg ?? '', reps: prev?.reps ?? '' };
};

// Tipos de série: aquecimento, drop-set e até a falha.
export const SET_TYPES = {
  warmup: { short: 'A', label: 'Aquecimento', desc: 'Série leve antes das séries de trabalho. Não conta para recordes.' },
  drop: { short: 'D', label: 'Drop-set', desc: 'Logo depois da série anterior, com menos carga e sem descanso.' },
  failure: { short: 'F', label: 'Até a falha', desc: 'Série de trabalho feita até não conseguir mais nenhuma repetição.' },
};

export const setLabel = (sets, j) => {
  const t = sets[j]?.type;
  if (t && SET_TYPES[t]) return SET_TYPES[t].short;
  return String(sets.slice(0, j + 1).filter((x) => !x.type).length);
};

// Ordem ao tocar no número da série: normal → A → D → F → normal. Drop-set não pode ser a primeira.
export function nextSetType(type, j) {
  const order = [undefined, 'warmup', 'drop', 'failure'];
  let i = order.indexOf(type);
  do i = (i + 1) % order.length; while (order[i] === 'drop' && j === 0);
  return order[i];
}

// Séries que contam como trabalho (para recordes e progressão).
export const isWorkSet = (s) => s.type !== 'warmup';

// RPE: o quanto a série foi pesada (10 = não dava mais nenhuma repetição).
export const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
export const RPE_HELP = {
  6: 'Dava para fazer mais 4', 6.5: 'Dava para fazer mais 3 ou 4', 7: 'Dava para fazer mais 3', 7.5: 'Dava para fazer mais 2 ou 3',
  8: 'Dava para fazer mais 2', 8.5: 'Dava para fazer mais 1 ou 2', 9: 'Dava para fazer mais 1', 9.5: 'Talvez mais 1', 10: 'Não dava mais nenhuma',
};

// Tempo: aceita "90", "1:30" ou "1m30".
export function parseTime(v) {
  const s = String(v ?? '').trim();
  if (!s) return 0;
  const m = s.match(/^(\d+)\s*[:m]\s*(\d{1,2})?s?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  return Math.round(toNum(s));
}
export const fmtTime = (secs) => {
  const t = Math.max(0, Math.round(secs));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const fmtNum = (v) => (Math.round(toNum(v) * 100) / 100).toLocaleString('pt-BR');

// Texto curto de uma série: "60 kg × 10", "1:00", "20 min · 3 km".
export function fmtSet(set, kind) {
  if (!set) return '';
  if (kind === 'time') return parseTime(set.secs) ? fmtTime(parseTime(set.secs)) : '';
  if (kind === 'cardio') {
    const parts = [];
    if (toNum(set.min)) parts.push(`${fmtNum(set.min)} min`);
    if (toNum(set.km)) parts.push(`${fmtNum(set.km)} km`);
    return parts.join(' · ');
  }
  const kg = toNum(set.kg);
  const reps = toNum(set.reps);
  if (!kg && !reps) return '';
  return kg ? `${fmtNum(kg)} kg × ${reps || 0}` : `${reps} reps`;
}

// Série equivalente da última vez: mesma posição entre as séries do mesmo tipo.
export function prevSetFor(prevSets, sets, j) {
  if (!prevSets?.length) return null;
  const t = sets[j]?.type || 'n';
  const k = sets.slice(0, j).filter((x) => (x.type || 'n') === t).length;
  const same = prevSets.filter((x) => (x.type || 'n') === t)[k];
  if (same) return same;
  // Sem série do mesmo tipo: usa a mesma posição entre as séries de trabalho (ex.: normal no lugar de uma "F").
  if (t === 'warmup') return null;
  const w = sets.slice(0, j).filter((x) => x.type !== 'warmup').length;
  return prevSets.filter((x) => x.type !== 'warmup')[w] ?? null;
}

// Uma série feita, só com o que importa para o histórico.
export function cleanSet(s, kind) {
  const out = {};
  if (kind === 'time') out.secs = parseTime(s.secs);
  else if (kind === 'cardio') { out.min = s.min ?? ''; out.km = s.km ?? ''; }
  else { out.kg = s.kg ?? ''; out.reps = s.reps ?? ''; }
  if (s.type) out.type = s.type;
  if (s.rpe) out.rpe = s.rpe;
  return out;
}

// Copia os valores de uma série para outra (sem mudar tipo, id ou se foi feita).
export function valuesOf(s, kind) {
  if (kind === 'time') return { secs: s.secs ?? '' };
  if (kind === 'cardio') return { min: s.min ?? '', km: s.km ?? '' };
  return { kg: s.kg ?? '', reps: s.reps ?? '' };
}

// Opções de descanso entre séries (segundos).
export const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
