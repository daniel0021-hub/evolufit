// Evolufit: excluir a própria conta (LGPD).
// Chamada pelo app, com o login da pessoa: { action: 'excluir', confirmar: 'EXCLUIR' }
// Cancela a assinatura no Stripe (se houver), apaga as fotos e apaga o usuário.
// Treinos, histórico, peso, lembretes e assinatura saem juntos (on delete cascade).
import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';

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

const BUCKET = 'exercise-photos';

async function removePhotos(userId: string) {
  for (let i = 0; i < 50; i++) {
    const { data, error } = await db.storage.from(BUCKET).list(userId, { limit: 100 });
    if (error || !data?.length) return;
    const paths = data.map((f) => `${userId}/${f.name}`);
    const { error: rmErr } = await db.storage.from(BUCKET).remove(paths);
    if (rmErr) throw rmErr;
  }
}

async function cancelStripe(row: { stripe_subscription_id?: string | null; status?: string | null } | null) {
  if (!row?.stripe_subscription_id) return;
  if (!['active', 'trialing', 'past_due', 'unpaid', 'incomplete'].includes(row.status || '')) return;
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new Error('stripe não configurado, assinatura ativa');
  const stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
  try {
    await stripe.subscriptions.cancel(row.stripe_subscription_id);
  } catch (err) {
    // Já cancelada no Stripe: segue.
    if (!String((err as Error).message).toLowerCase().includes('no such subscription')) throw err;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'método não permitido' });
  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await db.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json(401, { error: 'Faça login de novo para excluir a conta.' });

    const body = await req.json().catch(() => ({}));
    if (body.action !== 'excluir') return json(400, { error: 'ação desconhecida' });
    if (body.confirmar !== 'EXCLUIR') return json(400, { error: 'Digite EXCLUIR para confirmar.' });

    const { data: row } = await db.from('subscriptions').select('stripe_subscription_id, status').eq('user_id', user.id).maybeSingle();
    await cancelStripe(row);
    await removePhotos(user.id);
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json(200, { ok: true });
  } catch (err) {
    console.log('erro excluir conta', (err as Error).message);
    return json(500, { error: 'Não foi possível excluir a conta agora. Tente de novo em alguns minutos.' });
  }
});
