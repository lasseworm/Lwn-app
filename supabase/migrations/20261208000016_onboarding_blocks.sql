-- LWN – Opstartsfase, forløb (perioder) og "hellere noget end intet" (spec: LWN-spec-opstart-og-perioder, fase 1)
--
-- Tilpasset det eksisterende skema:
--   * exercises.beginner_friendly, gym_equipment.weight_step_kg og exercises.measure findes allerede og genbruges.
--   * Bevægelseskategorien afledes af exercises.movement_pattern.
--   * Alle nye personlige tabeller refererer profiles(id) on delete cascade, så sletning af kontoen
--     (delete_my_account → auth.users → profiles) også sletter dem.

-- ---------------------------------------------------------------------------
-- 1. Bevægelseskategori pr. øvelse (skub / træk / ben / core)
-- ---------------------------------------------------------------------------
alter table public.exercises
  add column if not exists movement_category text
  check (movement_category in ('skub', 'traek', 'ben', 'core'));

update public.exercises set movement_category = case
  when slug = 'back_extension' then 'core'  -- rygstræk regnes som core (specen)
  when movement_pattern in ('push_horizontal', 'push_vertical', 'dip', 'chest_fly', 'elbow_extension', 'lateral_raise') then 'skub'
  when movement_pattern in ('pull_horizontal', 'pull_vertical', 'rear_delt_fly', 'elbow_flexion') then 'traek'
  when movement_pattern in ('squat', 'lunge', 'hinge', 'knee_extension', 'knee_flexion', 'hip_extension',
                            'hip_abduction', 'hip_adduction', 'calf_raise') then 'ben'
  when movement_pattern like 'core%' then 'core'
end
where movement_category is null;

-- ---------------------------------------------------------------------------
-- 2. Opstartsfasen
-- ---------------------------------------------------------------------------
create table if not exists public.user_onboarding (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'skipped')),
  visits_completed int not null default 0 check (visits_completed >= 0),
  max_visits int not null default 6 check (max_visits between 6 and 8),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Startvægte fundet med Let / Passende / Tung. value = kg, eller sekunder for tidsbaserede øvelser.
create table if not exists public.user_start_weights (
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  equipment_id uuid not null references public.gym_equipment(id) on delete cascade,
  value numeric not null check (value >= 0),
  confidence text not null default 'foreloebig' check (confidence in ('foreloebig', 'bekraeftet')),
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise_id, equipment_id)
);
create index if not exists user_start_weights_exercise_idx on public.user_start_weights (exercise_id);
create index if not exists user_start_weights_equipment_idx on public.user_start_weights (equipment_id);

-- Brugerens vurdering efter et sæt
alter table public.workout_sets
  add column if not exists feedback text check (feedback in ('let', 'passende', 'tung'));

-- ---------------------------------------------------------------------------
-- 3. Forløb (perioder) – ligger som data, så flere kan tilføjes uden ny kode
-- ---------------------------------------------------------------------------
create table if not exists public.program_blocks (
  id text primary key,                       -- 'start', 'fundament', 'byg'
  position int not null unique,
  name_da text not null,
  name_en text not null,
  goal_da text not null,
  goal_en text not null,
  weeks int not null check (weeks > 0),      -- længde i TRÆNINGSUGER
  weekly_min int not null check (weekly_min >= 1),
  weekly_max int not null check (weekly_max >= weekly_min),
  rep_min int not null,
  rep_max int not null check (rep_max >= rep_min),
  is_free boolean not null default true      -- alle forløb er gratis; Pro bliver noget andet
);

