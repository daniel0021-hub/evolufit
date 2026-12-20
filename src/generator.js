// Gerador de reserva: monta um plano por regras quando a IA não está disponível.
// Devolve o mesmo formato da função /api/gerar-treino.
import { LIBRARY } from './library.js';

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const joinPt = (l) => (l.length <= 1 ? l[0] || '' : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);

const EQUIP = { 'Halteres em casa': ['Halteres', 'Peso do corpo', 'Banco'], 'Só peso do corpo': ['Peso do corpo'] };
const SPLITS = {
  2: [['Full body A', ['Pernas', 'Peito', 'Costas', 'Ombros', 'Abdômen']], ['Full body B', ['Glúteos', 'Costas', 'Peito', 'Bíceps', 'Tríceps']]],
  3: [['A · Peito e tríceps', ['Peito', 'Peito', 'Ombros', 'Tríceps', 'Tríceps']], ['B · Costas e bíceps', ['Costas', 'Costas', 'Costas', 'Bíceps', 'Bíceps']], ['C · Pernas e ombros', ['Pernas', 'Pernas', 'Glúteos', 'Ombros', 'Panturrilha']]],
  4: [['A · Superiores', ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps']], ['B · Inferiores', ['Pernas', 'Glúteos', 'Pernas', 'Panturrilha', 'Abdômen']], ['C · Superiores', ['Costas', 'Peito', 'Ombros', 'Tríceps', 'Bíceps']], ['D · Inferiores', ['Glúteos', 'Pernas', 'Glúteos', 'Panturrilha', 'Abdômen']]],
  5: [['A · Peito', ['Peito', 'Peito', 'Peito', 'Tríceps', 'Abdômen']], ['B · Costas', ['Costas', 'Costas', 'Costas', 'Bíceps', 'Bíceps']], ['C · Pernas', ['Pernas', 'Pernas', 'Glúteos', 'Pernas', 'Panturrilha']], ['D · Ombros', ['Ombros', 'Ombros', 'Ombros', 'Abdômen', 'Abdômen']], ['E · Braços', ['Bíceps', 'Tríceps', 'Bíceps', 'Tríceps', 'Bíceps']]],
  6: [['A · Empurrar', ['Peito', 'Peito', 'Ombros', 'Tríceps', 'Tríceps']], ['B · Puxar', ['Costas', 'Costas', 'Costas', 'Bíceps', 'Bíceps']], ['C · Pernas', ['Pernas', 'Pernas', 'Glúteos', 'Panturrilha', 'Abdômen']], ['D · Empurrar', ['Ombros', 'Peito', 'Peito', 'Tríceps', 'Ombros']], ['E · Puxar', ['Costas', 'Costas', 'Bíceps', 'Costas', 'Bíceps']], ['F · Pernas', ['Glúteos', 'Pernas', 'Pernas', 'Panturrilha', 'Abdômen']]],
};
const FOCUS = { 'Parte de cima': ['Peito', 'Costas', 'Ombros'], 'Pernas e glúteos': ['Pernas', 'Glúteos'], Braços: ['Bíceps', 'Tríceps'], Abdômen: ['Abdômen'] };
const GOAL = {
  Hipertrofia: { reps: 10, rest: 90, sets: 3 },
  Força: { reps: 5, rest: 180, sets: 4 },
  Emagrecimento: { reps: 15, rest: 45, sets: 3 },
  Condicionamento: { reps: 15, rest: 30, sets: 3 },
  Definição: { reps: 12, rest: 60, sets: 3 },
  Resistência: { reps: 18, rest: 30, sets: 3 },
  'Saúde e mobilidade': { reps: 12, rest: 60, sets: 2 },
};

// Vários objetivos: média das repetições e do descanso, o maior número de séries.
function goalFor(list) {
  const gs = list.map((o) => GOAL[o]).filter(Boolean);
  if (!gs.length) return GOAL.Hipertrofia;
  const avg = (k) => Math.round(gs.reduce((a, g) => a + g[k], 0) / gs.length);
  return { reps: avg('reps'), rest: Math.round(avg('rest') / 15) * 15, sets: Math.max(...gs.map((g) => g.sets)) };
}
const COMPOUND = /supino|agachamento|levantamento|remada|desenvolvimento|leg press|puxada|barra fixa|stiff|hip thrust|afundo|flexão/i;

export function generateLocal(q) {
  const allowed = EQUIP[q.equipamento];
  const pool = LIBRARY.filter((e) => e.muscle !== 'Cardio' && (!allowed || allowed.includes(e.equipment)));
  const objetivos = asList(q.objetivo).filter((o) => GOAL[o]);
  if (!objetivos.length) objetivos.push('Hipertrofia');
  const g = goalFor(objetivos);
  const count = { 30: 4, 45: 5, 60: 6, 90: 8 }[q.minutos] ?? 6;
  const sets = q.nivel === 'Iniciante' ? 3 : q.nivel === 'Avançado' ? g.sets + 1 : g.sets;
  const split = SPLITS[Math.max(2, Math.min(6, q.dias))];
  const focus = asList(q.foco).flatMap((f) => FOCUS[f] || []);

  const treinos = split.map(([nome, muscles], wi) => {
    let slots = [...muscles];
    if (focus.length) slots.push(focus[wi % focus.length]);
    while (slots.length < count) slots.push(slots[slots.length % muscles.length]);
    slots = slots.slice(0, count);
    const used = new Set();
    const exercicios = slots.map((m, i) => {
      const options = pool.filter((e) => e.muscle === m && !used.has(e.name));
      const pickFrom = options.length ? options : pool.filter((e) => !used.has(e.name));
      const ex = pickFrom[(wi + i) % pickFrom.length];
      if (!ex) return null;
      used.add(ex.name);
      return { nome: ex.name, series: sets, reps: COMPOUND.test(ex.name) ? g.reps : g.reps + 2, descanso_seg: COMPOUND.test(ex.name) ? g.rest : Math.max(30, g.rest - 30), aquecimento: false, drop_na_ultima: false, superserie_com_proximo: false };
    }).filter(Boolean);
    const firstCompound = exercicios.find((e) => COMPOUND.test(e.nome));
    if (firstCompound && q.nivel !== 'Iniciante') firstCompound.aquecimento = true;
    if (q.nivel === 'Avançado' && exercicios.length > 2) exercicios[exercicios.length - 1].drop_na_ultima = true;
    if (objetivos.some((o) => o === 'Emagrecimento' || o === 'Condicionamento') && q.nivel !== 'Iniciante' && exercicios.length >= 4) {
      exercicios[exercicios.length - 2].superserie_com_proximo = true;
    }
    return { nome, exercicios };
  });

  return {
    nome_plano: `${joinPt(objetivos)} · ${q.dias}x por semana`,
    resumo: `Divisão em ${treinos.length} treinos, com ${count} exercícios de cerca de ${q.minutos} minutos, pensada para ${joinPt(objetivos).toLowerCase()}.`,
    treinos,
    dicas: ['Comece com cargas leves na primeira semana para aprender os movimentos.', 'Quando fizer todas as repetições, o Evolufit sugere subir a carga.'],
    local: true,
  };
}
