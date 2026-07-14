-- Allow authenticated users to read full weekly article content,
-- while anonymous visitors only see public metadata.

DROP FUNCTION IF EXISTS public.get_weekly_article_authenticated(text);
CREATE OR REPLACE FUNCTION public.get_weekly_article_authenticated(p_slug text)
RETURNS TABLE(
    id                 integer,
    title              text,
    content            text,
    author             text,
    image_url          text,
    created_at         timestamptz,
    likes              integer,
    is_active          boolean,
    slug               text,
    match_team1        text,
    match_score1       integer,
    match_score2       integer,
    match_team2        text,
    view_count         integer,
    author_image       text,
    is_content_locked  boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        wa.id,
        wa.title,
        wa.content,
        wa.author,
        wa.image_url,
        wa.created_at,
        wa.likes,
        wa.is_active,
        wa.slug,
        wa.match_team1,
        wa.match_score1,
        wa.match_score2,
        wa.match_team2,
        wa.view_count,
        wa.author_image,
        wa.is_content_locked
    FROM public.weekly_articles wa
    WHERE wa.slug = p_slug
      AND wa.is_active = true
      AND auth.uid() IS NOT NULL
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_weekly_article_authenticated(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_weekly_article_authenticated(text) TO authenticated;
