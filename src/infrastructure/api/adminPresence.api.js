import { supabase } from '@/lib/supabaseClient.js';

export async function upsertActiveUserPresence({
  sessionId,
  visitorKey,
  currentPath,
  pageTitle,
  userAgent,
  browserLabel,
  deviceLabel,
  clientLocale,
  clientTimezone,
}) {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session) {
    return { error: null, skipped: true };
  }

  try {
    const { error } = await supabase.functions.invoke('active-user-presence', {
      body: {
        sessionId,
        visitorKey,
        currentPath,
        pageTitle,
        userAgent,
        browserLabel,
        deviceLabel,
        clientLocale,
        clientTimezone,
      },
    });
    if (error?.message?.includes('Unauthorized')) {
      return { error: null, skipped: true };
    }
    return { error };
  } catch (error) {
    return { error };
  }
}

export async function clearActiveUserPresence(sessionId, actorKey = null) {
  const { error } = await supabase.rpc('clear_active_user_presence', {
    p_session_id: sessionId,
    p_actor_key: actorKey,
  });

  return { error };
}

export async function fetchAdminActiveUserPresence(sinceIso = null) {
  const params = sinceIso ? { p_since: sinceIso } : {};
  const { data, error } = await supabase.rpc('admin_list_active_user_presence', params);
  return { data: data || [], error };
}

export async function fetchAdminActiveUserPresencePageCounts() {
  const { data, error } = await supabase.rpc('admin_active_user_presence_page_counts');
  return { data: data || [], error };
}

export async function fetchAdminActiveUserPresenceHistory(actorKey) {
  const { data, error } = await supabase.rpc('admin_get_active_user_presence_history', {
    p_actor_key: actorKey,
  });
  return { data: data || [], error };
}
