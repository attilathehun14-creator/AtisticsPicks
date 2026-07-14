CREATE OR REPLACE FUNCTION public.forum_get_categories()
RETURNS TABLE(
  id bigint,
  name text,
  description text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT fc.id, fc.name, fc.description
  FROM public.forum_categories fc
  ORDER BY fc.id;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_get_categories() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_get_categories() TO authenticated;

CREATE OR REPLACE FUNCTION public.forum_list_recent_threads()
RETURNS TABLE(
  id bigint,
  title text,
  category_id bigint,
  user_id uuid,
  created_at timestamptz,
  last_post_at timestamptz,
  author_name text,
  author_role text,
  category_name text,
  post_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    ft.id,
    ft.title,
    ft.category_id,
    ft.user_id,
    ft.created_at,
    ft.last_post_at,
    p.name AS author_name,
    pp.role AS author_role,
    fc.name AS category_name,
    COUNT(fp.id)::bigint AS post_count
  FROM public.forum_threads ft
  LEFT JOIN public.profiles p ON p.id = ft.user_id
  LEFT JOIN public.profiles_private pp ON pp.id = ft.user_id
  LEFT JOIN public.forum_categories fc ON fc.id = ft.category_id
  LEFT JOIN public.forum_posts fp ON fp.thread_id = ft.id
  GROUP BY ft.id, p.name, pp.role, fc.name
  ORDER BY COALESCE(ft.last_post_at, ft.created_at) DESC
  LIMIT 10;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_list_recent_threads() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_list_recent_threads() TO authenticated;

CREATE OR REPLACE FUNCTION public.forum_get_thread_details(p_thread_id bigint)
RETURNS TABLE(
  id bigint,
  title text,
  category_id bigint,
  user_id uuid,
  created_at timestamptz,
  last_post_at timestamptz,
  author_name text,
  author_role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    ft.id,
    ft.title,
    ft.category_id,
    ft.user_id,
    ft.created_at,
    ft.last_post_at,
    p.name AS author_name,
    pp.role AS author_role
  FROM public.forum_threads ft
  LEFT JOIN public.profiles p ON p.id = ft.user_id
  LEFT JOIN public.profiles_private pp ON pp.id = ft.user_id
  WHERE ft.id = p_thread_id
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_get_thread_details(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_get_thread_details(bigint) TO authenticated;

CREATE OR REPLACE FUNCTION public.forum_get_thread_posts(p_thread_id bigint)
RETURNS TABLE(
  id bigint,
  thread_id bigint,
  user_id uuid,
  content text,
  created_at timestamptz,
  author_name text,
  author_role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    fp.id,
    fp.thread_id,
    fp.user_id,
    fp.content,
    fp.created_at,
    p.name AS author_name,
    pp.role AS author_role
  FROM public.forum_posts fp
  LEFT JOIN public.profiles p ON p.id = fp.user_id
  LEFT JOIN public.profiles_private pp ON pp.id = fp.user_id
  WHERE fp.thread_id = p_thread_id
  ORDER BY fp.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_get_thread_posts(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_get_thread_posts(bigint) TO authenticated;

NOTIFY pgrst, 'reload schema';
