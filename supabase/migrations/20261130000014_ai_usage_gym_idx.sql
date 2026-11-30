-- Indeks på fremmednøglen ai_usage.gym_id (Supabase performance-advisor).
create index if not exists ai_usage_gym_id_idx on public.ai_usage (gym_id);
