// Calculadoras de academia: 1RM (carga máxima estimada) e anilhas na barra.

const round = (v, step = 0.5) => Math.round(v / step) * step;

// Carga máxima para 1 repetição, estimada a partir de uma série (média de Epley e Brzycki).
export function estimate1RM(kg, reps) {
  const w = Number(kg);
  const r = Math.round(Number(reps));
  if (!(w > 0) || !(r >= 1) || r > 30) return null;
  if (r === 1) return round(w);
  const epley = w * (1 + r / 30);
  if (r > 10) return round(epley);
  const brzycki = (w * 36) / (37 - r);
  return round((epley + brzycki) / 2);
}

// Quanto levantar em cada faixa de repetições, em % da carga máxima.
export const PERCENTS = [
  { pct: 100, reps: '1' },
  { pct: 95, reps: '2' },
  { pct: 90, reps: '3 a 4' },
  { pct: 85, reps: '5 a 6' },
  { pct: 80, reps: '7 a 8' },
  { pct: 75, reps: '9 a 10' },
  { pct: 70, reps: '11 a 12' },
  { pct: 65, reps: '13 a 15' },
  { pct: 60, reps: '16 a 20' },
];

export const percentOf = (oneRM, pct) => round((oneRM * pct) / 100);

// Melhor carga máxima estimada de cada exercício no histórico (ignora aquecimento).
export function bestLifts(sessions) {
  const best = new Map();
  for (const s of sessions) {
    for (const e of s.exercises || []) {
      if (e.kind && e.kind !== 'reps') continue;
      for (const set of e.sets || []) {
        if (set.type === 'warmup') continue;
        const reps = Number(set.reps);
        if (reps > 12) continue;
        const est = estimate1RM(set.kg, reps);
        if (!est) continue;
        const key = (e.name || '').trim().toLocaleLowerCase('pt-BR');
        const cur = best.get(key);
        if (!cur || est > cur.oneRM) best.set(key, { name: e.name.trim(), oneRM: est, kg: Number(set.kg), reps, date: s.finished_at || s.started_at });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.oneRM - a.oneRM);
}

// Anilhas: padrão de academia (kg), com as cores oficiais.
export const PLATES = [
  { kg: 25, color: '#E5484D', text: '#fff', h: 100, w: 16 },
  { kg: 20, color: '#3E7BFA', text: '#fff', h: 100, w: 14 },
  { kg: 15, color: '#F5C542', text: '#1a1a1a', h: 88, w: 13 },
  { kg: 10, color: '#3DBE6B', text: '#1a1a1a', h: 76, w: 12 },
  { kg: 5, color: '#E8E8E8', text: '#1a1a1a', h: 58, w: 10 },
  { kg: 2.5, color: '#E5484D', text: '#fff', h: 46, w: 9 },
  { kg: 1.25, color: '#9AA0A6', text: '#1a1a1a', h: 38, w: 8 },
];

export const BARS = [
  { kg: 20, label: 'Barra olímpica · 20 kg' },
  { kg: 15, label: 'Barra feminina · 15 kg' },
  { kg: 10, label: 'Barra W / curta · 10 kg' },
  { kg: 0, label: 'Sem barra (aparelho) · 0 kg' },
];

// Quais anilhas colocar de cada lado para chegar no peso. Usa as maiores primeiro.
export function platesFor(target, bar, available = PLATES.map((p) => p.kg)) {
  const t = Number(target);
  if (!(t > 0)) return null;
  if (t < bar) return { perSide: [], total: bar, missing: 0, belowBar: true };
  let side = (t - bar) / 2;
  const sizes = [...available].sort((a, b) => b - a);
  const perSide = [];
  for (const kg of sizes) {
    while (side + 1e-9 >= kg) {
      perSide.push(kg);
      side -= kg;
    }
  }
  const loaded = perSide.reduce((s, kg) => s + kg, 0);
  const total = bar + loaded * 2;
  return { perSide, total, missing: Math.round((t - total) * 100) / 100, belowBar: false };
}
