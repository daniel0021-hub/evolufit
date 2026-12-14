// Chave pública das notificações, para o app inscrever o aparelho.
import { server, vapidKeys } from '../lib/push.mjs';

export default async () => {
  const db = server();
  if (!db) return Response.json({ error: 'As notificações ainda não estão ligadas no servidor.', code: 'NO_SERVER' }, { status: 503 });
  try {
    const { publicKey } = await vapidKeys(db);
    return Response.json({ publicKey }, { headers: { 'cache-control': 'public, max-age=3600' } });
  } catch (e) {
    console.log('vapid:', e.message);
    return Response.json({ error: 'As notificações ainda não estão prontas. Tente mais tarde.' }, { status: 502 });
  }
};

export const config = { path: '/api/vapid', method: 'GET' };
