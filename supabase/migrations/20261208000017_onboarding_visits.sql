-- Fase 2: opstartsbesøg. Planen for et besøg gemmes på selve træningen (kind = 'onboarding').
alter table public.workouts
  add column if not exists onboarding_visit smallint check (onboarding_visit between 1 and 8),
  add column if not exists onboarding_plan jsonb;

comment on column public.workouts.onboarding_visit is 'Opstart: besøgets nummer (1–8)';
comment on column public.workouts.onboarding_plan is 'Opstart: planlagte øvelser [{exercise_id, equipment_id, category}]';
