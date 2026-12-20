-- Evolufit: aviso de fim do descanso por notificação (funciona com a tela bloqueada).
-- O app agenda o horário em que o descanso acaba; o banco confere a cada 5 segundos
-- e, só quando há algum vencido, chama a função "lembretes" para enviar o aviso.

create table if not exists public.rest_timers (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists rest_timers_ends_at on public.rest_timers (ends_at);

-- Sem políticas: ninguém lê ou escreve direto; só pelas funções abaixo.
alter table public.rest_timers enable row level security;

-- Agenda (ou remarca) o aviso deste aparelho.
create or replace function public.agendar_descanso(p_endpoint text, p_p256dh text, p_auth text, p_ends_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta.';
  end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 1 and 200 or coalesce(length(p_auth), 0) not between 1 and 100 then
    raise exception 'Pedido inválido.';
  end if;
  if p_ends_at is null or p_ends_at < now() or p_ends_at > now() + interval '30 minutes' then
    raise exception 'Horário inválido.';
  end if;
  insert into public.rest_timers (endpoint, user_id, p256dh, auth, ends_at)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_ends_at)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        ends_at = excluded.ends_at, created_at = now();
end;
$$;

-- Cancela o aviso deste aparelho (pulou o descanso, pausou, desmarcou a série ou finalizou).
create or replace function public.cancelar_descanso(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rest_timers where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Usada só pela função do servidor: pega e remove os avisos vencidos (cada um sai uma vez só).
create or replace function public.descansos_devidos()
returns table (endpoint text, p256dh text, auth text)
language sql
security definer
set search_path = public
as $$
  delete from public.rest_timers where ends_at <= now() + interval '1 second'
  returning endpoint, p256dh, auth;
$$;

revoke all on function public.agendar_descanso(text, text, text, timestamptz) from public, anon;
revoke all on function public.cancelar_descanso(text) from public, anon;
revoke all on function public.descansos_devidos() from public, anon, authenticated;
grant execute on function public.agendar_descanso(text, text, text, timestamptz) to authenticated;
grant execute on function public.cancelar_descanso(text) to authenticated;
grant execute on function public.descansos_devidos() to service_role;

-- A cada 5 segundos: só chama a função se houver aviso vencido (consulta barata no resto do tempo).
-- Avisos esquecidos há mais de 1 hora são limpos.
select cron.unschedule('evolufit-descanso') where exists (select 1 from cron.job where jobname = 'evolufit-descanso');
select cron.schedule('evolufit-descanso', '5 seconds', $cron$
  delete from public.rest_timers where ends_at < now() - interval '1 hour';
  select net.http_post(
    url := 'https://qmxcqvpccynavambhpmj.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-token', (select value from public.app_config where key = 'cron_token')),
    body := '{"tipo":"descanso"}'::jsonb,
    timeout_milliseconds := 10000
  )
  where exists (select 1 from public.rest_timers where ends_at <= now() + interval '1 second');
$cron$);
