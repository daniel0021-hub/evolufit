// Acesso aos dados. Com Supabase configurado, salva na nuvem (tabelas em supabase/schema.sql).
// Sem Supabase (modo demonstração), salva só neste aparelho (localStorage).
import { supabase, isConfigured } from './supabase.js';
import { blankSet } from './sets.js';
import { currentUserId, isNetworkError, readCache, writeCache, readOutbox, enqueue, applyOps, flushOutbox, setSyncUser } from './offline.js';
export { SET_TYPES, setLabel } from './sets.js';

const LS_KEY = 'evolufit-demo';
export const uid = () => crypto.randomUUID();

function lsRead() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY));
    const sessions = d?.sessions ?? [];
    // Treinos antigos da demonstração sem id: ganham um (para poder abrir e corrigir).
    if (sessions.some((x) => !x.id)) {
      sessions.forEach((x) => { if (!x.id) x.id = crypto.randomUUID(); });
      localStorage.setItem(LS_KEY, JSON.stringify({ ...d, sessions }));
    }
    return { workouts: d?.workouts ?? [], sessions, weights: d?.weights ?? [] };
  } catch {
    return { workouts: [], sessions: [], weights: [] };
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

// ---- Nuvem com cópia no aparelho (modo sem internet) ----
// Leituras: vêm da nuvem e ficam copiadas no aparelho; sem internet, vêm da cópia.
// Alterações: vão direto para a nuvem; sem internet, entram numa fila e sobem depois.
async function remoteOp(op) {
  if (op.type === 'saveWorkout') return check(await supabase.from('workouts').upsert(op.row));
  if (op.type === 'deleteWorkout') return check(await supabase.from('workouts').delete().eq('id', op.id));
  if (op.type === 'saveSession') return check(await supabase.from('workout_sessions').upsert(op.row, { onConflict: 'id', ignoreDuplicates: true }));
  if (op.type === 'updateSession') {
    const { id, ...fields } = op.row;
    return check(await supabase.from('workout_sessions').update(fields).eq('id', id));
  }
  if (op.type === 'deleteSession') return check(await supabase.from('workout_sessions').delete().eq('id', op.id));
  if (op.type === 'addWeight') {
    const { error } = await supabase.from('body_weights').upsert(op.row, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw tableError(error);
    return null;
  }
  if (op.type === 'deleteWeight') {
    const { error } = await supabase.from('body_weights').delete().eq('id', op.id);
    if (error) throw tableError(error);
    return null;
  }
  return null;
}

const KIND_OF_OP = { saveWorkout: 'workouts', deleteWorkout: 'workouts', saveSession: 'sessions', updateSession: 'sessions', deleteSession: 'sessions', addWeight: 'weights', deleteWeight: 'weights' };
const stripPending = (list) => list.map(({ _pending, ...x }) => x); // eslint-disable-line no-unused-vars

/** Envia agora o que ficou guardado no aparelho (se houver internet). */
export const syncNow = () => (isConfigured ? flushOutbox(remoteOp) : Promise.resolve());

async function cloudList(kind, fetcher) {
  const u = await currentUserId();
  setSyncUser(u);
  if (readOutbox(u).length) await syncNow().catch(() => {});
  try {
    const data = await fetcher();
    writeCache(u, { [kind]: data });
    return applyOps(kind, data, readOutbox(u));
  } catch (e) {
    const cached = readCache(u)[kind];
    if (!isNetworkError(e) || !cached) throw e;
    return applyOps(kind, cached, readOutbox(u));
  }
}

async function cloudWrite(op, direct) {
  const u = await currentUserId();
  setSyncUser(u);
  // Se já existe fila, tenta esvaziar antes para manter a ordem das alterações.
  if (readOutbox(u).length) await syncNow().catch(() => {});
  if (!readOutbox(u).length) {
    try {
      const res = await direct();
      const kind = KIND_OF_OP[op.type];
      const cached = readCache(u)[kind];
      if (cached) writeCache(u, { [kind]: stripPending(applyOps(kind, cached, [op])) });
      return { res, pending: false };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  enqueue(u, op);
  return { res: null, pending: true };
}

export async function listWorkouts() {
  if (!isConfigured) return lsRead().workouts.sort(byNewest('updated_at'));
  const list = await cloudList('workouts', async () => check(await supabase.from('workouts').select('*').order('updated_at', { ascending: false })));
  return list.sort(byNewest('updated_at'));
}

export async function getWorkout(id) {
  if (!isConfigured) return lsRead().workouts.find((w) => w.id === id) ?? null;
  const u = await currentUserId();
  const pending = readOutbox(u);
  const queued = [...pending].reverse().find((o) => (o.type === 'saveWorkout' && o.row.id === id) || (o.type === 'deleteWorkout' && o.id === id));
  if (queued?.type === 'deleteWorkout') return null;
  try {
    const w = check(await supabase.from('workouts').select('*').eq('id', id).maybeSingle());
    return queued ? { ...w, ...queued.row, _pending: true } : w;
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    const list = applyOps('workouts', readCache(u).workouts || [], pending);
    const w = list.find((x) => x.id === id);
    if (!w) throw e;
    return w;
  }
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
  const { res, pending } = await cloudWrite({ type: 'saveWorkout', row }, async () => check(await supabase.from('workouts').upsert(row).select().single()));
  return pending ? { ...row, _pending: true } : res;
}

export async function deleteWorkout(id) {
  if (!isConfigured) {
    const d = lsRead();
    d.workouts = d.workouts.filter((w) => w.id !== id);
    lsWrite(d);
    return;
  }
  await cloudWrite({ type: 'deleteWorkout', id }, async () => check(await supabase.from('workouts').delete().eq('id', id)));
}

export async function listSessions(limit = 10) {
  if (!isConfigured) return lsRead().sessions.sort(byNewest('finished_at')).slice(0, limit);
  return (await listAllSessions()).slice().reverse().slice(0, limit);
}

export async function saveSession(s) {
  if (!isConfigured) {
    const d = lsRead();
    const row = { id: s.id || uid(), ...s };
    d.sessions.push(row);
    lsWrite(d);
    return row;
  }
  // O id é criado no aparelho: assim, se o envio repetir, o treino não duplica.
  const row = { id: s.id || uid(), ...s };
  const { pending } = await cloudWrite({ type: 'saveSession', row }, async () => check(await supabase.from('workout_sessions').upsert(row, { onConflict: 'id', ignoreDuplicates: true })));
  return pending ? { ...row, _pending: true } : row;
}

// ---- Corrigir ou apagar um treino já feito ----
export async function getSession(id) {
  return (await listAllSessions()).find((s) => s.id === id) ?? null;
}

/** Recalcula séries e volume a partir dos exercícios (só séries de trabalho de exercícios com carga contam no volume). */
export function sessionTotals(exercises) {
  let sets = 0;
  let volume = 0;
  for (const e of exercises) {
    sets += e.sets.length;
    if (e.kind && e.kind !== 'reps') continue;
    for (const s of e.sets) if (s.type !== 'warmup') volume += toNumber(s.kg) * toNumber(s.reps);
  }
  return { sets_done: sets, volume_kg: Math.round(volume * 10) / 10 };
}

export async function updateSession(s) {
  const row = {
    id: s.id,
    workout_name: s.workout_name,
    started_at: s.started_at,
    finished_at: s.finished_at,
    duration_seconds: s.duration_seconds,
    exercises: s.exercises,
    ...sessionTotals(s.exercises),
  };
  if (!isConfigured) {
    const d = lsRead();
    d.sessions = d.sessions.map((x) => (x.id === row.id ? { ...x, ...row } : x));
    lsWrite(d);
    return row;
  }
  const { id: _id, ...fields } = row; // eslint-disable-line no-unused-vars
  const { pending } = await cloudWrite({ type: 'updateSession', row }, async () => check(await supabase.from('workout_sessions').update(fields).eq('id', row.id)));
  return pending ? { ...row, _pending: true } : row;
}

export async function deleteSession(id) {
  if (!isConfigured) {
    const d = lsRead();
    d.sessions = d.sessions.filter((x) => x.id !== id);
    lsWrite(d);
    return;
  }
  await cloudWrite({ type: 'deleteSession', id }, async () => check(await supabase.from('workout_sessions').delete().eq('id', id)));
}

// Helpers de treino
// Tipo da série: normal (sem campo), aquecimento ou drop-set.
export const newSet = (prev, kind = 'reps') => ({ id: uid(), ...blankSet(kind, prev) });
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
  const list = await cloudList('sessions', async () => check(
    await supabase
      .from('workout_sessions')
      .select('id, workout_id, workout_name, started_at, finished_at, duration_seconds, sets_done, volume_kg, exercises')
      .order('finished_at', { ascending: true })
      .limit(2000)
  ));
  return list.sort((a, b) => a.finished_at.localeCompare(b.finished_at));
}

export const exerciseKey = (name) => (name || '').trim().toLocaleLowerCase('pt-BR');

// 1RM estimado (fórmula de Epley).
export const oneRepMax = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));

// ---- Perfil (nome, altura, meta) ----
// Com Supabase fica nos dados do usuário (não precisa de tabela); na demonstração, no aparelho.
const PROFILE_KEY = 'evolufit-profile';

// Usuário logado: pela rede (dados atualizados) ou, sem internet, pelo que está no aparelho.
async function currentUser() {
  const { data } = await supabase.auth.getUser().catch(() => ({ data: {} }));
  if (data?.user) return data.user;
  return (await supabase.auth.getSession()).data.session?.user ?? null;
}

export async function getProfile() {
  if (!isConfigured) {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch { return {}; }
  }
  const user = await currentUser();
  const m = user?.user_metadata || {};
  return {
    name: m.display_name ?? m.full_name ?? m.name ?? '',
    height_cm: m.height_cm ?? '',
    goal_weight_kg: m.goal_weight_kg ?? '',
    email: user?.email ?? '',
  };
}

export async function saveProfile(p) {
  const clean = { name: p.name?.trim() ?? '', height_cm: p.height_cm ?? '', goal_weight_kg: p.goal_weight_kg ?? '' };
  if (!isConfigured) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
    return clean;
  }
  check(await supabase.auth.updateUser({
    data: { display_name: clean.name, height_cm: clean.height_cm, goal_weight_kg: clean.goal_weight_kg },
  }));
  return clean;
}

