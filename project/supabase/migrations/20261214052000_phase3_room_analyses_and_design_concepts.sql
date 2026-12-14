-- Phase 3: AI room analysis results and generated design concepts.
-- Both tables are per-user and cascade with their project.

create table if not exists public.room_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  image_id uuid references public.room_images (id) on delete set null,
  storage_path text,
  brightness integer not null default 0 check (brightness between 0 and 100),
  contrast integer not null default 0 check (contrast between 0 and 100),
  saturation integer not null default 0 check (saturation between 0 and 100),
  warmth integer not null default 0 check (warmth between 0 and 100),
  lighting text not null default 'balanced',
  tone text not null default 'neutral',
  summary text not null default '',
  dominant_colors jsonb not null default '[]'::jsonb,
  palette jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists room_analyses_project_idx
  on public.room_analyses (project_id, created_at desc);
create index if not exists room_analyses_user_idx
  on public.room_analyses (user_id);

create table if not exists public.design_concepts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  analysis_id uuid references public.room_analyses (id) on delete set null,
  title text not null,
  style text not null default 'modern',
  summary text not null default '',
  palette jsonb not null default '[]'::jsonb,
  materials jsonb not null default '[]'::jsonb,
  furniture jsonb not null default '[]'::jsonb,
  lighting jsonb not null default '[]'::jsonb,
  cost_tier text not null default 'balanced',
  budget_share numeric not null default 0,
  effort text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists design_concepts_project_idx
  on public.design_concepts (project_id, created_at desc);
create index if not exists design_concepts_user_idx
  on public.design_concepts (user_id);

alter table public.room_analyses enable row level security;
alter table public.design_concepts enable row level security;

drop policy if exists "room_analyses are owner scoped" on public.room_analyses;
create policy "room_analyses are owner scoped"
  on public.room_analyses
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "design_concepts are owner scoped" on public.design_concepts;
create policy "design_concepts are owner scoped"
  on public.design_concepts
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.room_analyses from anon;
revoke all on public.design_concepts from anon;
grant select, insert, update, delete on public.room_analyses to authenticated;
grant select, insert, update, delete on public.design_concepts to authenticated;
