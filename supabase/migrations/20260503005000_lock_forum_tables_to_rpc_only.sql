-- Forum access is now intentionally routed through authenticated RPCs.
-- If the legacy forum tables exist in public, lock them down so direct
-- PostgREST CRUD cannot bypass the server-side auth.uid()-based logic.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'forum_categories'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON public.forum_categories FROM anon, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS forum_categories_no_direct_select_anon ON public.forum_categories';
    EXECUTE 'DROP POLICY IF EXISTS forum_categories_no_direct_select_auth ON public.forum_categories';
    EXECUTE 'DROP POLICY IF EXISTS forum_categories_no_direct_insert_auth ON public.forum_categories';
    EXECUTE 'DROP POLICY IF EXISTS forum_categories_no_direct_update_auth ON public.forum_categories';
    EXECUTE 'DROP POLICY IF EXISTS forum_categories_no_direct_delete_auth ON public.forum_categories';

    EXECUTE 'CREATE POLICY forum_categories_no_direct_select_anon ON public.forum_categories FOR SELECT TO anon USING (false)';
    EXECUTE 'CREATE POLICY forum_categories_no_direct_select_auth ON public.forum_categories FOR SELECT TO authenticated USING (false)';
    EXECUTE 'CREATE POLICY forum_categories_no_direct_insert_auth ON public.forum_categories FOR INSERT TO authenticated WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_categories_no_direct_update_auth ON public.forum_categories FOR UPDATE TO authenticated USING (false) WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_categories_no_direct_delete_auth ON public.forum_categories FOR DELETE TO authenticated USING (false)';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'forum_threads'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON public.forum_threads FROM anon, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS forum_threads_no_direct_select_anon ON public.forum_threads';
    EXECUTE 'DROP POLICY IF EXISTS forum_threads_no_direct_select_auth ON public.forum_threads';
    EXECUTE 'DROP POLICY IF EXISTS forum_threads_no_direct_insert_auth ON public.forum_threads';
    EXECUTE 'DROP POLICY IF EXISTS forum_threads_no_direct_update_auth ON public.forum_threads';
    EXECUTE 'DROP POLICY IF EXISTS forum_threads_no_direct_delete_auth ON public.forum_threads';

    EXECUTE 'CREATE POLICY forum_threads_no_direct_select_anon ON public.forum_threads FOR SELECT TO anon USING (false)';
    EXECUTE 'CREATE POLICY forum_threads_no_direct_select_auth ON public.forum_threads FOR SELECT TO authenticated USING (false)';
    EXECUTE 'CREATE POLICY forum_threads_no_direct_insert_auth ON public.forum_threads FOR INSERT TO authenticated WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_threads_no_direct_update_auth ON public.forum_threads FOR UPDATE TO authenticated USING (false) WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_threads_no_direct_delete_auth ON public.forum_threads FOR DELETE TO authenticated USING (false)';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'forum_posts'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON public.forum_posts FROM anon, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS forum_posts_no_direct_select_anon ON public.forum_posts';
    EXECUTE 'DROP POLICY IF EXISTS forum_posts_no_direct_select_auth ON public.forum_posts';
    EXECUTE 'DROP POLICY IF EXISTS forum_posts_no_direct_insert_auth ON public.forum_posts';
    EXECUTE 'DROP POLICY IF EXISTS forum_posts_no_direct_update_auth ON public.forum_posts';
    EXECUTE 'DROP POLICY IF EXISTS forum_posts_no_direct_delete_auth ON public.forum_posts';

    EXECUTE 'CREATE POLICY forum_posts_no_direct_select_anon ON public.forum_posts FOR SELECT TO anon USING (false)';
    EXECUTE 'CREATE POLICY forum_posts_no_direct_select_auth ON public.forum_posts FOR SELECT TO authenticated USING (false)';
    EXECUTE 'CREATE POLICY forum_posts_no_direct_insert_auth ON public.forum_posts FOR INSERT TO authenticated WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_posts_no_direct_update_auth ON public.forum_posts FOR UPDATE TO authenticated USING (false) WITH CHECK (false)';
    EXECUTE 'CREATE POLICY forum_posts_no_direct_delete_auth ON public.forum_posts FOR DELETE TO authenticated USING (false)';
  END IF;
END
$$;

NOTIFY pgrst, 'reload schema';
