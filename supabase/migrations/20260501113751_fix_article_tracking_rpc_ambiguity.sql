-- Qualify counter columns inside article tracking RPCs so PL/pgSQL output
-- parameter names cannot shadow table columns.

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
    UPDATE public.weekly_articles wa
    SET likes = COALESCE(wa.likes, 0) + 1
    WHERE wa.id = p_article_id;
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
    UPDATE public.weekly_articles wa
    SET view_count = COALESCE(wa.view_count, 0) + 1
    WHERE wa.id = p_article_id;
  END IF;

  RETURN QUERY
  SELECT COALESCE(wa.view_count, 0)::integer, v_inserted
  FROM public.weekly_articles wa
  WHERE wa.id = p_article_id;
END;
$$;

NOTIFY pgrst, 'reload schema';
