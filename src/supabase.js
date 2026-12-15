import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);
export const appleEnabled = import.meta.env.VITE_APPLE_ENABLED === 'true';

export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

const MESSAGES = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Confirme seu e-mail antes de entrar. Veja sua caixa de entrada.',
  'User already registered': 'Já existe uma conta com esse e-mail. Tente entrar.',
  'Password should be at least 6 characters.': 'A senha precisa ter pelo menos 8 caracteres.',
  LIMITE_PLANO_GRATIS: 'No plano grátis você pode ter até 3 treinos. Apague um ou assine o Pro para ter treinos ilimitados.',
};

export function traduzErro(error) {
  if (!error) return '';
  const msg = error.message || String(error);
  if (MESSAGES[msg]) return MESSAGES[msg];
  if (/rate limit/i.test(msg)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (/provider is not enabled/i.test(msg)) return 'Esse tipo de login ainda não está ativado.';
  return 'Algo deu errado. Tente de novo.';
}
