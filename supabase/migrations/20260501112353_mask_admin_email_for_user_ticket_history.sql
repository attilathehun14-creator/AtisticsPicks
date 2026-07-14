-- Mask admin email addresses in user-visible ticket history.
--
-- Normal users may view their own ticket transaction history, but should not
-- receive the admin user's email address. Admin callers keep the full detail
-- needed by the admin panel.

CREATE OR REPLACE FUNCTION public.admin_get_ticket_transactions(target_id uuid)
RETURNS TABLE(
  id uuid,
  admin_email text,
  operation text,
  amount integer,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles_private p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
  )
  INTO v_is_admin;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT v_is_admin AND auth.uid() <> target_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    t.id,
    CASE
      WHEN v_is_admin THEN au.email::text
      ELSE 'admin'::text
    END AS admin_email,
    t.operation::text,
    t.amount,
    t.created_at
  FROM public.ticket_transactions t
  LEFT JOIN auth.users au ON au.id = t.admin_user_id
  WHERE t.target_user_id = target_id
  ORDER BY t.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_ticket_transactions(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_ticket_transactions(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
