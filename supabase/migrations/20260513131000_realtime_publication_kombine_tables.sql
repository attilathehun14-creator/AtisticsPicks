-- Add gunun_kombinesi (parent) and gunun_kombinesi_matches (children) to the
-- supabase_realtime publication so the frontend can react to score updates on
-- bundle children, not only on daily_matches and whatsapp_*.
--
-- daily_matches, whatsapp_special_rolls, whatsapp_roll_matches were already in
-- the publication; only the kombine pair was missing.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gunun_kombinesi'
  ) then
    execute 'alter publication supabase_realtime add table public.gunun_kombinesi';
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gunun_kombinesi_matches'
  ) then
    execute 'alter publication supabase_realtime add table public.gunun_kombinesi_matches';
  end if;
end $$;
