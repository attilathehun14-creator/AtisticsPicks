/**
 * Notifications API
 * Tüm bildirim ile ilgili Supabase sorguları buradan yapılır.
 */
import { supabase } from '@/lib/supabaseClient.js';

async function resolveAuthenticatedUserId(requestedUserId, { allowEmpty = false } = {}) {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return { userId: null, error };
  }

  const sessionUserId = data?.session?.user?.id || null;
  if (!sessionUserId) {
    if (allowEmpty) {
      return { userId: null, error: null };
    }
    return { userId: null, error: { message: 'Unauthorized' } };
  }

  if (requestedUserId && requestedUserId !== sessionUserId) {
    return { userId: null, error: { message: 'Forbidden' } };
  }

  return { userId: sessionUserId, error: null };
}

/**
 * Kullanıcının tüm bildirimlerini getirir.
 * @param {string} userId
 * @returns {Promise<{data: Array, error: object|null}>}
 */
export async function fetchNotifications(userId) {
  if (!userId) {
    return { data: [], error: null };
  }

  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId, { allowEmpty: true });
  if (authError) {
    return { data: [], error: authError };
  }
  if (!sessionUserId) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', sessionUserId)
    .order('created_at', { ascending: false })
    .limit(50);
  return { data: data || [], error };
}

/**
 * Bildirimleri okundu olarak işaretler.
 * @param {string} userId
 * @param {string[]} notificationIds
 */
export async function markNotificationsRead(userId, notificationIds) {
  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId);
  if (authError) {
    return { error: authError };
  }

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .in('id', notificationIds)
    .eq('user_id', sessionUserId);
  return { error };
}

/**
 * Tek bir bildirimi siler.
 * @param {string} userId
 * @param {string} notificationId
 */
export async function deleteNotificationById(userId, notificationId) {
  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId);
  if (authError) {
    return { error: authError };
  }

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('user_id', sessionUserId);
  return { error };
}
