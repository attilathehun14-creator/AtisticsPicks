import { supabase } from './supabaseClient.js';

// NOTE: Content is returned only by the get_premium_content RPC which verifies
// unlock status server-side. Client-supplied isUnlocked is never trusted.
export const fetchSecureContent = async (analysisId, analysisType) => {
  try {
    const { data, error } = await supabase.rpc('get_premium_content', {
      p_analysis_id: analysisId.trim(),
      p_analysis_type: analysisType.trim(),
    });

    if (error) throw error;
    if (!data) return { data: null, error: new Error('İçerik bulunamadı veya kilit açılmamış') };

    return { data, error: null };
  } catch (error) {
    if (import.meta.env.DEV) console.error('[SecureDataHandler] Error fetching secure content:', error);
    return { data: null, error };
  }
};
