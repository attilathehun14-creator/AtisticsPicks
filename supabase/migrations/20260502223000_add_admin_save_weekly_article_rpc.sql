CREATE OR REPLACE FUNCTION public.admin_save_weekly_article(
  p_article_id integer,
  p_title text,
  p_content text,
  p_author text,
  p_is_active boolean
)
RETURNS TABLE(id integer, created boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_article_id integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_title IS NULL OR length(trim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Title is required';
  END IF;

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;

  IF p_article_id IS NULL OR p_article_id <= 0 THEN
    INSERT INTO public.weekly_articles (
      title,
      content,
      author,
      is_active,
      created_at
    )
    VALUES (
      trim(p_title),
      p_content,
      NULLIF(trim(COALESCE(p_author, '')), ''),
      COALESCE(p_is_active, false),
      now()
    )
    RETURNING weekly_articles.id INTO v_article_id;

    RETURN QUERY SELECT v_article_id, true;
    RETURN;
  END IF;

  UPDATE public.weekly_articles
  SET
    title = trim(p_title),
    content = p_content,
    author = NULLIF(trim(COALESCE(p_author, '')), ''),
    is_active = COALESCE(p_is_active, false),
    updated_at = now()
  WHERE weekly_articles.id = p_article_id
  RETURNING weekly_articles.id INTO v_article_id;

  IF v_article_id IS NULL THEN
    RAISE EXCEPTION 'Article not found';
  END IF;

  RETURN QUERY SELECT v_article_id, false;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_weekly_article(integer, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_weekly_article(integer, text, text, text, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
