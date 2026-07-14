-- Move article IP tracking behind SECURITY DEFINER RPCs and prevent public
-- reads of visitor IP addresses.

CREATE OR REPLACE FUNCTION public.get_article_like_status(
  p_article_id integer,
  p_ip_address text
)
RETURNS TABLE(likes_count integer, has_liked boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(wa.likes, 0)::integer AS likes_count,
    EXISTS (
      SELECT 1
      FROM public.article_ip_likes ail
      WHERE ail.article_id = p_article_id
        AND ail.ip_address = p_ip_address
    ) AS has_liked
  FROM public.weekly_articles wa
  WHERE wa.id = p_article_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_article_like(
  p_article_id integer,
  p_ip_address text
)
RETURNS TABLE(likes_count integer, inserted boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted boolean := false;
BEGIN
  IF p_article_id IS NULL OR p_ip_address IS NULL OR length(trim(p_ip_address)) = 0 THEN
    RAISE EXCEPTION 'Invalid article like request';
  END IF;

  INSERT INTO public.article_ip_likes (article_id, ip_address)
  VALUES (p_article_id, trim(p_ip_address))
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted THEN
    UPDATE public.weekly_articles
    SET likes = COALESCE(likes, 0) + 1
    WHERE id = p_article_id;
  END IF;

  RETURN QUERY
  SELECT COALESCE(wa.likes, 0)::integer, v_inserted
  FROM public.weekly_articles wa
  WHERE wa.id = p_article_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_article_view(
  p_article_id integer,
  p_ip_address text
)
RETURNS TABLE(view_count integer, inserted boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted boolean := false;
BEGIN
  IF p_article_id IS NULL OR p_ip_address IS NULL OR length(trim(p_ip_address)) = 0 THEN
    RAISE EXCEPTION 'Invalid article view request';
  END IF;

  INSERT INTO public.article_ip_views (article_id, ip_address)
  VALUES (p_article_id, trim(p_ip_address))
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted THEN
    UPDATE public.weekly_articles
    SET view_count = COALESCE(view_count, 0) + 1
    WHERE id = p_article_id;
  END IF;

  RETURN QUERY
  SELECT COALESCE(wa.view_count, 0)::integer, v_inserted
  FROM public.weekly_articles wa
  WHERE wa.id = p_article_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_article_like_status(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_article_like(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_article_view(integer, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_article_like_status(integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_article_like(integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_article_view(integer, text) TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read likes" ON public.article_ip_likes;
DROP POLICY IF EXISTS "iplike_select_admin" ON public.article_ip_likes;
CREATE POLICY iplike_select_admin
ON public.article_ip_likes
FOR SELECT
TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read views" ON public.article_ip_views;
DROP POLICY IF EXISTS "ipview_select_admin" ON public.article_ip_views;
CREATE POLICY ipview_select_admin
ON public.article_ip_views
FOR SELECT
TO authenticated
USING (public.is_admin());

REVOKE SELECT ON public.article_ip_likes FROM anon, authenticated;
REVOKE SELECT ON public.article_ip_views FROM anon, authenticated;
GRANT SELECT ON public.article_ip_likes TO authenticated;
GRANT SELECT ON public.article_ip_views TO authenticated;

NOTIFY pgrst, 'reload schema';
