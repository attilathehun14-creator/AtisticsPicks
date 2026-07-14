
/**
 * Secure Unlock Service
 * Provides the ONLY authorized way for frontend to unlock premium content
 * All unlock operations MUST go through this service
 */

import { supabase } from './supabaseClient';


/**
 * Unlocks premium content by calling the secure Edge Function.
 * Ticket cost is read server-side; the client does not supply it.
 */
export async function unlockAnalysis(analysisId, analysisType) {
  if (!analysisId || typeof analysisId !== 'string' || analysisId.trim() === '') {
    return { success: false, error: 'Geçersiz içerik ID' };
  }
  if (!analysisType || typeof analysisType !== 'string' || analysisType.trim() === '') {
    return { success: false, error: 'Geçersiz içerik tipi' };
  }

  try {
    const { data, error } = await supabase.functions.invoke('unlock-analysis', {
      body: {
        analysisId: analysisId.trim(),
        analysisType: analysisType.trim(),
        // ticketCost is intentionally not sent — it is read from DB server-side
      }
    });

    if (error) {
      if (import.meta.env.DEV) console.error('[unlockService] Edge Function error:', error, error?.context, error?.message);
      if (error.message?.includes('Unauthorized')) return { success: false, error: 'Lütfen giriş yapın' };
      if (error.message?.includes('Rate limit')) return { success: false, error: 'Çok fazla deneme yaptınız. Lütfen 1 dakika bekleyin' };
      const detail = error?.context?.errorMessage || error?.message || '';
      return { success: false, error: `Kilit açılamadı: ${detail}` };
    }

    if (data?.success) {
      return { success: true, newTicketBalance: data.newTicketBalance, unlockedAt: data.unlockedAt };
    }

    if (data?.error?.includes('Insufficient tickets')) {
      return { success: false, error: 'Yetersiz ticket bakiyesi', currentBalance: data.currentBalance };
    }

    return { success: false, error: data?.error || 'İçerik kilidi açılamadı' };

  } catch (error) {
    if (import.meta.env.DEV) console.error('[unlockService] Unexpected error:', error);
    return { success: false, error: 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin' };
  }
}

/**
 * Checks if content is already unlocked
 * Uses Supabase RLS to fetch user's unlock records
 * 
 * @param {string} analysisId - ID of the content to check
 * @returns {Promise<boolean>} true if unlocked, false otherwise
 */
export async function checkUnlockStatus(analysisId) {
  if (!analysisId || typeof analysisId !== 'string') {
    return false;
  }

  try {
    const { data, error } = await supabase
      .from('unlocked_analyses')
      .select('id')
      .eq('match_id', analysisId.trim())
      .maybeSingle();

    if (error) {
      if (import.meta.env.DEV) console.error('[unlockService] Error checking unlock status:', error);
      return false;
    }

    return !!data;
  } catch (error) {
    if (import.meta.env.DEV) console.error('[unlockService] Unexpected error checking unlock status:', error);
    return false;
  }
}

/**
 * Fetches all unlocked content IDs for current user
 * Used to populate unlock cache in AuthContext
 * 
 * @returns {Promise<string[]>} Array of unlocked analysis IDs
 */
export async function fetchAllUnlockedAnalyses() {
  try {
    const { data, error } = await supabase
      .from('unlocked_analyses')
      .select('match_id');

    if (error) {
      if (import.meta.env.DEV) console.error('[unlockService] Error fetching unlocked analyses:', error);
      return [];
    }

    return data ? data.map(item => item.match_id) : [];
  } catch (error) {
    if (import.meta.env.DEV) console.error('[unlockService] Unexpected error fetching unlocked analyses:', error);
    return [];
  }
}
