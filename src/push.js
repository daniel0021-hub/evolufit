// Lembrete de treino por notificação (Web Push). A inscrição fica em supabase/003_lembretes.sql.
import { supabase, isConfigured } from './supabase.js';


export const DAYS = [
  { n: 1, label: 'Seg' }, { n: 2, label: 'Ter' }, { n: 3, label: 'Qua' }, { n: 4, label: 'Qui' },
  { n: 5, label: 'Sex' }, { n: 6, label: 'Sáb' }, { n: 7, label: 'Dom' },
];

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

// O que impede o lembrete neste aparelho, se houver algo.
export function pushBlocker() {
  if (!isConfigured) return 'demo';
  if (isIOS() && !isStandalone()) return 'ios-browser';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return null;
}

function keyBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('/sw.js'));
  return navigator.serviceWorker.ready.then(() => reg);
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

// Lembrete salvo para este aparelho, ou null.
export async function loadReminder() {
  if (pushBlocker()) return null;
  const sub = await currentSubscription();
  if (!sub) return null;
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('remind_time, days, enabled')
    .eq('endpoint', sub.endpoint)
    .maybeSingle();
  if (error) throw error;
  return data ? { time: data.remind_time.slice(0, 5), days: data.days, enabled: data.enabled } : null;
}

// Pede a permissão e inscreve este aparelho para receber notificações do servidor.
async function ensureSubscription() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    const e = new Error('Permita as notificações para receber o aviso.');
    e.code = 'DENIED';
    throw e;
  }
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { data: publicKey, error: keyError } = await supabase.rpc('vapid_publica');
    if (keyError || !publicKey) {
      const e = new Error('As notificações ainda não estão prontas no servidor. Tente de novo em alguns minutos.');
      e.code = 'SERVER';
      throw e;
    }
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  }
  return sub;
}

export async function saveReminder({ time, days, enabled = true }) {
  const sub = await ensureSubscription();
  const j = sub.toJSON();
  const { error } = await supabase.rpc('salvar_lembrete', {
    p_endpoint: j.endpoint,
    p_p256dh: j.keys.p256dh,
    p_auth: j.keys.auth,
    p_time: time,
    p_days: days,
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
    p_enabled: enabled,
  });
  if (error) throw error;
}

export async function turnOffReminder() {
  const sub = await currentSubscription();
  if (!sub) return;
  // A inscrição do aparelho continua: ela também leva o aviso de fim do descanso.
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
}

export async function testReminder() {
  const sub = await currentSubscription();
  const { error } = await supabase.functions.invoke('lembretes', { body: { endpoint: sub?.endpoint } });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || 'Não consegui enviar o teste.');
  }
}

// ---- Aviso de fim do descanso (chega mesmo com a tela bloqueada) ----

// 'on' (pronto), 'off' (dá para ligar) ou o motivo de não funcionar neste aparelho.
export async function restPushState() {
  const b = pushBlocker();
  if (b) return b;
  if (Notification.permission !== 'granted') return 'off';
  return (await currentSubscription().catch(() => null)) ? 'on' : 'off';
}

export async function enableRestPush() {
  await ensureSubscription();
}

// Agenda no servidor o aviso para quando o descanso acabar. Falhas não atrapalham o treino.
export async function scheduleRest(endsAtMs) {
  try {
    if (pushBlocker() || Notification.permission !== 'granted') return false;
    const sub = await currentSubscription();
    if (!sub) return false;
    const j = sub.toJSON();
    const { error } = await supabase.rpc('agendar_descanso', {
      p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ends_at: new Date(endsAtMs).toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function cancelRest() {
  try {
    if (pushBlocker()) return;
    const sub = await currentSubscription();
    if (sub) await supabase.rpc('cancelar_descanso', { p_endpoint: sub.endpoint });
  } catch {
    /* sem internet: o aviso pode chegar mesmo assim */
  }
}
