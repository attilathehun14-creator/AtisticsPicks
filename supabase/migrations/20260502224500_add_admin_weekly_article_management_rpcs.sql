CREATE OR REPLACE FUNCTION public.admin_list_weekly_articles()
RETURNS TABLE(
  id integer,
  title text,
  author text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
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
    wa.id,
    wa.title,
    wa.author,
    wa.is_active,
    wa.created_at,
    wa.updated_at
  FROM public.weekly_articles wa
  ORDER BY wa.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_weekly_articles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_weekly_articles() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_weekly_article_active(
  p_article_id integer,
  p_is_active boolean
)
RETURNS TABLE(id integer, is_active boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_article_id integer;
  v_is_active boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.weekly_articles
  SET
    is_active = COALESCE(p_is_active, false),
    updated_at = now()
  WHERE weekly_articles.id = p_article_id
  RETURNING weekly_articles.id, weekly_articles.is_active
  INTO v_article_id, v_is_active;

  IF v_article_id IS NULL THEN
    RAISE EXCEPTION 'Article not found';
  END IF;

  RETURN QUERY SELECT v_article_id, v_is_active;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_toggle_weekly_article_active(integer, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_toggle_weekly_article_active(integer, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
