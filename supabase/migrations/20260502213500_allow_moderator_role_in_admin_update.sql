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

  IF p_role NOT IN ('user', 'moderator', 'admin') THEN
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
