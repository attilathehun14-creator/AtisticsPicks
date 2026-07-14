DELETE FROM public.announcements
WHERE lower(title) = 'test';

DELETE FROM public.popup_announcements
WHERE lower(title) = 'test';

NOTIFY pgrst, 'reload schema';
