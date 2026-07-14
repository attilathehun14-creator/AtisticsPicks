-- Align player_predictions sequence with live table data so automatic IDs
-- continue from MAX(id) and do not collide with existing rows.
SELECT setval(
  pg_get_serial_sequence('public.player_predictions', 'id'),
  COALESCE((SELECT MAX(id) FROM public.player_predictions), 1),
  true
);
