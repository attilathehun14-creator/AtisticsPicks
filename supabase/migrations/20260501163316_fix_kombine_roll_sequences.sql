-- Align broken sequences with live table data so automatic IDs continue from MAX(id).
SELECT setval(
  pg_get_serial_sequence('public.whatsapp_special_rolls', 'id'),
  COALESCE((SELECT MAX(id) FROM public.whatsapp_special_rolls), 1),
  true
);

SELECT setval(
  pg_get_serial_sequence('public.whatsapp_roll_matches', 'id'),
  COALESCE((SELECT MAX(id) FROM public.whatsapp_roll_matches), 1),
  true
);

SELECT setval(
  pg_get_serial_sequence('public.gunun_kombinesi', 'id'),
  COALESCE((SELECT MAX(id) FROM public.gunun_kombinesi), 1),
  true
);

SELECT setval(
  pg_get_serial_sequence('public.gunun_kombinesi_matches', 'id'),
  COALESCE((SELECT MAX(id) FROM public.gunun_kombinesi_matches), 1),
  true
);
