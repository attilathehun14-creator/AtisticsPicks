alter table if exists public.daily_matches
  add column if not exists home_team_unique_key text,
  add column if not exists away_team_unique_key text;

alter table if exists public.gunun_kombinesi_matches
  add column if not exists home_team_unique_key text,
  add column if not exists away_team_unique_key text;

alter table if exists public.whatsapp_roll_matches
  add column if not exists home_team_unique_key text,
  add column if not exists away_team_unique_key text;
