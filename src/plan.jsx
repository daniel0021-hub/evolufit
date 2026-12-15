// Plano da pessoa (grátis ou Pro), teste grátis e assinatura pelo Stripe.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase, isConfigured } from './supabase.js';

export const PRICES = {
  yearly: { id: 'yearly', label: 'Anual', price: 'R$ 119,90', per: 'por ano', monthly: 'R$ 9,99 por mês', save: 'Economize 33%' },
  monthly: { id: 'monthly', label: 'Mensal', price: 'R$ 14,90', per: 'por mês', monthly: 'R$ 14,90 por mês', save: '' },
};
export const FREE_WORKOUTS = 3;

// O que o Pro libera (usado na tela de planos e nos cadeados).
export const FEATURES = {
  treinos: { title: 'Treinos ilimitados', desc: `No plano grátis você pode ter até ${FREE_WORKOUTS} treinos salvos.` },
  ia: { title: 'IA que monta o seu treino', desc: 'Responda algumas perguntas e receba um treino pronto, do seu jeito.' },
  graficos: { title: 'Gráficos e recordes', desc: 'Evolução de carga, 1RM e volume de cada exercício, com todos os seus recordes.' },
  musculos: { title: 'Mapa de músculos', desc: 'Veja quais músculos você treinou e quantas séries cada um recebeu.' },
  resumo: { title: 'Resumo do mês', desc: 'Treinos, recordes e músculos do mês, comparando com o mês anterior.' },
  lembrete: { title: 'Lembrete de treino', desc: 'Uma notificação no celular no dia e hora que você escolher.' },
  fotos: { title: 'Fotos nos exercícios', desc: 'Tire uma foto do aparelho ou da posição para lembrar como fazer.' },
};

// Modo demonstração: o plano fica no aparelho (para testar as telas).
const DEMO_KEY = 'evolufit-plano-demo';
function demoPlan() {
  const v = localStorage.getItem(DEMO_KEY) || 'pro';
  if (v === 'free') return { pro: false };
  if (v === 'trial') return { pro: true, trial_ends_at: new Date(Date.now() + 5 * 864e5).toISOString() };
  return { pro: true, founder: true };
}

const PlanContext = createContext({ plan: null, loading: true, refresh: () => {} });
export const usePlan = () => useContext(PlanContext);

export function PlanProvider({ session, children }) {
  const [plan, setPlan] = useState(isConfigured ? null : demoPlan());
  const [loading, setLoading] = useState(isConfigured);
  const userId = session?.user?.id;

  const refresh = useCallback(async () => {
    if (!isConfigured) { setPlan(demoPlan()); return demoPlan(); }
    if (!userId) { setPlan(null); setLoading(false); return null; }
    const { data, error } = await supabase.rpc('meu_plano');
    // Se a consulta falhar (sem internet), não bloqueia nada.
    const p = error ? { pro: true, offline: true } : data;
    setPlan(p);
    setLoading(false);
    return p;
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  return <PlanContext.Provider value={{ plan, loading, refresh }}>{children}</PlanContext.Provider>;
}

/** Situação do plano em palavras simples. */
export function planState(plan) {
  if (!plan) return { kind: 'loading', pro: true };
  const now = Date.now();
  const trialEnd = plan.trial_ends_at ? new Date(plan.trial_ends_at).getTime() : 0;
  const paying = ['active', 'trialing', 'past_due'].includes(plan.status);
  if (plan.founder) return { kind: 'founder', pro: true };
  if (paying && plan.pro) return { kind: 'paid', pro: true, cancel: plan.cancel_at_period_end, end: plan.current_period_end, plan: plan.plan, pastDue: plan.status === 'past_due' };
  if (trialEnd > now) return { kind: 'trial', pro: true, daysLeft: Math.max(1, Math.ceil((trialEnd - now) / 864e5)), end: plan.trial_ends_at };
  if (plan.pro) return { kind: 'pro', pro: true };
  return { kind: 'free', pro: false, trialEnded: trialEnd > 0 && trialEnd <= now, hadPaid: plan.status === 'canceled' };
}

async function callBilling(body) {
  if (!isConfigured) throw new Error('No modo demonstração não há pagamento.');
  const { data, error } = await supabase.functions.invoke('assinatura', { body });
  if (error) {
    let msg = '';
    try { msg = (await error.context?.json())?.error || ''; } catch { /* sem corpo */ }
    if (msg === 'pagamentos_nao_configurados') throw new Error('As assinaturas estão quase prontas. Volte daqui a pouco para assinar.');
    throw new Error(msg || 'Não foi possível abrir o pagamento. Tente de novo.');
  }
  return data;
}

export async function startCheckout(planId) {
  const data = await callBilling({ action: 'checkout', plan: planId });
  if (data?.url) window.location.assign(data.url);
}
export async function openPortal() {
  const data = await callBilling({ action: 'portal' });
  if (data?.url) window.location.assign(data.url);
}
export const confirmCheckout = (sessionId) => callBilling({ action: 'sync', session_id: sessionId });
