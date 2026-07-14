import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient.js';

const LS_PREFIX = 'unlock_cache_';

// Global unlock set manager — used by AuthContext to track all unlocked analyses for the session.
// When called without matchId (global mode), manages the full unlock set.
// When called with matchId (per-match mode), checks a single match's status.
export function useUnlockCache(userId, matchId) {
  // --- Global mode (AuthContext) ---
  const [unlockedSet, setUnlockedSet] = useState(new Set());

  const loadFromCache = useCallback(() => {
    if (!userId) return;
    const key = `${LS_PREFIX}${userId}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      // Only accept arrays of primitive ids — anything else is corrupted cache.
      if (!Array.isArray(parsed)) {
        console.warn('[useUnlockCache] cache shape invalid, discarding');
        localStorage.removeItem(key);
        return;
      }
      const ids = parsed.filter(v => typeof v === 'string' || typeof v === 'number');
      setUnlockedSet(new Set(ids));
    } catch (e) {
      console.warn('[useUnlockCache] cache parse failed, discarding:', e);
      try { localStorage.removeItem(key); } catch (_) { /* ignore */ }
    }
  }, [userId]);

  const syncWithSupabase = useCallback(async (uid) => {
    const id = uid || userId;
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from('unlocked_analyses')
        .select('match_id')
        .eq('user_id', id);
      if (error) throw error;
      if (data) {
        const ids = data.map(r => r.match_id);
        const newSet = new Set(ids);
        setUnlockedSet(newSet);
        try {
          localStorage.setItem(`${LS_PREFIX}${id}`, JSON.stringify(ids));
        } catch (e) { /* ignore */ }
      }
    } catch (e) {
      console.error('[useUnlockCache] syncWithSupabase error:', e);
    }
  }, [userId]);

  const addUnlock = useCallback((id, _unlockedAt) => {
    setUnlockedSet(prev => {
      const next = new Set(prev);
      next.add(id);
      if (userId) {
        try {
          localStorage.setItem(`${LS_PREFIX}${userId}`, JSON.stringify([...next]));
        } catch (e) { /* ignore */ }
      }
      return next;
    });
  }, [userId]);

  const isUnlocked = useCallback((id) => {
    // Per-match mode: check against matchId prop
    if (matchId !== undefined) return matchId === id;
    // Global mode: check against set
    return unlockedSet.has(id);
  }, [unlockedSet, matchId]);

  const clearCache = useCallback(() => {
    setUnlockedSet(new Set());
    if (userId) {
      try {
        localStorage.removeItem(`${LS_PREFIX}${userId}`);
      } catch (e) { /* ignore */ }
    }
  }, [userId]);

  const [singleUnlocked, setSingleUnlocked] = useState(false);
  const [perMatchLoading, setPerMatchLoading] = useState(
    !!(userId && matchId)
  );

  useEffect(() => {
    if (!userId || matchId === undefined) {
      setPerMatchLoading(false);
      return;
    }
    // Always verify against DB — localStorage is only a write-through cache, never a trust source
    setPerMatchLoading(true);
    supabase
      .from('unlocked_analyses')
      .select('match_id')
      .eq('user_id', userId)
      .eq('match_id', matchId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setSingleUnlocked(true);
        }
        setPerMatchLoading(false);
      })
      .catch(() => setPerMatchLoading(false));
  }, [userId, matchId]);

  const setIsUnlocked = useCallback((val) => {
    setSingleUnlocked(val);
  }, []);

  return {
    // Global mode interface (AuthContext)
    unlockedSet,
    loadFromCache,
    syncWithSupabase,
    addUnlock,
    isUnlocked,
    clearCache,
    // Per-match mode interface — boolean, not function
    isUnlockedMatch: singleUnlocked,
    setIsUnlocked,
    loading: perMatchLoading,
    error: null,
  };
}
