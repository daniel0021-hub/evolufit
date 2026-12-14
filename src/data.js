// Acesso aos dados. Com Supabase configurado, salva na nuvem (tabelas em supabase/schema.sql).
// Sem Supabase (modo demonstração), salva só neste aparelho (localStorage).
import { supabase, isConfigured } from './supabase.js';

const LS_KEY = 'evolufit-demo';
export const uid = () => crypto.randomUUID();

function lsRead() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY));
    return { workouts: d?.workouts ?? [], sessions: d?.sessions ?? [] };
  } catch {
    return { workouts: [], sessions: [] };
  }
}
function lsWrite(d) {
  localStorage.setItem(LS_KEY, JSON.stringify(d));
}
const byNewest = (key) => (a, b) => (b[key] || '').localeCompare(a[key] || '');

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export async function listWorkouts() {
  if (!isConfigured) return lsRead().workouts.sort(byNewest('updated_at'));
  return check(await supabase.from('workouts').select('*').order('updated_at', { ascending: false }));
}

export async function getWorkout(id) {
  if (!isConfigured) return lsRead().workouts.find((w) => w.id === id) ?? null;
  return check(await supabase.from('workouts').select('*').eq('id', id).maybeSingle());
}

export async function saveWorkout(w) {
  const row = { id: w.id, name: w.name, exercises: w.exercises, updated_at: new Date().toISOString() };
  if (!isConfigured) {
    const d = lsRead();
    const i = d.workouts.findIndex((x) => x.id === w.id);
    if (i >= 0) d.workouts[i] = { ...d.workouts[i], ...row };
    else d.workouts.push({ ...row, created_at: row.updated_at });
    lsWrite(d);
    return row;
  }
  return check(await supabase.from('workouts').upsert(row).select().single());
}

export async function deleteWorkout(id) {
  if (!isConfigured) {
    const d = lsRead();
    d.workouts = d.workouts.filter((w) => w.id !== id);
    lsWrite(d);
    return;
  }
  check(await supabase.from('workouts').delete().eq('id', id));
}

export async function listSessions(limit = 10) {
  if (!isConfigured) return lsRead().sessions.sort(byNewest('finished_at')).slice(0, limit);
  return check(
    await supabase.from('workout_sessions').select('*').order('finished_at', { ascending: false }).limit(limit)
  );
}

export async function saveSession(s) {
  if (!isConfigured) {
    const d = lsRead();
    d.sessions.push(s);
    lsWrite(d);
    return s;
  }
  return check(await supabase.from('workout_sessions').insert(s).select().single());
}

// Helpers de treino
export const newSet = (prev) => ({ id: uid(), kg: prev?.kg ?? '', reps: prev?.reps ?? '' });
export const newExercise = (name = '') => ({ id: uid(), name, rest: 90, sets: [newSet(), newSet(), newSet()] });
export const newWorkout = () => ({ id: uid(), name: 'Novo treino', exercises: [] });

export const toNumber = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export const EXERCISE_SUGGESTIONS = [
  'Supino reto', 'Supino inclinado', 'Crucifixo', 'Crossover', 'Flexão de braço',
  'Puxada frontal', 'Remada curvada', 'Remada baixa', 'Barra fixa', 'Levantamento terra',
  'Agachamento livre', 'Leg press', 'Cadeira extensora', 'Mesa flexora', 'Stiff', 'Afundo', 'Panturrilha em pé',
  'Desenvolvimento', 'Elevação lateral', 'Elevação frontal', 'Encolhimento',
  'Rosca direta', 'Rosca martelo', 'Rosca alternada', 'Tríceps pulley', 'Tríceps testa', 'Mergulho',
  'Abdominal', 'Prancha',
];

// ---- Fotos dos exercícios ----
// A foto é reduzida no próprio celular (máx. 800 px, JPEG) antes de enviar.
async function resizeImage(file, max = 800, quality = 0.8) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  const img = bitmap ?? (await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = URL.createObjectURL(file);
  }));
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

const PHOTO_BUCKET = 'exercise-photos';

export async function uploadExercisePhoto(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  if (!isConfigured) {
    // Demonstração: guarda uma versão pequena no aparelho.
    const blob = await resizeImage(file, 480, 0.7);
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.readAsDataURL(blob);
    });
  }
  const blob = await resizeImage(file);
  const { data: auth } = await supabase.auth.getUser();
  const path = `${auth.user.id}/${uid()}.jpg`;
  check(await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeExercisePhoto(url) {
  if (!isConfigured || !url || url.startsWith('data:')) return;
  const marker = `/${PHOTO_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return;
  await supabase.storage.from(PHOTO_BUCKET).remove([url.slice(i + marker.length)]);
}

// ---- Evolução ----
// Todo o histórico, do mais antigo para o mais novo (para os gráficos).
export async function listAllSessions() {
  if (!isConfigured) return lsRead().sessions.sort((a, b) => a.finished_at.localeCompare(b.finished_at));
  return check(
    await supabase
      .from('workout_sessions')
      .select('id, workout_id, workout_name, finished_at, duration_seconds, sets_done, volume_kg, exercises')
      .order('finished_at', { ascending: true })
      .limit(2000)
  );
}

export const exerciseKey = (name) => (name || '').trim().toLocaleLowerCase('pt-BR');

// 1RM estimado (fórmula de Epley).
export const oneRepMax = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));
