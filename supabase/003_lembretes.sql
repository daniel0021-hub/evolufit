-- Evolufit: lembrete de treino (notificação no horário escolhido).
-- Já aplicado no projeto. Para recriar: cole no Supabase em SQL Editor > New query e clique em Run.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  remind_time time not null default '19:00',
  -- dias da semana: 1 = segunda ... 7 = domingo
  days smallint[] not null default '{1,2,3,4,5}',
  tz text not null default 'America/Sao_Paulo',
  enabled boolean not null default true,
  last_sent date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_own" on public.push_subscriptions;
create policy "push_own" on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Configurações do servidor (chaves das notificações e senha do agendador). Sem regra de acesso:
-- só o próprio servidor do Supabase (funções e agendador) lê e grava.
create table if not exists public.app_config (
  key text primary key,
  value text not null
);
alter table public.app_config enable row level security;

-- Senha interna do agendador: criada aqui e nunca sai do banco.
insert into public.app_config (key, value)
values ('cron_token', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- Chave pública das notificações, para o app inscrever o aparelho.
create or replace function public.vapid_publica()
returns text
language sql stable security definer set search_path = public as $$
  select value from app_config where key = 'vapid_public';
$$;
revoke execute on function public.vapid_publica() from public, anon;
grant execute on function public.vapid_publica() to authenticated;

-- Salva o lembrete deste aparelho. Se o aparelho já foi de outra conta, passa para a conta atual.
create or replace function public.salvar_lembrete(
  p_endpoint text, p_p256dh text, p_auth text,
  p_time time, p_days smallint[], p_tz text, p_enabled boolean
) returns void
language plpgsql security definer set search_path = public as $$
declare v_tz text := coalesce(nullif(p_tz, ''), 'America/Sao_Paulo');
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'invalid endpoint'; end if;
  begin
    perform now() at time zone v_tz;
  exception when others then
    v_tz := 'America/Sao_Paulo';
  end;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth, remind_time, days, tz, enabled, last_sent, updated_at)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_time, p_days, v_tz, p_enabled, null, now())
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    remind_time = excluded.remind_time, days = excluded.days, tz = excluded.tz,
    enabled = excluded.enabled, last_sent = null, updated_at = now();
end $$;

revoke execute on function public.salvar_lembrete(text, text, text, time, smallint[], text, boolean) from public, anon;
grant execute on function public.salvar_lembrete(text, text, text, time, smallint[], text, boolean) to authenticated;

-- Quem deve receber o lembrete agora (e já marca como enviado hoje).
-- Quem já treinou hoje não recebe. Só o servidor pode chamar.
create or replace function public.lembretes_devidos()
returns table (sub_endpoint text, sub_p256dh text, sub_auth text, nome text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with due as (
    select s.id
    from push_subscriptions s
    where s.enabled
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

-- Agendador: chama a função de envio a cada 5 minutos.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Depois de publicar a função "lembretes" (supabase/functions/lembretes), ligue o agendador:
select cron.schedule('evolufit-lembretes', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://qmxcqvpccynavambhpmj.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-token', (select value from public.app_config where key = 'cron_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$job$);
