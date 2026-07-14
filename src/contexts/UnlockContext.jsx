import React, { createContext, useState, useCallback, useContext } from 'react';
import { unlockAnalysis as unlockViaEdgeFunction } from '@/lib/unlockService';
import { useUnlockCache } from '@/hooks/useUnlockCache';

export const UnlockContext = createContext(null);

export function UnlockProvider({ user, profile, updateLocalTicketBalance, children }) {
  const {
    unlockedSet: unlockedAnalyses,
    loadFromCache,
    syncWithSupabase: syncUnlockCache,
    addUnlock,
    isUnlocked,
    clearCache: clearUnlockCache,
  } = useUnlockCache(user?.id);

  const verifyUnlockStatus = useCallback((id) => {
    if (typeof isUnlocked === 'function') return isUnlocked(id);
    return false;
  }, [isUnlocked]);

  const unlockAnalysis = useCallback(async (analysisId, ticketCost, analysisType) => {
    if (!user || !profile) throw new Error('Kullanıcı girişi yapılmamış.');
    if (verifyUnlockStatus(analysisId)) return;
    if (profile.tickets < ticketCost) throw new Error('Yetersiz ticket.');

    const previousBalance = profile.tickets;
    updateLocalTicketBalance(previousBalance - ticketCost);

    try {
      // Tek yetkili yol: Edge Function
      // ticketCost is read server-side from the DB; do not pass it from the client.
      const result = await unlockViaEdgeFunction(analysisId, analysisType);

      if (result.success) {
        addUnlock(analysisId, result.unlockedAt);
        if (result.newTicketBalance !== undefined) {
          updateLocalTicketBalance(result.newTicketBalance);
        }
        return;
      }

      // Edge Function başarısız — geri al ve hata fırlat
      throw new Error(result.error || 'İçerik kilidi açılamadı. Lütfen tekrar deneyin.');
    } catch (err) {
      updateLocalTicketBalance(previousBalance);
      console.error(err);
      throw err;
    }
  }, [user, profile, verifyUnlockStatus, updateLocalTicketBalance, addUnlock]);

  return (
    <UnlockContext.Provider value={{
      unlockedAnalyses,
      verifyUnlockStatus,
      unlockAnalysis,
      syncUnlockCache,
      loadFromCache,
      clearUnlockCache,
    }}>
      {children}
    </UnlockContext.Provider>
  );
}

export function useUnlock() {
  const ctx = useContext(UnlockContext);
  if (!ctx) throw new Error('useUnlock must be used within UnlockProvider');
  return ctx;
}
