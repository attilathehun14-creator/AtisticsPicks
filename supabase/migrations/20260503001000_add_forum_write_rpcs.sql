CREATE OR REPLACE FUNCTION public.forum_create_thread_with_post(
  p_title text,
  p_category_id bigint,
  p_content text
)
RETURNS TABLE(thread_id bigint, post_id bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_thread_id bigint;
  v_post_id bigint;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_title IS NULL OR length(trim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Title is required';
  END IF;

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;

  INSERT INTO public.forum_threads (
    title,
    category_id,
    user_id
  )
  VALUES (
    trim(p_title),
    p_category_id,
    v_user_id
  )
  RETURNING id INTO v_thread_id;

  INSERT INTO public.forum_posts (
    thread_id,
    user_id,
    content
  )
  VALUES (
    v_thread_id,
    v_user_id,
    trim(p_content)
  )
  RETURNING id INTO v_post_id;

  RETURN QUERY SELECT v_thread_id, v_post_id;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_create_thread_with_post(text, bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_create_thread_with_post(text, bigint, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.forum_create_post(
  p_thread_id bigint,
  p_content text
)
RETURNS TABLE(post_id bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_post_id bigint;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;

  PERFORM 1
  FROM public.forum_threads ft
  WHERE ft.id = p_thread_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Thread not found';
  END IF;

  INSERT INTO public.forum_posts (
    thread_id,
    user_id,
    content
  )
  VALUES (
    p_thread_id,
    v_user_id,
    trim(p_content)
  )
  RETURNING id INTO v_post_id;

  RETURN QUERY SELECT v_post_id;
END;
$$;

REVOKE ALL ON FUNCTION public.forum_create_post(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.forum_create_post(bigint, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
