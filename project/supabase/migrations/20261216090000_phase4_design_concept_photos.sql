-- Phase 4: budget-constrained AI concept photos on design concepts.
-- Adds the rendered photo path plus the per-concept cost estimate so each
-- generated concept photo is priced against the project's renovation budget.

alter table public.design_concepts
  add column if not exists image_path text,
  add column if not exists estimated_cost numeric not null default 0,
  add column if not exists cost_breakdown jsonb not null default '[]'::jsonb,
  add column if not exists within_budget boolean not null default true;

comment on column public.design_concepts.image_path is 'Storage path of the generated concept photo inside the private room-photos bucket (owner folder first).';
comment on column public.design_concepts.estimated_cost is 'Estimated cost of this concept direction, capped at the project renovation budget.';
comment on column public.design_concepts.cost_breakdown is 'Line-by-line breakdown of the estimated cost.';
comment on column public.design_concepts.within_budget is 'Whether the estimated cost fits inside the project renovation budget.';