// ---- Peso corporal ----
export const MISSING_TABLE = 'MISSING_TABLE';
const tableError = (e) => {
  if (e && (e.code === 'PGRST205' || e.code === '42P01' || /could not find the table/i.test(e.message || ''))) {
    const err = new Error(MISSING_TABLE);
    err.code = MISSING_TABLE;
    return err;
  }
  return e;
};

export async function listWeights() {
  if (!isConfigured) return (lsRead().weights ?? []).sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const list = await cloudList('weights', async () => {
    const { data, error } = await supabase.from('body_weights').select('*').order('measured_on', { ascending: true }).limit(2000);
    if (error) throw tableError(error);
    return data;
  });
  return list.sort((a, b) => a.measured_on.localeCompare(b.measured_on));
}

export async function addWeight(entry) {
  const row = {
    id: uid(),
    measured_on: entry.measured_on,
    weight_kg: toNumber(entry.weight_kg),
    body_fat: entry.body_fat === '' || entry.body_fat == null ? null : toNumber(entry.body_fat),
  };
  if (!isConfigured) {
    const d = lsRead();
    d.weights = [...(d.weights ?? []), row];
    lsWrite(d);
    return row;
  }
  const { res, pending } = await cloudWrite({ type: 'addWeight', row }, async () => {
    const { data, error } = await supabase.from('body_weights').insert(row).select().single();
    if (error) throw tableError(error);
    return data;
  });
  return pending ? { ...row, _pending: true } : res;
}

