// Modo sem internet: guarda uma cópia dos dados da conta no aparelho e uma fila
// de alterações que ainda não chegaram à nuvem. Quando a internet volta, a fila é enviada.
import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const cacheKey = (u) => `evolufit-cache-${u}`;
const outboxKey = (u) => `evolufit-outbox-${u}`;

export async function currentUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession(); // lê do aparelho, não usa a rede
  return data.session?.user?.id ?? null;
}

/** Erro de conexão (sem internet, sinal fraco, servidor fora do ar), e não erro de regra. */
export function isNetworkError(e) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = `${e?.message || ''} ${e?.details || ''} ${e?.name || ''} ${e || ''}`;
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|err_internet|err_network|timed? ?out|abort|AuthRetryableFetchError/i.test(msg);
}

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* aparelho sem espaço: segue sem cópia */ }
}

// ---- Cópia dos dados ----
export function readCache(u) {
  return readJSON(cacheKey(u), {});
}
export function writeCache(u, patch) {
  if (!u) return;
  writeJSON(cacheKey(u), { ...readCache(u), ...patch });
}

// ---- Fila de alterações ----
export function readOutbox(u) {
  return u ? readJSON(outboxKey(u), []) : [];
}
function writeOutbox(u, ops) {
  if (ops.length) writeJSON(outboxKey(u), ops);
  else localStorage.removeItem(outboxKey(u));
  emit();
}

/** Coloca uma alteração na fila. Salvamentos seguidos do mesmo treino viram um só. */
export function enqueue(u, op) {
  let ops = readOutbox(u);
  if (op.type === 'saveWorkout' || op.type === 'deleteWorkout') {
    const id = op.type === 'saveWorkout' ? op.row.id : op.id;
    ops = ops.filter((o) => !(o.type === 'saveWorkout' && o.row.id === id));
  }
  if (op.type === 'updateSession' || op.type === 'deleteSession') {
    const id = op.type === 'updateSession' ? op.row.id : op.id;
    ops = ops.filter((o) => !(o.type === 'updateSession' && o.row.id === id));
  }
  ops.push({ ...op, at: Date.now() });
  writeOutbox(u, ops);
}

/** Aplica a fila sobre uma lista vinda da nuvem ou da cópia (para a tela mostrar o que ainda vai subir). */
export function applyOps(kind, list, ops) {
  let out = [...(list || [])];
  for (const o of ops) {
    if (kind === 'workouts') {
      if (o.type === 'saveWorkout') {
        const i = out.findIndex((w) => w.id === o.row.id);
        if (i >= 0) out[i] = { ...out[i], ...o.row, _pending: true };
        else out.push({ created_at: o.row.updated_at, ...o.row, _pending: true });
      } else if (o.type === 'deleteWorkout') out = out.filter((w) => w.id !== o.id);
    } else if (kind === 'sessions') {
      if (o.type === 'saveSession' && !out.some((s) => s.id === o.row.id)) out.push({ ...o.row, _pending: true });
      else if (o.type === 'updateSession') {
        const i = out.findIndex((x) => x.id === o.row.id);
        if (i >= 0) out[i] = { ...out[i], ...o.row, _pending: true };
      } else if (o.type === 'deleteSession') out = out.filter((x) => x.id !== o.id);
    } else if (kind === 'weights') {
      if (o.type === 'addWeight' && !out.some((w) => w.id === o.row.id)) out.push({ ...o.row, _pending: true });
      else if (o.type === 'deleteWeight') out = out.filter((w) => w.id !== o.id);
    }
  }
  return out;
}

// ---- Envio da fila ----
let running = null;
let failed = 0;

/** Envia a fila, na ordem. Para no primeiro erro de conexão; descarta alterações recusadas pela nuvem. */
export function flushOutbox(runOp) {
  if (running) return running;
  running = (async () => {
    const u = await currentUserId();
    if (!u) return;
    let ops = readOutbox(u);
    if (!ops.length) return;
    state.syncing = true;
    emit();
    while (ops.length) {
      try {
        await runOp(ops[0]);
      } catch (e) {
        if (isNetworkError(e)) break;
        // Recusada (ex.: limite do plano grátis). Tira da fila para não travar o resto.
        console.warn('alteração recusada pela nuvem', ops[0].type, e?.message);
        failed += 1;
      }
      ops = readOutbox(u).filter((o) => o.at !== ops[0].at || o.type !== ops[0].type);
      writeOutbox(u, ops);
    }
  })().finally(() => {
    running = null;
    state.syncing = false;
    emit();
  });
  return running;
}

// ---- Situação para a tela ----
const state = { syncing: false };
const listeners = new Set();
let lastUser = null;

function emit() {
  listeners.forEach((fn) => fn());
}

export function setSyncUser(u) {
  lastUser = u;
  emit();
}

export function syncStatus() {
  return {
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
    pending: readOutbox(lastUser).length,
    syncing: state.syncing,
    failed,
  };
}

export function useSyncStatus() {
  const [s, setS] = useState(syncStatus);
  useEffect(() => {
    const update = () => setS(syncStatus());
    listeners.add(update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      listeners.delete(update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return s;
}

export function clearFailed() {
  failed = 0;
  emit();
}