insert into public.program_blocks (id, position, name_da, name_en, goal_da, goal_en, weeks, weekly_min, weekly_max, rep_min, rep_max, is_free) values
  ('start',     1, 'Start',     'Start',      'Træn 2–3 gange om ugen',                                  'Train 2–3 times a week',                                    6, 2, 3, 12, 15, true),
  ('fundament', 2, 'Fundament', 'Foundation', 'Træn 2–3 gange om ugen og bliv stærkere i dine hovedøvelser', 'Train 2–3 times a week and get stronger in your main lifts', 8, 2, 3, 10, 12, true),
  ('byg',       3, 'Byg',       'Build',      'Træn 3 gange om ugen og løft 10–20 % mere i hovedøvelserne', 'Train 3 times a week and lift 10–20% more in your main lifts', 8, 3, 3, 8, 12, true)
on conflict (id) do nothing;

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  block_id text not null references public.program_blocks(id),
  program_id uuid references public.programs(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists user_blocks_user_idx on public.user_blocks (user_id, started_at desc);
create index if not exists user_blocks_program_idx on public.user_blocks (program_id);
create index if not exists user_blocks_block_idx on public.user_blocks (block_id);
-- Højst ét aktivt forløb pr. bruger
create unique index if not exists user_blocks_one_active on public.user_blocks (user_id) where status = 'active';

create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge text not null,                       -- fx 'block:start'
  user_block_id uuid references public.user_blocks(id) on delete set null,
  awarded_at timestamptz not null default now()
);
create index if not exists user_badges_user_idx on public.user_badges (user_id);
create index if not exists user_badges_block_idx on public.user_badges (user_block_id);

-- ---------------------------------------------------------------------------
-- 4. Træninger: slags, kort træning og tilknyttet forløb
-- ---------------------------------------------------------------------------
alter table public.workouts
  add column if not exists kind text not null default 'program' check (kind in ('onboarding', 'program', 'test')),
  add column if not exists is_short_session boolean not null default false,
  add column if not exists user_block_id uuid references public.user_blocks(id) on delete set null;
create index if not exists workouts_user_block_idx on public.workouts (user_block_id);

-- ---------------------------------------------------------------------------
-- 5. RLS og rettigheder
-- ---------------------------------------------------------------------------
alter table public.user_onboarding    enable row level security;
alter table public.user_start_weights enable row level security;
alter table public.program_blocks     enable row level security;
alter table public.user_blocks        enable row level security;
alter table public.user_badges        enable row level security;

do $$
declare t text;
begin
  foreach t in array array['user_onboarding', 'user_start_weights', 'user_blocks', 'user_badges'] loop
    execute format('drop policy if exists "%1$s: egne rækker" on public.%1$I', t);
    execute format(
      'create policy "%1$s: egne rækker" on public.%1$I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

drop policy if exists "program_blocks: læs" on public.program_blocks;
create policy "program_blocks: læs" on public.program_blocks for select to authenticated using (true);

grant select, insert, update, delete on
  public.user_onboarding, public.user_start_weights, public.user_blocks, public.user_badges
to authenticated;
grant select on public.program_blocks to authenticated;
grant all on public.user_onboarding, public.user_start_weights, public.program_blocks,
             public.user_blocks, public.user_badges to service_role;

-- ---------------------------------------------------------------------------
-- 6. Eksisterende brugere
-- ---------------------------------------------------------------------------
-- Har man allerede et program, er opstarten "sprunget over", og programmet bliver forløbet Start.
insert into public.user_onboarding (user_id, status, visits_completed, started_at, completed_at)
select distinct p.user_id, 'skipped', 0, now(), now()
from public.programs p
where p.user_id is not null
on conflict (user_id) do nothing;

insert into public.user_blocks (user_id, block_id, program_id, status, started_at)
select distinct on (p.user_id) p.user_id, 'start', p.id, 'active',
       coalesce((select min(w.started_at) from public.workouts w where w.user_id = p.user_id), p.generated_at, now())
from public.programs p
where p.active and p.user_id is not null
  and not exists (select 1 from public.user_blocks b where b.user_id = p.user_id and b.status = 'active')
order by p.user_id, p.generated_at desc;

update public.workouts w set user_block_id = b.id
from public.user_blocks b
where b.user_id = w.user_id and b.status = 'active' and w.user_block_id is null;
