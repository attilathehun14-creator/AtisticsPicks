DELETE FROM public.announcements
WHERE lower(title) = 'test'
  AND type = 'popup';

NOTIFY pgrst, 'reload schema';
