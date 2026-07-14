CREATE OR REPLACE FUNCTION public.admin_get_user_role_profile(p_user_id uuid)
RETURNS TABLE(
  id uuid,
  name text,
  email text,
  username text,
  tickets integer,
  can_create_thread boolean,
  vip_chat_expires_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.name,
    au.email::text,
    p.username,
    p.tickets,
    p.can_create_thread,
    p.vip_chat_expires_at,
    p.created_at,
    p.updated_at,
    pp.role
  FROM public.profiles p
  JOIN public.profiles_private pp
    ON pp.id = p.id
  LEFT JOIN auth.users au
    ON au.id = p.id
  WHERE p.id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_role_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_role_profile(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  p_user_id uuid,
  p_role text
)
RETURNS TABLE(success boolean, message text, previous_role text, role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_previous_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_role NOT IN ('user', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  IF p_user_id = auth.uid() AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'Kendi admin yetkinizi kaldiramazsiniz.';
  END IF;

  SELECT pp.role
  INTO v_previous_role
  FROM public.profiles_private pp
  WHERE pp.id = p_user_id
  FOR UPDATE;

  IF v_previous_role IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  UPDATE public.profiles_private
  SET role = p_role
  WHERE id = p_user_id;

  RETURN QUERY
  SELECT true, 'Kullanici rolu guncellendi.', v_previous_role, p_role;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_role(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