export async function deleteWeight(id) {
  if (!isConfigured) {
    const d = lsRead();
    d.weights = (d.weights ?? []).filter((w) => w.id !== id);
    lsWrite(d);
    return;
  }
  await cloudWrite({ type: 'deleteWeight', id }, async () => {
    const { error } = await supabase.from('body_weights').delete().eq('id', id);
    if (error) throw tableError(error);
  });
}

export function bmiInfo(weight, heightCm) {
  const h = toNumber(heightCm) / 100;
  if (!weight || !h) return null;
  const v = Math.round((weight / (h * h)) * 10) / 10;
  const label = v < 18.5 ? 'Abaixo do peso' : v < 25 ? 'Peso normal' : v < 30 ? 'Sobrepeso' : 'Obesidade';
  return { value: v, label };
}

// Data local no formato AAAA-MM-DD.
export const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ---- Montar treinos a partir da biblioteca e dos modelos ----
export function exerciseFrom(item, sets = 3, reps = '') {
  return {
    id: uid(),
    name: item.name,
    muscle: item.muscle,
    ...(item.kind && item.kind !== 'reps' ? { kind: item.kind } : {}),
    rest: item.rest ?? 90,
    sets: Array.from({ length: sets }, () =>
      item.kind && item.kind !== 'reps' ? { id: uid(), ...blankSet(item.kind) } : { id: uid(), kg: '', reps: reps === '' ? '' : String(reps) }),
  };
}

