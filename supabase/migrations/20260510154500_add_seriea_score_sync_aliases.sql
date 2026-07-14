insert into public.score_sync_team_aliases (alias_name, canonical_name, notes)
values
  ('Hellas Verona', 'Verona', 'Serie A short-name normalization'),
  ('Verona FC', 'Verona', 'Serie A short-name normalization'),
  ('Como 1907', 'Como', 'Serie A short-name normalization'),
  ('Como Calcio', 'Como', 'Serie A short-name normalization'),
  ('Como Calcio 1907', 'Como', 'Serie A short-name normalization')
on conflict (alias_name) do update
set canonical_name = excluded.canonical_name,
    notes = excluded.notes,
    is_active = true,
    updated_at = now();
