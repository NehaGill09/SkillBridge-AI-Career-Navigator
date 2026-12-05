-- Run this in the Supabase SQL editor for private, per-user SkillBridge persistence.
create table if not exists public.career_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_role text,
  steps jsonb not null default '[]'::jsonb,
  completed_ids text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.job_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_role text,
  job_description text not null,
  analysis jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.career_profiles enable row level security;
alter table public.learning_plans enable row level security;
alter table public.job_analyses enable row level security;

create policy "Users manage their own career profile"
  on public.career_profiles for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own learning plans"
  on public.learning_plans for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own job analyses"
  on public.job_analyses for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.career_profiles to authenticated;
grant select, insert, update, delete on public.learning_plans to authenticated;
grant select, insert, update, delete on public.job_analyses to authenticated;
