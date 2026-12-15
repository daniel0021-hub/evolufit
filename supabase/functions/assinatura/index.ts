// Evolufit: assinatura do Pro pelo Stripe.
// - Chamada pelo app (com o login da pessoa):
//     { action: 'checkout', plan: 'monthly' | 'yearly' }  -> link da página de pagamento do Stripe
//     { action: 'portal' }                                 -> link para gerenciar ou cancelar a assinatura
//     { action: 'sync', session_id }                       -> confere um pagamento que acabou de ser feito
// - Chamada pelo Stripe (webhook, com o cabeçalho stripe-signature): mantém o plano em dia.
// Segredos (Supabase > Edge Functions > Secrets): STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET.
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

const SITE = 'https://evolufit-treinos.netlify.app';
const ORIGINS = [SITE, 'http://localhost:5173', 'http://localhost:4173'];

const PRICES = {
  monthly: { lookup: 'evolufit_pro_mensal', amount: 1490, interval: 'month' as const, name: 'Evolufit Pro · mensal' },
  yearly: { lookup: 'evolufit_pro_anual', amount: 11990, interval: 'year' as const, name: 'Evolufit Pro · anual' },
};

function stripeClient() {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) return null;
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}

// Preço do plano: procura pelo nome interno e cria na primeira vez.
async function priceId(stripe: Stripe, plan: keyof typeof PRICES) {
  const p = PRICES[plan];
  const found = await stripe.prices.list({ lookup_keys: [p.lookup], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const product = await stripe.products.create({ name: p.name, metadata: { app: 'evolufit' } });
  const price = await stripe.prices.create({
    product: product.id, currency: 'brl', unit_amount: p.amount, recurring: { interval: p.interval }, lookup_key: p.lookup,
  });
  return price.id;
}

// Copia o estado da assinatura do Stripe para o banco.
async function syncSubscription(sub: Stripe.Subscription, userId?: string) {
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  let uid = userId || sub.metadata?.user_id;
  if (!uid) {
    const { data } = await db.from('subscriptions').select('user_id').eq('stripe_customer_id', customer).maybeSingle();
    uid = data?.user_id;
  }
  if (!uid) { console.log('assinatura sem usuário', sub.id); return; }
  const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
  const end = (sub as unknown as { current_period_end?: number }).current_period_end ?? item?.current_period_end;
  const { error } = await db.from('subscriptions').upsert({
    user_id: uid,
    status: sub.status,
    plan: item?.price?.recurring?.interval === 'year' ? 'yearly' : 'monthly',
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    stripe_customer_id: customer,
    stripe_subscription_id: sub.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

async function webhook(req: Request, stripe: Stripe) {
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!secret) return json(503, { error: 'webhook não configurado' });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body, req.headers.get('stripe-signature')!, secret, undefined, Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return json(400, { error: 'assinatura do webhook inválida' });
  }
  if (event.type === 'checkout.session.completed') {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.mode === 'subscription' && s.subscription) {
      const sub = await stripe.subscriptions.retrieve(String(s.subscription));
      await syncSubscription(sub, s.client_reference_id || s.metadata?.user_id);
    }
  } else if (event.type.startsWith('customer.subscription.')) {
    await syncSubscription(event.data.object as Stripe.Subscription);
  }
  return json(200, { received: true });
}

async function portalUrl(stripe: Stripe, customer: string, returnUrl: string) {
  try {
    return (await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl, locale: 'pt-BR' })).url;
  } catch (err) {
    // Primeira vez: o portal ainda não tem configuração. Cria uma simples e tenta de novo.
    if (!String((err as Error).message).toLowerCase().includes('configuration')) throw err;
    const conf = await stripe.billingPortal.configurations.create({
      business_profile: { headline: 'Evolufit Pro' },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: 'at_period_end' },
      },
    });
    return (await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl, configuration: conf.id, locale: 'pt-BR' })).url;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'método não permitido' });
  const stripe = stripeClient();
  if (!stripe) return json(503, { error: 'pagamentos_nao_configurados' });

  try {
    if (req.headers.get('stripe-signature')) return await webhook(req, stripe);

    // Pedido do app: confere o login.
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await db.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json(401, { error: 'faça login de novo' });

    const body = await req.json().catch(() => ({}));
    const origin = ORIGINS.includes(req.headers.get('origin') || '') ? req.headers.get('origin')! : SITE;
    const { data: row } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();

    if (body.action === 'sync') {
      if (!body.session_id) return json(400, { error: 'sessão faltando' });
      const s = await stripe.checkout.sessions.retrieve(String(body.session_id));
      if ((s.client_reference_id || s.metadata?.user_id) !== user.id) return json(403, { error: 'pagamento de outra conta' });
      if (s.subscription) await syncSubscription(await stripe.subscriptions.retrieve(String(s.subscription)), user.id);
      return json(200, { ok: true });
    }

    if (body.action === 'portal') {
      if (!row?.stripe_customer_id) return json(400, { error: 'Você ainda não tem assinatura.' });
      return json(200, { url: await portalUrl(stripe, row.stripe_customer_id, `${origin}/app/pro`) });
    }

    if (body.action === 'checkout') {
      const plan = body.plan === 'yearly' ? 'yearly' : 'monthly';
      // Já assina: manda para o portal em vez de cobrar duas vezes.
      if (row?.stripe_customer_id && ['active', 'trialing', 'past_due'].includes(row.status)) {
        return json(200, { url: await portalUrl(stripe, row.stripe_customer_id, `${origin}/app/pro`) });
      }
      let customer = row?.stripe_customer_id as string | undefined;
      if (!customer) {
        const c = await stripe.customers.create({ email: user.email, metadata: { user_id: user.id } });
        customer = c.id;
        await db.from('subscriptions').upsert({ user_id: user.id, stripe_customer_id: customer, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      }
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        client_reference_id: user.id,
        metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id } },
        line_items: [{ price: await priceId(stripe, plan), quantity: 1 }],
        allow_promotion_codes: true,
        locale: 'pt-BR',
        success_url: `${origin}/app/pro?status=sucesso&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/app/pro?status=cancelado`,
      });
      return json(200, { url: session.url });
    }

    return json(400, { error: 'ação desconhecida' });
  } catch (err) {
    console.log('erro assinatura', (err as Error).message);
    return json(500, { error: 'Não foi possível falar com o sistema de pagamento. Tente de novo.' });
  }
});
