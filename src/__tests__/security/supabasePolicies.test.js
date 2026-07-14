import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(__dirname, '../../..');

function readFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

describe('Supabase privileged function contracts', () => {
  it('restricts create_ticket_bundle execution to service_role', () => {
    const sql = readFile('supabase/migrations/20260503004000_restrict_privileged_function_execute.sql');

    expect(sql).toContain('REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM PUBLIC;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM anon;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM authenticated;');
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) TO service_role;');
  });

  it('does not expose popup management RPCs to PUBLIC', () => {
    const sql = readFile('supabase/migrations/20260503004000_restrict_privileged_function_execute.sql');

    expect(sql).toContain('REVOKE ALL ON FUNCTION public.create_popup_announcement(text, text, text, integer, text, uuid, uuid) FROM PUBLIC;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.update_popup_announcement(integer, text, text, text, integer, text, uuid, uuid) FROM PUBLIC;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.delete_popup_announcement(integer, uuid) FROM PUBLIC;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.get_all_popup_announcements() FROM PUBLIC;');
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION public.get_all_popup_announcements() TO authenticated;');
  });

  it('locks forum base tables to RPC-only access', () => {
    const sql = readFile('supabase/migrations/20260503005000_lock_forum_tables_to_rpc_only.sql');

    expect(sql).toContain("table_name = 'forum_categories'");
    expect(sql).toContain("EXECUTE 'ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY'");
    expect(sql).toContain("EXECUTE 'ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY'");
    expect(sql).toContain("EXECUTE 'CREATE POLICY forum_threads_no_direct_select_auth ON public.forum_threads FOR SELECT TO authenticated USING (false)'");
    expect(sql).toContain("EXECUTE 'CREATE POLICY forum_posts_no_direct_insert_auth ON public.forum_posts FOR INSERT TO authenticated WITH CHECK (false)'");
  });

  it('marks the legacy admin-role-management edge function as deprecated', () => {
    const source = readFile('supabase/functions/admin-role-management/index.ts');

    expect(source).toContain('Deprecated endpoint. Use the admin role management RPC path instead.');
    expect(source).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('hardens live profiles/forum RLS and sensitive execute grants', () => {
    const sql = readFile('supabase/migrations/20260503012000_harden_live_rls_and_function_grants.sql');

    expect(sql).toContain("table_name = 'forum_threads'");
    expect(sql).toContain("EXECUTE 'ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY'");
    expect(sql).toContain('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.admin_update_user_role(uuid, text) FROM anon, authenticated;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.get_premium_content(text, text) FROM anon;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.admin_add_tickets(uuid, integer) FROM anon, authenticated;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.decrement_tickets(uuid, integer) FROM anon, authenticated;');
  });
});
