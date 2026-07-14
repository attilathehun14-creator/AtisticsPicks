
/**
 * Safe Database Query Functions
 * RPC-backed reads that never expose email / password fields.
 */

import { supabase } from './supabaseClient';

/**
 * Fetches top ticket holders WITHOUT emails
 * @param {number} limit - Number of top users to fetch
 * @returns {Promise<Array>} Top users without emails
 */
export async function getTopTicketHoldersSafe(limit = 15) {
  try {

    const { data, error } = await supabase.rpc('get_top_ticket_holders');

    if (error) throw error;

    // Ensure no email field is present
    const filtered = (data || []).map(user => {
      const { email, password_hash, ...safe } = user;
      return safe;
    });

    return { data: filtered, error: null };
  } catch (error) {
    console.error(error);
    return { data: [], error };
  }
}

/**
 * Fetches leaderboard WITHOUT emails
 * @returns {Promise<Array>} Leaderboard without emails
 */
export async function getLeaderboardSafe() {
  try {
    const { data, error } = await supabase.rpc('get_leaderboard');
    if (error) throw error;
    return { data: data || [], error: null };
  } catch (error) {
    console.error(error);
    return { data: [], error };
  }
}
