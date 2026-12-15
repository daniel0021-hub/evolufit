-- Evolufit: plano Pro (assinatura pelo Stripe) e teste grátis de 7 dias.
-- Quem paga é marcado pela função "stripe-webhook" (supabase/functions/stripe-webhook).

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  founder boolean not null default false,          -- contas antigas: Pro grátis para sempre
  trial_ends_at timestamptz,                        -- fim do teste grátis
  status text,                                      -- status no Stripe: active, trialing, past_due, canceled...
  plan text,                                        -- monthly | yearly
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists subs_read_own on public.subscriptions;
create policy subs_read_own on public.subscriptions for select using (user_id = auth.uid());
-- Ninguém escreve pelo app: só as funções abaixo e o webhook (service_role).

-- Contas que já existiam ganham o Pro de fundador.
insert into public.subscriptions (user_id, founder)
select id, true from auth.users
on conflict (user_id) do nothing;

-- A pessoa tem o Pro agora?
create or replace function public.is_pro(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select s.founder
      or (s.trial_ends_at is not null and s.trial_ends_at > now())
      or (s.status in ('active', 'trialing', 'past_due') and (s.current_period_end is null or s.current_period_end > now() - interval '3 days'))
    from subscriptions s where s.user_id = p_user
  ), false);
$$;
revoke execute on function public.is_pro(uuid) from public, anon, authenticated;
grant execute on function public.is_pro(uuid) to service_role;

-- Plano de quem está logado. Na primeira vez, começa o teste grátis de 7 dias.
create or replace function public.meu_plano()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s subscriptions;
begin
  if uid is null then raise exception 'login necessário'; end if;
  insert into subscriptions (user_id, trial_ends_at) values (uid, now() + interval '7 days')
  on conflict (user_id) do nothing;
  select * into s from subscriptions where user_id = uid;
  return jsonb_build_object(
    'pro', is_pro(uid),
    'founder', s.founder,
    'trial_ends_at', s.trial_ends_at,
    'status', s.status,
    'plan', s.plan,
    'current_period_end', s.current_period_end,
    'cancel_at_period_end', s.cancel_at_period_end,
    'has_customer', s.stripe_customer_id is not null
  );
end $$;
revoke execute on function public.meu_plano() from public, anon;
grant execute on function public.meu_plano() to authenticated;

-- Plano grátis: até 3 treinos salvos. Editar os que já existem continua liberado.
create or replace function public.limite_treinos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from workouts where id = new.id) then return new; end if;
  if is_pro(new.user_id) then return new; end if;
  if (select count(*) from workouts where user_id = new.user_id) >= 3 then
    raise exception 'LIMITE_PLANO_GRATIS' using hint = 'O plano grátis permite até 3 treinos.';
  end if;
  return new;
end $$;
drop trigger if exists limite_treinos on public.workouts;
create trigger limite_treinos before insert on public.workouts
for each row execute function public.limite_treinos();

-- Lembretes por notificação são do Pro.
create or replace function public.lembretes_devidos()
returns table (sub_endpoint text, sub_p256dh text, sub_auth text, nome text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with due as (
    select s.id
    from push_subscriptions s
    where s.enabled
      and is_pro(s.user_id)
      and extract(isodow from now() at time zone s.tz)::smallint = any (s.days)
      and (now() at time zone s.tz)::time - s.remind_time >= interval '0'
      and (now() at time zone s.tz)::time - s.remind_time < interval '1 hour'
      and (s.last_sent is null or s.last_sent < (now() at time zone s.tz)::date)
      and not exists (
        select 1 from workout_sessions w
        where w.user_id = s.user_id
          and (w.finished_at at time zone s.tz)::date = (now() at time zone s.tz)::date
      )
  )
  update push_subscriptions s
  set last_sent = (now() at time zone s.tz)::date
  from due
  where s.id = due.id
  returning s.endpoint, s.p256dh, s.auth,
    (select u.raw_user_meta_data ->> 'name' from auth.users u where u.id = s.user_id);
end $$;
revoke execute on function public.lembretes_devidos() from public, anon, authenticated;
grant execute on function public.lembretes_devidos() to service_role;
