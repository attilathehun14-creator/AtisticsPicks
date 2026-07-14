-- Harden live schema discovered from remote dump:
-- 1. Force forum tables to RPC-only with explicit RLS + revokes when present.
-- 2. Force forum tables to RPC-only with explicit RLS + revokes.
-- 3. Remove dangerous default privileges for anon/authenticated.
-- 4. Narrow execute grants on sensitive SECURITY DEFINER functions.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_categories'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.forum_categories FROM anon, authenticated';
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
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_threads'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.forum_threads FROM anon, authenticated';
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
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_posts'
  ) THEN
    EXECUTE 'ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.forum_posts FROM anon, authenticated';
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

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_update_user_role(uuid, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_role(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_get_user_role_profile(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_role_profile(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_list_staff_profiles() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_staff_profiles() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_save_weekly_article(integer, text, text, text, boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_weekly_article(integer, text, text, text, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_list_weekly_articles() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_weekly_articles() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_toggle_weekly_article_active(integer, boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_weekly_article_active(integer, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.unlock_analysis_and_decrement_tickets_v2(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.unlock_analysis_and_decrement_tickets_v2(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_premium_content(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_premium_content(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.forum_create_thread_with_post(text, bigint, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_create_thread_with_post(text, bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.forum_create_post(bigint, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_create_post(bigint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.forum_get_categories() FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_get_categories() TO authenticated;

REVOKE ALL ON FUNCTION public.forum_list_recent_threads() FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_list_recent_threads() TO authenticated;

REVOKE ALL ON FUNCTION public.forum_get_thread_details(bigint) FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_get_thread_details(bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.forum_get_thread_posts(bigint) FROM anon;
GRANT EXECUTE ON FUNCTION public.forum_get_thread_posts(bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.get_all_popup_announcements() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_all_popup_announcements() TO authenticated;

REVOKE ALL ON FUNCTION public.create_announcement(text, text, text, text, integer, text, uuid, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_announcement(text, text, text, text, integer, text, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_announcement(bigint, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_announcement(bigint, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.update_announcement(bigint, text, text, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_announcement(bigint, text, text, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.create_popup_announcement(text, text, text, integer, text, uuid, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_popup_announcement(text, text, text, integer, text, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_popup_announcement(integer, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_popup_announcement(integer, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_add_tickets(uuid, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_tickets(uuid, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_remove_tickets(uuid, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_tickets(uuid, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_user_email(uuid, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_email(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.decrement_tickets(uuid, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_tickets(uuid, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
