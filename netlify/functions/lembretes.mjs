// Envia o lembrete de treino. Roda sozinha a cada 5 minutos (só no site publicado).
import * as webpush from 'web-push';
import { server, vapidKeys, useKeys } from '../lib/push.mjs';

export default async () => {
  const db = server();
  if (!db) {
    console.log('lembretes: falta SUPABASE_SERVICE_ROLE_KEY na Netlify');
    return;
  }
  const res = await db('/rest/v1/rpc/lembretes_devidos', { method: 'POST', body: '{}' });
  if (!res.ok) {
    console.log('lembretes: erro ao buscar', res.status, (await res.text()).slice(0, 200));
    return;
  }
  const due = await res.json();
  if (!due.length) return;
  useKeys(await vapidKeys(db));

  let sent = 0;
  await Promise.all(due.map(async (d) => {
    const first = (d.nome || '').trim().split(/\s+/)[0];
    const payload = JSON.stringify({
      title: first ? `Bora treinar, ${first}?` : 'Hora de treinar',
      body: 'Seu treino de hoje está te esperando. Mantenha a sequência.',
      url: '/app',
    });
    try {
      await webpush.sendNotification({ endpoint: d.sub_endpoint, keys: { p256dh: d.sub_p256dh, auth: d.sub_auth } }, payload, { TTL: 3600, urgency: 'high' });
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        // Aparelho não aceita mais (app removido ou permissão retirada): apaga a inscrição.
        await db(`/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(d.sub_endpoint)}`, { method: 'DELETE' });
      } else {
        console.log('lembretes: falha ao enviar', err.statusCode || err.message);
      }
    }
  }));
  console.log(`lembretes: ${sent}/${due.length} enviados`);
};

export const config = { schedule: '*/5 * * * *' };
