// Manda uma notificação de teste para o aparelho de quem está logado.
import * as webpush from 'web-push';
import { supabaseConfig, server, vapidKeys, useKeys } from '../lib/push.mjs';

const json = (status, data) => Response.json(data, { status });

export default async (req) => {
  const { url, key } = supabaseConfig();
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Entre na sua conta.' });
  const db = server();
  if (!db) return json(503, { error: 'As notificações ainda não estão ligadas no servidor.' });

  let endpoint;
  try {
    ({ endpoint } = await req.json());
  } catch {
    return json(400, { error: 'Pedido inválido.' });
  }
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return json(400, { error: 'Pedido inválido.' });

  // Lê a inscrição com o login da própria pessoa: ela só enxerga as dela.
  const r = await fetch(`${url}/rest/v1/push_subscriptions?select=endpoint,p256dh,auth&endpoint=eq.${encodeURIComponent(endpoint)}`, {
    headers: { apikey: key, authorization: `Bearer ${token}` },
  });
  if (r.status === 401) return json(401, { error: 'Entre na sua conta.' });
  if (!r.ok) return json(502, { error: 'Não consegui ler o lembrete.' });
  const [sub] = await r.json();
  if (!sub) return json(404, { error: 'Salve o lembrete antes de testar.' });

  try {
    useKeys(await vapidKeys(db));
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ title: 'Lembrete ligado', body: 'É assim que o Evolufit vai te chamar para treinar.', url: '/app/perfil' }),
      { TTL: 600, urgency: 'high' }
    );
  } catch (err) {
    return json(502, { error: 'O aparelho não aceitou a notificação. Desligue e ligue o lembrete de novo.' });
  }
  return json(200, { ok: true });
};

export const config = {
  path: '/api/lembrete-teste',
  method: 'POST',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
