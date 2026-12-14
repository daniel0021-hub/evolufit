// Partes comuns das funções de lembrete.
import * as webpush from 'web-push';

const SUBJECT = 'https://evolufit-treinos.netlify.app';

// Endereço e chave pública do Supabase (os mesmos que o app usa no navegador).
export function supabaseConfig() {
  return {
    url: Netlify.env.get('VITE_SUPABASE_URL') || 'https://qmxcqvpccynavambhpmj.supabase.co',
    key: Netlify.env.get('VITE_SUPABASE_ANON_KEY') || 'sb_publishable_aaVjK2m9hgpincyZwRRcuQ_geSJx4kR',
  };
}

// Acesso de servidor ao Supabase: a chave secreta fica só na Netlify (SUPABASE_SERVICE_ROLE_KEY).
export function server() {
  const secret = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret) return null;
  const { url } = supabaseConfig();
  const headers = { apikey: secret, 'content-type': 'application/json' };
  if (secret.split('.').length === 3) headers.authorization = `Bearer ${secret}`; // chave antiga (JWT)
  return (path, init = {}) => fetch(`${url}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
}

// Chaves das notificações: criadas na primeira vez e guardadas no Supabase (tabela app_config).
export async function vapidKeys(db) {
  const read = async () => {
    const r = await db('/rest/v1/app_config?select=key,value&key=in.(vapid_public,vapid_private)');
    if (!r.ok) throw new Error(`app_config ${r.status}`);
    const rows = await r.json();
    const get = (k) => rows.find((x) => x.key === k)?.value;
    return get('vapid_public') && get('vapid_private') ? { publicKey: get('vapid_public'), privateKey: get('vapid_private') } : null;
  };
  let keys = await read();
  if (!keys) {
    const k = webpush.generateVAPIDKeys();
    await db('/rest/v1/app_config', {
      method: 'POST',
      headers: { prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify([{ key: 'vapid_public', value: k.publicKey }, { key: 'vapid_private', value: k.privateKey }]),
    });
    keys = await read();
    if (!keys) throw new Error('não consegui guardar as chaves');
  }
  return keys;
}

export function useKeys(keys) {
  webpush.setVapidDetails(SUBJECT, keys.publicKey, keys.privateKey);
}
