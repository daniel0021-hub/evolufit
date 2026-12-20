// Evolufit: lembrete de treino por notificação.
// - Chamada pelo agendador do banco (pg_cron) a cada 5 minutos, com a senha interna (x-cron-token):
//   envia o lembrete para quem chegou no horário e ainda não treinou no dia.
// - Chamada pelo agendador a cada 5 segundos com {"tipo":"descanso"} quando há fim de descanso vencido.
// - Chamada pelo app com o login da pessoa: envia uma notificação de teste para o aparelho dela.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'content-type': 'application/json' } });

type Sub = { endpoint: string; p256dh: string; auth: string };

async function readConfig(keys: string[]): Promise<Record<string, string>> {
  const { data, error } = await db.from('app_config').select('key, value').in('key', keys);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}

// Chaves das notificações: criadas na primeira vez e guardadas no banco.
async function useVapid() {
  let c = await readConfig(['vapid_public', 'vapid_private']);
  if (!c.vapid_public || !c.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    await db.from('app_config').upsert(
      [{ key: 'vapid_public', value: k.publicKey }, { key: 'vapid_private', value: k.privateKey }],
      { onConflict: 'key', ignoreDuplicates: true },
    );
    c = await readConfig(['vapid_public', 'vapid_private']);
  }
  webpush.setVapidDetails('https://evolufit-treinos.netlify.app', c.vapid_public, c.vapid_private);
}

async function send(sub: Sub, payload: Record<string, string>, ttl = 3600, table = 'push_subscriptions') {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: ttl, urgency: 'high' },
    );
    return 'ok';
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) {
      // Aparelho não aceita mais (app removido ou permissão retirada): apaga a inscrição.
      await db.from(table).delete().eq('endpoint', sub.endpoint);
      return 'gone';
    }
    console.log('falha ao enviar', code ?? (err as Error).message);
    return 'fail';
  }
}

async function runDue() {
  await useVapid();
  const { data: due, error } = await db.rpc('lembretes_devidos');
  if (error) throw error;
  const results = await Promise.all((due ?? []).map((d: { sub_endpoint: string; sub_p256dh: string; sub_auth: string; nome: string | null }) => {
    const first = (d.nome ?? '').trim().split(/\s+/)[0];
    return send({ endpoint: d.sub_endpoint, p256dh: d.sub_p256dh, auth: d.sub_auth }, {
      title: first ? `Bora treinar, ${first}?` : 'Hora de treinar',
      body: 'Seu treino de hoje está te esperando. Mantenha a sequência.',
      url: '/app',
    });
  }));
  const sent = results.filter((r) => r === 'ok').length;
  if (results.length) console.log(`lembretes: ${sent}/${results.length} enviados`);
  return json(200, { due: results.length, sent });
}

// Fim do descanso: o banco chama a cada 5 segundos quando há aviso vencido.
async function runRest() {
  const { data: due, error } = await db.rpc('descansos_devidos');
  if (error) throw error;
  if (!due?.length) return json(200, { due: 0, sent: 0 });
  await useVapid();
  const results = await Promise.all(due.map((d: Sub) =>
    send(d, { title: 'Descanso acabou', body: 'Bora para a próxima série!', url: '', tag: 'evolufit-descanso' }, 60, 'rest_timers'),
  ));
  const sent = results.filter((r) => r === 'ok').length;
  console.log(`descanso: ${sent}/${results.length} enviados`);
  return json(200, { due: results.length, sent });
}

async function runTest(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!u?.user) return json(401, { error: 'Entre na sua conta.' });

  let endpoint: unknown;
  try {
    ({ endpoint } = await req.json());
  } catch {
    return json(400, { error: 'Pedido inválido.' });
  }
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return json(400, { error: 'Pedido inválido.' });

  const { data: sub } = await db
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('endpoint', endpoint)
    .eq('user_id', u.user.id)
    .maybeSingle();
  if (!sub) return json(404, { error: 'Salve o lembrete antes de testar.' });

  await useVapid();
  const r = await send(sub, { title: 'Lembrete ligado', body: 'É assim que o Evolufit vai te chamar para treinar.', url: '/app/perfil' }, 600);
  if (r !== 'ok') return json(502, { error: 'O aparelho não aceitou a notificação. Desligue e ligue o lembrete de novo.' });
  return json(200, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  try {
    const cronToken = req.headers.get('x-cron-token');
    if (cronToken) {
      const { cron_token } = await readConfig(['cron_token']);
      if (!cron_token || cronToken !== cron_token) return json(401, { error: 'acesso negado' });
      const body = await req.json().catch(() => ({}));
      return body?.tipo === 'descanso' ? await runRest() : await runDue();
    }
    return await runTest(req);
  } catch (e) {
    console.log('erro', (e as Error).message);
    return json(500, { error: 'Algo deu errado. Tente de novo.' });
  }
});
