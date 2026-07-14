-- Profil sayfasının mevcut moderasyon durumunu (mute + ban) okuması için.
-- NOT: prod'a psql ile doğrudan uygulandı (db push DEĞİL).

CREATE OR REPLACE FUNCTION public.admin_get_user_moderation_status(p_user_id uuid)
RETURNS TABLE(
  muted_until   timestamptz,
  muted_reason  text,
  banned_until  timestamptz,
  banned_reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  SELECT pp.muted_until, pp.muted_reason, au.banned_until, pp.banned_reason
  FROM public.profiles_private pp
  LEFT JOIN auth.users au ON au.id = pp.id
  WHERE pp.id = p_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_user_moderation_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_moderation_status(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
