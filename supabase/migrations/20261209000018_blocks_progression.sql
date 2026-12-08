-- Fase 3: forløb og progression
-- 1) Tællere til progressionen (spec afsnit 6):
--    below_min_count: træninger i træk under bunden af intervallet (2 → ét trin ned)
--    easy_top_count:  træninger i træk med "Let" på sidste sæt ved toppen (2 → ét trin op)
alter table public.exercise_progress
  add column if not exists below_min_count int not null default 0,
  add column if not exists easy_top_count int not null default 0;

-- 2) Ét badge pr. gennemført forløb
create unique index if not exists user_badges_block_badge_uidx on public.user_badges (user_block_id, badge);

-- 3) Træninger startet før denne version knyttes til brugerens aktive forløb
update public.workouts w
set user_block_id = b.id
from public.user_blocks b
where w.user_block_id is null
  and w.kind <> 'onboarding'
  and b.user_id = w.user_id
  and b.status = 'active'
  and w.started_at >= b.started_at;

-- 4) finish_workout gemmer også de nye tællere
create or replace function public.finish_workout(p_workout_id uuid, p_progress jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_p jsonb;
  v_finished timestamptz;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;

  select finished_at into v_finished from public.workouts where id = p_workout_id and user_id = v_user;
  if not found then
    raise exception 'workout not found';
  end if;
  if v_finished is not null then
    return; -- allerede afsluttet: progression må kun ske én gang pr. pas
  end if;

  for v_p in select * from jsonb_array_elements(coalesce(p_progress, '[]'::jsonb)) loop
    insert into public.exercise_progress as ep (
      user_id, exercise_id, equipment_id,
      current_weight_kg, current_reps, current_sets,
      last_successful_weight_kg, last_successful_reps, last_successful_sets,
      hold_level, baseline_weight_kg, below_min_count, easy_top_count, last_performed_at
    ) values (
      v_user,
      (v_p ->> 'exercise_id')::uuid,
      (v_p ->> 'equipment_id')::uuid,
      (v_p ->> 'current_weight_kg')::numeric,
      (v_p ->> 'current_reps')::int,
      (v_p ->> 'current_sets')::int,
      (v_p ->> 'last_successful_weight_kg')::numeric,
      (v_p ->> 'last_successful_reps')::int,
      (v_p ->> 'last_successful_sets')::int,
      coalesce((v_p ->> 'hold_level')::boolean, false),
      (v_p ->> 'baseline_weight_kg')::numeric,
      coalesce((v_p ->> 'below_min_count')::int, 0),
      coalesce((v_p ->> 'easy_top_count')::int, 0),
      now()
    )
    on conflict (user_id, exercise_id, equipment_id) do update set
      current_weight_kg = excluded.current_weight_kg,
      current_reps = excluded.current_reps,
      current_sets = excluded.current_sets,
      last_successful_weight_kg = excluded.last_successful_weight_kg,
      last_successful_reps = excluded.last_successful_reps,
      last_successful_sets = excluded.last_successful_sets,
      hold_level = excluded.hold_level,
      baseline_weight_kg = coalesce(ep.baseline_weight_kg, excluded.baseline_weight_kg),
      below_min_count = excluded.below_min_count,
      easy_top_count = excluded.easy_top_count,
      last_performed_at = now();
  end loop;

  update public.workouts set finished_at = now() where id = p_workout_id and user_id = v_user;
end;
$$;

revoke all on function public.finish_workout(uuid, jsonb) from public, anon;
grant execute on function public.finish_workout(uuid, jsonb) to authenticated;
