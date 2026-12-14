-- Evolufit: registro de peso corporal.
-- Cole no Supabase em SQL Editor > New query e clique em Run.

create table if not exists public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1) not null check (weight_kg > 0 and weight_kg < 500),
  body_fat numeric(4,1) check (body_fat is null or (body_fat >= 0 and body_fat <= 80)),
  created_at timestamptz not null default now()
);

create index if not exists body_weights_user_idx on public.body_weights (user_id, measured_on);

alter table public.body_weights enable row level security;

drop policy if exists "body_weights_own" on public.body_weights;
create policy "body_weights_own" on public.body_weights
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