// Plano da IA (ou do gerador local) -> treinos do app.
export function workoutsFromPlan(plan, findInLibrary) {
  return plan.treinos.map((t) => ({
    id: uid(),
    name: t.nome,
    exercises: t.exercicios.map((e) => {
      const lib = findInLibrary(e.nome);
      const ex = exerciseFrom(lib ?? { name: e.nome, rest: e.descanso_seg }, e.series, e.reps);
      ex.rest = e.descanso_seg;
      if (e.aquecimento) ex.sets.unshift({ id: uid(), kg: '', reps: '12', type: 'warmup' });
      if (e.drop_na_ultima && ex.sets.length > 1) ex.sets[ex.sets.length - 1].type = 'drop';
      if (e.superserie_com_proximo) ex.superset = true;
      return ex;
    }),
  }));
}

// Pede um plano para a IA. Sem login configurado (modo demonstração), usa o gerador local.
export async function generatePlanAI(answers) {
  if (!isConfigured) {
    const err = new Error('NO_AI');
    err.code = 'NO_AI';
    throw err;
  }
  const { data } = await supabase.auth.getSession();
  const res = await fetch('/api/gerar-treino', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(answers),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || 'A IA está indisponível agora.');
    err.code = json.code || (res.status === 404 ? 'NO_AI' : 'AI_ERROR');
    err.status = res.status;
    throw err;
  }
  return json;
}

export function workoutsFromTemplate(template, findInLibrary) {
  return template.workouts.map((w) => ({
    id: uid(),
    name: w.name,
    exercises: w.items.map(([name, sets, reps]) => exerciseFrom(findInLibrary(name) ?? { name, rest: 90 }, sets, reps)),
  }));
}

// ---- Seus dados (LGPD): baixar e excluir ----
function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function collectData() {
  const [profile, workouts, sessions] = await Promise.all([getProfile(), listWorkouts(), listAllSessions()]);
  const weights = await listWeights().catch(() => []);
  let assinatura = null;
  if (isConfigured) {
    const { data } = await supabase.rpc('meu_plano');
    assinatura = data ?? null;
  }
  return { profile, workouts, sessions, weights, assinatura };
}

/** Baixa um arquivo JSON com tudo o que a conta tem. */
export async function exportDataJSON() {
  const d = await collectData();
  const out = {
    app: 'Evolufit',
    exportado_em: new Date().toISOString(),
    perfil: d.profile,
    assinatura: d.assinatura,
    treinos: d.workouts,
    historico: d.sessions,
    peso_corporal: d.weights,
  };
  download(`evolufit-dados-${todayISO()}.json`, JSON.stringify(out, null, 2), 'application/json');
}

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Baixa o histórico de séries numa planilha (CSV, separado por ponto e vírgula, abre no Excel). */
export async function exportHistoryCSV() {
  const sessions = await listAllSessions();
  const rows = [['data', 'treino', 'exercicio', 'serie', 'tipo', 'carga_kg', 'reps', 'segundos', 'minutos', 'distancia_km', 'rpe']];
  for (const s of sessions) {
    const date = (s.finished_at || '').slice(0, 10);
    for (const ex of s.exercises || []) {
      (ex.sets || []).forEach((set, i) => {
        rows.push([date, s.workout_name, ex.name, i + 1, set.type || 'normal', set.kg, set.reps, set.secs, set.min, set.km, set.rpe]);
      });
    }
  }
  const text = '\uFEFF' + rows.map((r) => r.map(csvCell).join(';')).join('\n');
  download(`evolufit-historico-${todayISO()}.csv`, text, 'text/csv;charset=utf-8');
}

/** Exclui a conta e todos os dados. Na demonstração, limpa o aparelho. */
export async function deleteAccount() {
  if (!isConfigured) {
    Object.keys(localStorage).filter((k) => k.startsWith('evolufit')).forEach((k) => localStorage.removeItem(k));
    return;
  }
  const { data, error } = await supabase.functions.invoke('conta', { body: { action: 'excluir', confirmar: 'EXCLUIR' } });
  if (error) {
    let msg = 'Não foi possível excluir a conta agora. Tente de novo.';
    try { msg = (await error.context.json()).error || msg; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  if (!data?.ok) throw new Error('Não foi possível excluir a conta agora. Tente de novo.');
  Object.keys(localStorage).filter((k) => k.startsWith('evolufit')).forEach((k) => localStorage.removeItem(k));
  await supabase.auth.signOut().catch(() => {});
}

// ---- Primeiros passos ----
const ONBOARD_KEY = 'evolufit-onboarded';

export async function isOnboarded() {
  if (!isConfigured) return localStorage.getItem(ONBOARD_KEY) === '1';
  const user = await currentUser();
  return !!user?.user_metadata?.onboarded;
}

export async function setOnboarded() {
  if (!isConfigured) { localStorage.setItem(ONBOARD_KEY, '1'); return; }
  await supabase.auth.updateUser({ data: { onboarded: true } });
}
