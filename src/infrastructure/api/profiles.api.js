/**
 * Profiles API
 * Tüm profil ile ilgili Supabase sorguları buradan yapılır.
 * Component ve context'ler doğrudan Supabase kullanmaz.
 */
import { supabase } from '@/lib/supabaseClient.js';

const ALLOWED_PROFILE_UPDATE_FIELDS = ['name', 'username', 'avatar_url', 'bio', 'locale', 'timezone', 'preferences'];

async function resolveAuthenticatedUserId(requestedUserId) {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return { userId: null, error };
  }

  const sessionUserId = data?.session?.user?.id || null;
  if (!sessionUserId) {
    return { userId: null, error: { message: 'Unauthorized' } };
  }

  if (requestedUserId && requestedUserId !== sessionUserId) {
    return { userId: null, error: { message: 'Forbidden' } };
  }

  return { userId: sessionUserId, error: null };
}

function buildSafeProfileUpdates(updates = {}) {
  return ALLOWED_PROFILE_UPDATE_FIELDS.reduce((safeUpdates, field) => {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      safeUpdates[field] = updates[field];
    }
    return safeUpdates;
  }, {});
}

/**
 * Kullanıcı profilini ID'ye göre getirir.
 * @param {string} userId
 * @returns {Promise<{data: object|null, error: object|null}>}
 */
export async function fetchProfile(userId) {
  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId);
  if (authError) {
    return { data: null, error: authError };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', sessionUserId)
    .single();
  return { data, error };
}

/**
 * Son giriş zamanını günceller.
 * @param {string} userId
 */
export async function updateLastLogin(userId) {
  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId);
  if (authError) {
    return { error: authError };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', sessionUserId);
  return { error };
}

/**
 * Profil günceller.
 * @param {string} userId
 * @param {object} updates
 */
export async function updateProfile(userId, updates) {
  const { userId: sessionUserId, error: authError } = await resolveAuthenticatedUserId(userId);
  if (authError) {
    return { data: null, error: authError };
  }

  const safeUpdates = buildSafeProfileUpdates(updates);
  const { data, error } = await supabase
    .from('profiles')
    .update(safeUpdates)
    .eq('id', sessionUserId)
    .single();
  return { data, error };
}

export { buildSafeProfileUpdates };
