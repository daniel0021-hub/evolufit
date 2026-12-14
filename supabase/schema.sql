-- Evolufit: tabelas de treinos e histórico.
-- Cole tudo no Supabase em SQL Editor > New query e clique em Run.

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Novo treino',
  -- [{ id, name, rest, sets: [{ id, kg, reps }] }]
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete set null,
  workout_name text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  duration_seconds integer not null default 0,
  sets_done integer not null default 0,
  volume_kg numeric not null default 0,
  -- séries feitas: [{ name, sets: [{ kg, reps }] }]
  exercises jsonb not null default '[]'::jsonb
);

create index if not exists workouts_user_idx on public.workouts (user_id, updated_at desc);
create index if not exists sessions_user_idx on public.workout_sessions (user_id, finished_at desc);

-- Cada pessoa só vê e mexe nos próprios dados.
alter table public.workouts enable row level security;
alter table public.workout_sessions enable row level security;

drop policy if exists "workouts_own" on public.workouts;
create policy "workouts_own" on public.workouts
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "sessions_own" on public.workout_sessions;
create policy "sessions_own" on public.workout_sessions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Fotos dos exercícios (Storage). Cada pessoa grava só na própria pasta: <id do usuário>/<arquivo>.jpg
insert into storage.buckets (id, name, public)
values ('exercise-photos', 'exercise-photos', true)
on conflict (id) do nothing;

drop policy if exists "photos_insert_own" on storage.objects;
create policy "photos_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exercise-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos_update_own" on storage.objects;
create policy "photos_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'exercise-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos_delete_own" on storage.objects;
create policy "photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'exercise-photos' and (storage.foldername(name))[1] = auth.uid()::text);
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
