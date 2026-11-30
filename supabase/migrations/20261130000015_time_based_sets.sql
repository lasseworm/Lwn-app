-- Sæt målt i tid (fx planke): øvelsen måles i sekunder i stedet for gentagelser.
-- Sekunderne gemmes i de samme felter som gentagelser (reps, rep_min, rep_max, current_reps),
-- så progression, historik og eksport virker uændret. Kun visningen og trinstørrelsen skifter.
alter table public.exercises
  add column if not exists measure text not null default 'reps'
  check (measure in ('reps', 'seconds'));

update public.exercises set measure = 'seconds'
where slug in ('mat_plank', 'mat_side_plank');
