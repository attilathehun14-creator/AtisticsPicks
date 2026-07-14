import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUnlock } from '@/contexts/UnlockContext.jsx';
import { useUnlockCache } from '@/hooks/useUnlockCache';
import { useTicketBalance } from '@/hooks/useTicketBalance';
import { Lock, Loader2, ShieldAlert, LogIn, UserCircle, TrendingUp, Ticket, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { InsufficientBalanceUI } from '@/components/InsufficientBalanceUI';
import { useToast } from '@/components/ui/use-toast';
import { isProfileStale } from '@/lib/validateProfileData';

export const SecureContentWrapper = ({
  analysisId,
  requiredTickets,
  isUnlocked,
  isLoading,
  error,
  onUnlock,
  isUnlocking,
  isConcluded,
  isFree,
  unlockBlocked = false,
  isStaffView = false,
  staffHideChildren = false,
  lockedPlaceholder = "Kilitli İçerik",
  confidence,
  analystName,
  children
}) => {
  const { user, showLogin, lastProfileFetch, refreshProfile } = useAuth();
  const { verifyUnlockStatus } = useUnlock();
  const { balance: currentBalance, refreshBalance } = useTicketBalance();
  const { toast } = useToast();
  
  const { isUnlockedMatch: cachedUnlocked, setIsUnlocked: setCachedUnlocked, loading: cacheLoading } = useUnlockCache(user?.id, analysisId);
  
  const [localUnlocked, setLocalUnlocked] = useState(isUnlocked);
  const [showSuccess, setShowSuccess] = useState(false);

  const hasKnownBalance = currentBalance !== null && currentBalance !== undefined;
  const isInsufficient = user && hasKnownBalance && currentBalance < requiredTickets;

  useEffect(() => {
      if (user && isProfileStale(lastProfileFetch)) {
          refreshProfile();
      }
  }, [user, lastProfileFetch, refreshProfile]);

  useEffect(() => {
    if (isUnlocked || isFree || isConcluded) {
      setLocalUnlocked(true);
      return;
    }

    if (user && analysisId) {
      // Only trust DB-backed sources: context (unlocked_analyses) or per-match DB check
      const contextUnlocked = verifyUnlockStatus(analysisId);
      if (contextUnlocked || cachedUnlocked) {
        setLocalUnlocked(true);
        if (contextUnlocked) setCachedUnlocked(true);
      } else {
        setLocalUnlocked(false);
      }
    } else if (!user) {
      setLocalUnlocked(false);
      setCachedUnlocked(false);
    }
  }, [isUnlocked, isConcluded, isFree, cachedUnlocked, analysisId, user, verifyUnlockStatus, setCachedUnlocked]);

  const handleUnlockClick = async () => {
    try {
      await onUnlock();
      setCachedUnlocked(true);
      setLocalUnlocked(true);
      setShowSuccess(true);
      
      await refreshBalance();
      
      toast({
        title: "Kilit açıldı başarılar",
        description: "İçerik başarıyla açıldı.",
        className: "bg-emerald-950 border-emerald-500 text-emerald-200",
      });

      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      console.error("Unlock failed:", err);
      toast({
        variant: "destructive",
        title: "Hata",
        description: err.message || "Kilit açılamadı. Lütfen tekrar deneyin.",
      });
    }
  };

  if (isFree) {
    if (isLoading) {
      return (
        <div className="space-y-2 py-2 w-full">
            <Skeleton className="h-6 w-3/4 bg-slate-800/80 rounded" />
            <Skeleton className="h-10 w-full bg-slate-800/80 rounded" />
        </div>
      );
    }
    if (error) {
      return (
        <div className="flex flex-col items-center justify-center py-6 text-slate-500 bg-slate-900/50 rounded-lg border border-slate-800">
            <ShieldAlert className="h-6 w-6 mb-2 text-red-400" />
            <span className="text-xs font-medium">İçerik yüklenemedi.</span>
        </div>
      );
    }
    return <>{children}</>;
  }

  // Staff (admin/moderator) override: ticket harcamadan içeriği görüntüler.
  // Children (varsa premium içerik) doğrudan render edilir; altta "Yönetici
  // Görüntülemesi" mavi/amber bilgi banner'ı. Cam efekti ve watermark
  // kasıtlı yok — sadece bilgilendirme metni.
  if (isStaffView) {
    return (
      <div className="space-y-2">
        {!staffHideChildren && children ? children : null}
        <div className="relative overflow-hidden rounded-xl border border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-slate-900/70 to-amber-950/20 p-3 md:p-3.5 ring-1 ring-blue-500/10">
          <div className="flex flex-col items-center text-center gap-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-500/30 bg-slate-950/40">
              <ShieldCheck className="h-4 w-4 text-blue-300" />
            </div>
            <span className="text-[10px] md:text-[11px] font-black uppercase tracking-[0.16em] text-blue-200">
              Yönetici Görüntülemesi
            </span>
            <p className="text-[10px] md:text-[11px] leading-snug text-slate-400 italic mb-0 max-w-sm">
              Bu içerik kullanıcılar için kilitli. Yönetici yetkinizle ticket
              kullanmadan görüntülüyorsunuz.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const showUnlockSection = !localUnlocked;

  if (isLoading || (user && cacheLoading && !localUnlocked)) {
    return (
      <div className="space-y-2 py-2 w-full">
          <Skeleton className="h-6 w-3/4 bg-slate-800/80 rounded" />
          <Skeleton className="h-10 w-full bg-slate-800/80 rounded" />
      </div>
    );
  }

  if (error && !isConcluded && !isFree) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-slate-500 bg-slate-900/50 rounded-lg border border-slate-800">
          <ShieldAlert className="h-6 w-6 mb-2 text-red-400" />
          <span className="text-xs font-medium">İçerik yüklenemedi. Güvenlik doğrulaması başarısız.</span>
      </div>
    );
  }

  if (!user && (showUnlockSection || isConcluded)) {
    return (
      <div className="flex flex-col items-center justify-center p-3 md:p-3.5 bg-slate-900/80 rounded-xl border border-slate-800 relative overflow-hidden backdrop-blur-sm">
          <Lock className="h-6 w-6 text-slate-500 mb-1.5 drop-shadow-md" />
          <span className="text-base font-black tracking-widest text-slate-200 uppercase mb-2">
            {unlockBlocked ? 'MAÇ BAŞLADI' : (isConcluded ? 'İÇERİĞİ GÖRMEK İÇİN GİRİŞ YAP' : lockedPlaceholder)}
          </span>
          {!isConcluded && !unlockBlocked && (
            <div className="flex flex-wrap items-center justify-center gap-3 mb-2.5 text-xs font-semibold text-slate-300 bg-slate-950/60 px-3 py-1.5 rounded-lg border border-slate-800/80 max-w-sm">
              {analystName && <span className="flex items-center gap-1.5"><UserCircle className="w-3.5 h-3.5 text-blue-400" /> {analystName}</span>}
              {confidence ? <span className="flex items-center gap-1.5 text-emerald-400"><TrendingUp className="w-3.5 h-3.5" /> %{confidence} Güven</span> : null}
              <span className="flex items-center gap-1.5 text-amber-500"><Ticket className="w-3.5 h-3.5" /> {requiredTickets} Ticket Gerekli</span>
            </div>
          )}
          {unlockBlocked ? (
            <span className="text-[10px] md:text-[11px] font-semibold text-red-300/80 normal-case">
              Bu kombine artık ticket ile açılamaz.
            </span>
          ) : (
            <Button
              onClick={() => showLogin('login')}
              className="h-8 px-4 bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] uppercase tracking-wider transition-all shadow-lg"
            >
              <LogIn className="w-3.5 h-3.5 mr-1.5" /> GİRİŞ YAP
            </Button>
          )}
      </div>
    );
  }

  if (showUnlockSection) {
    return (
      <div className="flex flex-col items-center justify-center p-3 md:p-3.5 bg-slate-900/80 rounded-xl border border-slate-800 relative overflow-hidden backdrop-blur-sm">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiLz4KPC9zdmc+')] opacity-20 pointer-events-none"></div>

          <Lock className="h-6 w-6 text-amber-500 mb-1.5 drop-shadow-md" />
          <span className="text-base font-black tracking-widest text-slate-200 uppercase mb-2">{lockedPlaceholder}</span>

          <div className="flex flex-wrap items-center justify-center gap-3 mb-2 text-xs font-semibold text-slate-300 bg-slate-950/60 px-3 py-1.5 rounded-lg border border-slate-800/80 max-w-sm shadow-sm">
            {analystName && <span className="flex items-center gap-1.5"><UserCircle className="w-3.5 h-3.5 text-blue-400" /> {analystName}</span>}
            {confidence ? <span className="flex items-center gap-1.5 text-emerald-400"><TrendingUp className="w-3.5 h-3.5" /> %{confidence} Güven</span> : null}
          </div>
          
          {unlockBlocked ? (
            <div className="w-full sm:w-auto px-4 py-2 flex flex-col items-center justify-center rounded-md border border-red-700/60 bg-red-950/50 text-red-200 text-xs font-bold uppercase tracking-wider">
              <span>Maç başladı</span>
              <span className="text-[10px] font-semibold text-red-300/80 normal-case mt-0.5">Artık ticket ile açılamaz</span>
            </div>
          ) : !hasKnownBalance ? (
            <div className="w-full sm:w-auto h-10 px-6 flex items-center justify-center rounded-md border border-slate-700 bg-slate-800/80 text-slate-300 text-xs font-bold uppercase tracking-wider">
              Bakiye kontrol ediliyor...
            </div>
          ) : isInsufficient ? (
            <InsufficientBalanceUI requiredTickets={requiredTickets} currentBalance={currentBalance} />
          ) : (
            <Button
              onClick={handleUnlockClick}
              disabled={isUnlocking}
              className="h-8 px-4 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-slate-950 font-black text-[11px] uppercase tracking-wider transition-all shadow-lg"
            >
              {isUnlocking ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Lock className="w-3 h-3 mr-1.5" />}
              AÇMAK İÇİN {requiredTickets} TİCKET GEREKLİ
            </Button>
          )}
      </div>
    );
  }

  return (
    <>
      {showSuccess && (
        <div className="mb-4 p-3 bg-emerald-500/20 border border-emerald-500/50 rounded-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          <span className="text-sm font-bold text-emerald-200">Bol Şanslar! İçerik açıldı.</span>
        </div>
      )}
      {children}
    </>
  );
};
