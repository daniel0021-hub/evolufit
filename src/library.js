// Biblioteca de exercícios e modelos de treino.
// rest = descanso sugerido em segundos; sets/reps = sugestão inicial.

export const MUSCLES = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Pernas', 'Glúteos', 'Panturrilha', 'Abdômen', 'Cardio'];

// kind: como o exercício é medido. reps = carga e repetições; time = tempo; cardio = minutos e km.
const TIME = new Set(['Prancha', 'Pular corda']);
const ex = (name, muscle, equipment, rest = 90) => ({
  name, muscle, equipment, rest,
  kind: TIME.has(name) ? 'time' : muscle === 'Cardio' ? 'cardio' : 'reps',
});

export const LIBRARY = [
  ex('Supino reto', 'Peito', 'Barra', 120),
  ex('Supino reto com halteres', 'Peito', 'Halteres', 90),
  ex('Supino inclinado', 'Peito', 'Barra', 120),
  ex('Supino inclinado com halteres', 'Peito', 'Halteres', 90),
  ex('Supino declinado', 'Peito', 'Barra', 90),
  ex('Crucifixo', 'Peito', 'Halteres', 60),
  ex('Crucifixo na máquina (peck deck)', 'Peito', 'Máquina', 60),
  ex('Crossover', 'Peito', 'Polia', 60),
  ex('Flexão de braço', 'Peito', 'Peso do corpo', 60),
  ex('Paralelas', 'Peito', 'Peso do corpo', 90),

  ex('Puxada frontal', 'Costas', 'Polia', 90),
  ex('Barra fixa', 'Costas', 'Peso do corpo', 120),
  ex('Remada curvada', 'Costas', 'Barra', 120),
  ex('Remada baixa', 'Costas', 'Polia', 90),
  ex('Remada unilateral (serrote)', 'Costas', 'Halteres', 60),
  ex('Remada cavalinho', 'Costas', 'Barra', 90),
  ex('Pulldown com braços estendidos', 'Costas', 'Polia', 60),
  ex('Levantamento terra', 'Costas', 'Barra', 180),
  ex('Hiperextensão lombar', 'Costas', 'Banco', 60),

  ex('Desenvolvimento com halteres', 'Ombros', 'Halteres', 90),
  ex('Desenvolvimento militar', 'Ombros', 'Barra', 120),
  ex('Desenvolvimento na máquina', 'Ombros', 'Máquina', 90),
  ex('Elevação lateral', 'Ombros', 'Halteres', 60),
  ex('Elevação lateral na polia', 'Ombros', 'Polia', 60),
  ex('Elevação frontal', 'Ombros', 'Halteres', 60),
  ex('Crucifixo invertido', 'Ombros', 'Halteres', 60),
  ex('Face pull', 'Ombros', 'Polia', 60),
  ex('Encolhimento', 'Ombros', 'Halteres', 60),

  ex('Rosca direta', 'Bíceps', 'Barra', 60),
  ex('Rosca alternada', 'Bíceps', 'Halteres', 60),
  ex('Rosca martelo', 'Bíceps', 'Halteres', 60),
  ex('Rosca Scott', 'Bíceps', 'Barra', 60),
  ex('Rosca concentrada', 'Bíceps', 'Halteres', 60),
  ex('Rosca na polia', 'Bíceps', 'Polia', 60),

  ex('Tríceps pulley', 'Tríceps', 'Polia', 60),
  ex('Tríceps corda', 'Tríceps', 'Polia', 60),
  ex('Tríceps testa', 'Tríceps', 'Barra', 60),
  ex('Tríceps francês', 'Tríceps', 'Halteres', 60),
  ex('Tríceps banco', 'Tríceps', 'Peso do corpo', 60),
  ex('Supino fechado', 'Tríceps', 'Barra', 90),

  ex('Agachamento livre', 'Pernas', 'Barra', 180),
  ex('Agachamento no smith', 'Pernas', 'Máquina', 120),
  ex('Agachamento búlgaro', 'Pernas', 'Halteres', 90),
  ex('Agachamento goblet', 'Pernas', 'Halteres', 90),
  ex('Leg press 45°', 'Pernas', 'Máquina', 120),
  ex('Hack machine', 'Pernas', 'Máquina', 120),
  ex('Cadeira extensora', 'Pernas', 'Máquina', 60),
  ex('Mesa flexora', 'Pernas', 'Máquina', 60),
  ex('Cadeira flexora', 'Pernas', 'Máquina', 60),
  ex('Stiff', 'Pernas', 'Barra', 120),
  ex('Afundo', 'Pernas', 'Halteres', 90),
  ex('Cadeira adutora', 'Pernas', 'Máquina', 60),

  ex('Elevação pélvica (hip thrust)', 'Glúteos', 'Barra', 90),
  ex('Cadeira abdutora', 'Glúteos', 'Máquina', 60),
  ex('Glúteo na polia (coice)', 'Glúteos', 'Polia', 60),
  ex('Ponte de glúteo', 'Glúteos', 'Peso do corpo', 60),

  ex('Panturrilha em pé', 'Panturrilha', 'Máquina', 60),
  ex('Panturrilha sentado', 'Panturrilha', 'Máquina', 60),
  ex('Panturrilha no leg press', 'Panturrilha', 'Máquina', 60),

  ex('Abdominal supra', 'Abdômen', 'Peso do corpo', 45),
  ex('Abdominal infra', 'Abdômen', 'Peso do corpo', 45),
  ex('Prancha', 'Abdômen', 'Peso do corpo', 45),
  ex('Abdominal na polia', 'Abdômen', 'Polia', 45),
  ex('Elevação de pernas na barra', 'Abdômen', 'Peso do corpo', 60),
  ex('Abdominal oblíquo', 'Abdômen', 'Peso do corpo', 45),

  ex('Esteira', 'Cardio', 'Máquina', 30),
  ex('Bicicleta ergométrica', 'Cardio', 'Máquina', 30),
  ex('Elíptico', 'Cardio', 'Máquina', 30),
  ex('Escada', 'Cardio', 'Máquina', 30),
  ex('Pular corda', 'Cardio', 'Peso do corpo', 30),
];

const BY_NAME = new Map(LIBRARY.map((e) => [e.name.toLocaleLowerCase('pt-BR'), e]));
export const findInLibrary = (name) => BY_NAME.get((name || '').trim().toLocaleLowerCase('pt-BR'));

// Busca sem acento e sem diferenciar maiúsculas.
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function searchLibrary(query, muscle) {
  const q = norm(query.trim());
  return LIBRARY.filter((e) => (!muscle || e.muscle === muscle) && (!q || norm(`${e.name} ${e.muscle} ${e.equipment}`).includes(q)));
}

// ---- Modelos de treino ----
// Cada item: [nome do exercício, séries, repetições]
const T = (name, items) => ({ name, items });

export const TEMPLATES = [
  {
    id: 'fullbody',
    name: 'Full Body iniciante',
    level: 'Iniciante',
    days: '3x por semana',
    desc: 'Um treino só, corpo inteiro. Ideal para começar.',
    workouts: [
      T('Full Body', [['Agachamento goblet', 3, 12], ['Supino reto com halteres', 3, 10], ['Puxada frontal', 3, 10], ['Desenvolvimento com halteres', 3, 10], ['Mesa flexora', 3, 12], ['Prancha', 3, 30]]),
    ],
  },
  {
    id: 'abc',
    name: 'ABC',
    level: 'Intermediário',
    days: '3 a 6x por semana',
    desc: 'A: peito e tríceps · B: costas e bíceps · C: pernas e ombros.',
    workouts: [
      T('A · Peito e tríceps', [['Supino reto', 4, 10], ['Supino inclinado com halteres', 3, 10], ['Crucifixo', 3, 12], ['Tríceps pulley', 3, 12], ['Tríceps testa', 3, 10]]),
      T('B · Costas e bíceps', [['Puxada frontal', 4, 10], ['Remada curvada', 3, 10], ['Remada baixa', 3, 12], ['Rosca direta', 3, 10], ['Rosca martelo', 3, 12]]),
      T('C · Pernas e ombros', [['Agachamento livre', 4, 8], ['Leg press 45°', 3, 12], ['Cadeira extensora', 3, 12], ['Mesa flexora', 3, 12], ['Desenvolvimento com halteres', 3, 10], ['Elevação lateral', 3, 15]]),
    ],
  },
  {
    id: 'upperlower',
    name: 'Upper / Lower',
    level: 'Intermediário',
    days: '4x por semana',
    desc: 'Alterna parte de cima e parte de baixo do corpo.',
    workouts: [
      T('Upper · Parte de cima', [['Supino reto', 4, 8], ['Remada curvada', 4, 8], ['Desenvolvimento com halteres', 3, 10], ['Puxada frontal', 3, 10], ['Rosca alternada', 3, 12], ['Tríceps corda', 3, 12]]),
      T('Lower · Parte de baixo', [['Agachamento livre', 4, 8], ['Stiff', 3, 10], ['Leg press 45°', 3, 12], ['Cadeira flexora', 3, 12], ['Elevação pélvica (hip thrust)', 3, 10], ['Panturrilha em pé', 4, 15]]),
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    level: 'Avançado',
    days: '3 a 6x por semana',
    desc: 'Empurrar, puxar e pernas. Muito usado para hipertrofia.',
    workouts: [
      T('Push · Empurrar', [['Supino reto', 4, 8], ['Desenvolvimento militar', 3, 8], ['Supino inclinado com halteres', 3, 10], ['Elevação lateral', 4, 15], ['Tríceps corda', 3, 12]]),
      T('Pull · Puxar', [['Barra fixa', 4, 8], ['Remada curvada', 4, 8], ['Remada baixa', 3, 12], ['Face pull', 3, 15], ['Rosca direta', 3, 10]]),
      T('Legs · Pernas', [['Agachamento livre', 4, 6], ['Stiff', 3, 10], ['Leg press 45°', 3, 12], ['Cadeira extensora', 3, 15], ['Panturrilha sentado', 4, 15], ['Abdominal na polia', 3, 15]]),
    ],
  },
  {
    id: 'gluteos',
    name: 'Inferiores e glúteos',
    level: 'Intermediário',
    days: '2x por semana',
    desc: 'Foco em glúteos e pernas. Combine com um treino de superiores.',
    workouts: [
      T('Glúteos e pernas', [['Elevação pélvica (hip thrust)', 4, 10], ['Agachamento búlgaro', 3, 10], ['Stiff', 3, 10], ['Cadeira abdutora', 3, 15], ['Glúteo na polia (coice)', 3, 12], ['Cadeira flexora', 3, 12]]),
    ],
  },
];
