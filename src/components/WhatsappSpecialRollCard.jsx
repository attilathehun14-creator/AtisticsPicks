import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CardContent } from '@/components/ui/card';
import { CalendarDays, Clock, Globe2, ShieldAlert, MessageCircle, Star, Sparkles, Crown, TrendingUp, Lock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useUnlock } from '@/contexts/UnlockContext.jsx';
import { useUnlockCache } from '@/hooks/useUnlockCache';
import { useToast } from '@/components/ui/use-toast';
import { AnimatedCounter } from './AnimatedCounter';
import { cn } from '@/lib/utils';
import ConfidenceBar from '@/components/ConfidenceBar';
import { useSecureTicketContent } from '@/hooks/useSecureTicketContent';
import { SecureContentWrapper } from '@/components/SecureContentWrapper';
import ResultBadge from './ResultBadge';
import { getScorePresentation } from '@/lib/scoreSync.js';
import { useGoalAnimation } from '@/hooks/useGoalDetector.js';
import { useExtrapolatedMinute } from '@/hooks/useExtrapolatedMinute';
import { mergeBundleMatches } from '@/lib/mergeBundleMatches.js';
import { useUnlockKickoffGate } from '@/hooks/useUnlockKickoffGate';

const formatRollDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
};

const formatTime = (timeString) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    return `${hours}:${minutes}`;
};

const cleanOdd = (val) => {
    if (!val) return 0;
    const str = String(val).replace(/[+\-\s]/g, '');
    return parseFloat(str) || 0;
};

const getScoreParts = (scoreValue) => {
    const raw = String(scoreValue || '').trim();
    const match = raw.match(/^(\d+)\s*[:\-]\s*(\d+)$/);
    if (!match) return null;

    const home = Number(match[1]);
    const away = Number(match[2]);

    if (Number.isNaN(home) || Number.isNaN(away)) return null;

    return {
        home: String(home),
        away: String(away),
        separator: ':',
        homeWon: home > away,
        awayWon: away > home,
        draw: home === away,
    };
};

const getCategoryTheme = (category) => {
  const normCat = category?.toLowerCase() || '';
  if (normCat.includes('whatsapp')) return { badge: 'category-badge-whatsapp', bg: 'category-bg-whatsapp', border: 'category-border-whatsapp', icon: <MessageCircle className="w-3.5 h-3.5" /> };
  if (normCat.includes('delux')) return { badge: 'category-badge-delux', bg: 'category-bg-delux', border: 'category-border-delux', icon: <Star className="w-3.5 h-3.5" /> };
  if (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) return { badge: 'category-badge-default text-blue-300 border-blue-500/30', bg: 'category-bg-default', border: 'category-border-default', icon: <Sparkles className="w-3.5 h-3.5" /> };
  if (normCat.includes('imza') || normCat.includes('signature')) return { badge: 'category-badge-imza', bg: 'category-bg-imza', border: 'category-border-imza', icon: <Crown className="w-3.5 h-3.5" /> };
  return { badge: 'category-badge-whatsapp', bg: 'category-bg-whatsapp', border: 'category-border-whatsapp', icon: <MessageCircle className="w-3.5 h-3.5" /> };
};

const getLiveStatusPresentation = (matchItem) => {
  const statusCode = Number(
    matchItem?.live_status_code
    ?? matchItem?.match_status
    ?? matchItem?.status_code
    ?? matchItem?.status
  );
  const statusLabel = String(
    matchItem?.live_status_label
    ?? matchItem?.status_label
    ?? matchItem?.match_status_label
    ?? ''
  ).trim();

  // Mirror the MatchCardWrapper style: live → "Canlı 45'" with a red ping
  // dot. Half-time / full-time / postponed get their own tones.
  if (statusCode === 1 || statusCode === 3) {
    const digits = statusLabel.replace(/[^0-9]/g, '');
    const text = digits ? `Canlı ${digits}'` : 'Canlı';
    return { text, tone: 'live' };
  }
  if (statusCode === 2) return { text: 'İY', tone: 'mid' };
  if (statusCode === 4) return { text: 'MS', tone: 'done' };
  if (statusCode === 5) return { text: 'Ertelendi', tone: 'postponed' };

  // Admin result girdiğinde live_status_code 0 kalabilir; resolved ise MS göster.
  const resultStatus = matchItem?.result_status ?? matchItem?.resultStatus;
  if (resultStatus && !['Bekleniyor', '', null, undefined].includes(resultStatus)) {
    return { text: 'MS', tone: 'done' };
  }

  if (statusLabel && statusCode === 0) {
    return { text: statusLabel, tone: 'pending' };
  }

  return { text: 'Başlamadı', tone: 'pending' };
};

// Inner match row for a bundle — uses useGoalAnimation so each row tracks
// its own goal increments. When a goal fires we flash the team-name span
// green, prepend a spinning ⚽, and zoom the scoring side's digit.
const RollMatchRow = React.memo(({ matchItem, finalStatus, displayDate, locked = false }) => {
    const { homeJustScored, awayJustScored, homeJustCancelled, awayJustCancelled } = useGoalAnimation(matchItem);
    const extrapolatedMinute = useExtrapolatedMinute(matchItem);

    const scoreDisplay = getScorePresentation({
        resultStatus: finalStatus,
        matchScore: matchItem.matchScore || matchItem.match_score,
        scoreSyncStatus: matchItem.scoreSyncStatus || matchItem.score_sync_status,
        matchDate: displayDate,
    });
    const scoreParts = getScoreParts(scoreDisplay.value);
    const baseLiveStatus = getLiveStatusPresentation(matchItem);
    const liveStatus = extrapolatedMinute && baseLiveStatus.tone === 'live'
        ? { ...baseLiveStatus, text: `Canlı ${extrapolatedMinute}` }
        : baseLiveStatus;

    const liveStatusCode = Number(matchItem?.live_status_code ?? 0);
    const isLive = [1, 2, 3].includes(liveStatusCode);
    const isFinishedLive = liveStatusCode === 4;
    const homeGoals = Number(matchItem?.live_home_goals);
    const awayGoals = Number(matchItem?.live_away_goals);
    const hasLiveScore = Number.isFinite(homeGoals) && Number.isFinite(awayGoals);
    // Show the live-derived score for any in-play state AND for MS (status 4)
    // where score_sync_worker may not have populated match_score yet.
    const showLiveScore = (isLive || isFinishedLive) && hasLiveScore;
    const showConcludedScore = !showLiveScore && scoreDisplay.show && scoreParts;
    const showScoreInBox = showLiveScore || showConcludedScore;

    const homeName = matchItem.homeTeam || matchItem.home_team;
    const awayName = matchItem.awayTeam || matchItem.away_team;
    const time = matchItem.matchTime ? formatTime(matchItem.matchTime) : (matchItem.match_time ? formatTime(matchItem.match_time) : '00:00');

    // Strict ticket gating: kilitli kullanıcılara hiçbir maç bilgisi
    // gösterilmez (takım adları, skor, canlı dakika, status rozeti hepsi
    // gizli). Sadece saat + lock ikonu kalır. Backend zaten prediction'ı
    // maskeliyor; bu da görsel maskelemeyi tamamlar.
    if (locked) {
        return (
            <div className="rounded-lg md:rounded-2xl border border-slate-700/60 bg-black/30 backdrop-blur-xl px-2 py-1.5 md:px-5 md:py-3 space-y-1 md:space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 flex items-center gap-1 text-[10px] md:text-[12px] font-semibold text-slate-400">
                        <Clock className="h-3 w-3 md:h-3.5 md:w-3.5 text-blue-300" />
                        {time}
                    </span>
                    <Lock className="h-3 w-3 md:h-3.5 md:w-3.5 text-amber-500/70 shrink-0" />
                </div>
                <div className="w-full rounded-xl border border-amber-500/30 bg-slate-900/45 px-2 h-9 md:h-10 flex items-center justify-center">
                    <span className="text-slate-500 text-[11px] md:text-sm tracking-[0.3em] font-semibold">
                        ??? ??? ???
                    </span>
                </div>
            </div>
        );
    }

    const statusBadge = (
        <span className={cn(
            "inline-flex shrink-0 items-center gap-1 md:gap-1.5 rounded-full border px-1.5 md:px-2 py-0.5 text-[8px] md:text-[10px] font-bold tracking-wide uppercase whitespace-nowrap",
            liveStatus.tone === 'live' && "border-blue-500/45 bg-blue-500/15 text-blue-200",
            liveStatus.tone === 'pending' && "border-slate-600 bg-slate-800/60 text-slate-300",
            liveStatus.tone === 'mid' && "border-amber-500/40 bg-amber-500/10 text-amber-300",
            liveStatus.tone === 'done' && "border-blue-500/40 bg-blue-500/10 text-blue-300",
            liveStatus.tone === 'postponed' && "border-red-500/40 bg-red-500/10 text-red-300",
        )}>
            {liveStatus.tone === 'live' && (
                <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping"></span>
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500"></span>
                </span>
            )}
            {liveStatus.text}
        </span>
    );

    return (
        <div className="rounded-lg md:rounded-2xl border border-slate-700/60 bg-black/30 backdrop-blur-xl px-2 py-1.5 md:px-5 md:py-3 space-y-1 md:space-y-1.5">
            {/* Canonical two-row layout per project conventions doc: meta row (saat +
                tahmin + status pill) on top, then team-name box below.
                Frees the full row width for team names on mobile so
                "CF Montréal", "Portland Timbers" etc. don't get
                aggressively truncated. */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                    <span className="shrink-0 flex items-center gap-1 text-[10px] md:text-[12px] font-semibold text-slate-400">
                        <Clock className="h-3 w-3 md:h-3.5 md:w-3.5 text-blue-300" />
                        {time}
                    </span>
                    {!locked && (
                        <span className="truncate text-[10px] md:text-[12px] font-semibold text-blue-300">{matchItem.prediction}</span>
                    )}
                </div>
                {statusBadge}
            </div>
            <div className={cn(
                "w-full rounded-xl border bg-slate-900/45 px-2 h-9 md:h-10 flex items-center justify-center",
                isLive ? "border-blue-500/40" : "border-amber-500/30"
            )}>
                {showScoreInBox ? (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 md:gap-3 w-full text-sm md:text-lg font-bold leading-none tracking-tight">
                        <span className={cn(
                            "text-slate-300 text-right truncate min-w-0 transition-all duration-300",
                            homeJustScored && "text-emerald-400 motion-safe:animate-pulse font-bold",
                            homeJustCancelled && "text-red-400 motion-safe:animate-pulse font-bold line-through decoration-red-400/80"
                        )}>
                            {homeJustScored && <span aria-hidden className="inline-block mr-1 motion-safe:animate-spin motion-safe:[animation-duration:1.67s] leading-none">⚽</span>}
                            {homeJustCancelled && <span aria-hidden className="inline-block mr-1 leading-none">❌</span>}
                            {homeName}
                        </span>
                        <span className="shrink-0 flex items-center gap-1 px-2 py-0.5 md:px-3 md:py-1 rounded-lg tabular-nums font-black text-[15px] md:text-[1.4rem] leading-none border bg-slate-950/70 md:bg-black md:border-amber-500/30 text-white whitespace-nowrap">
                            {showLiveScore ? (
                                <>
                                    <span className={cn(homeJustScored && "goal-score-zoom", homeJustCancelled && "goal-cancel-zoom")}>{homeGoals}</span>
                                    <span className="text-blue-400/70 px-0.5">-</span>
                                    <span className={cn(awayJustScored && "goal-score-zoom", awayJustCancelled && "goal-cancel-zoom")}>{awayGoals}</span>
                                </>
                            ) : (
                                <>
                                    <span>{scoreParts.home}</span>
                                    <span className="text-slate-400 px-0.5">{scoreParts.separator}</span>
                                    <span>{scoreParts.away}</span>
                                </>
                            )}
                        </span>
                        <span className={cn(
                            "text-slate-300 text-left truncate min-w-0 transition-all duration-300",
                            awayJustScored && "text-emerald-400 motion-safe:animate-pulse font-bold",
                            awayJustCancelled && "text-red-400 motion-safe:animate-pulse font-bold line-through decoration-red-400/80"
                        )}>
                            {awayName}
                            {awayJustScored && <span aria-hidden className="inline-block ml-1 motion-safe:animate-spin motion-safe:[animation-duration:1.67s] leading-none">⚽</span>}
                            {awayJustCancelled && <span aria-hidden className="inline-block ml-1 leading-none">❌</span>}
                        </span>
                    </div>
                ) : (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 md:gap-3 w-full text-sm md:text-lg font-bold leading-none tracking-tight">
                        <span className="text-slate-300 text-right truncate min-w-0">{homeName}</span>
                        <span className="shrink-0 flex items-center gap-1 px-2 py-0.5 md:px-3 md:py-1 rounded-lg tabular-nums font-black text-[15px] md:text-[1.4rem] leading-none border bg-slate-950/70 md:bg-black md:border-amber-500/30 text-slate-400 whitespace-nowrap">
                            <span>—</span>
                            <span className="text-slate-500 px-0.5">:</span>
                            <span>—</span>
                        </span>
                        <span className="text-slate-300 text-left truncate min-w-0">{awayName}</span>
                    </div>
                )}
            </div>
        </div>
    );
});
RollMatchRow.displayName = 'RollMatchRow';

export const WhatsappSpecialRollCard = React.memo(({ roll, match_score, result_status, onUnlocked }) => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  
  const auth = useAuth() || {};
  const { user, profile, showLogin } = auth;
  const { unlockAnalysis, verifyUnlockStatus } = useUnlock();
  const safeVerifyUnlockStatus = verifyUnlockStatus || (() => false);
  
  const { toast } = useToast();

  const finalStatus = result_status || roll?.resultStatus || roll?.result_status || 'Bekleniyor';
  const category = roll?.category || 'Whatsapp Special';
  const isRollConcluded = finalStatus !== 'Bekleniyor' && finalStatus !== 'Devam Ediyor';
  const requiredTickets = roll?.requiredTickets || roll?.required_tickets || 0;
  const analysisId = `whatsapp_roll_${roll?.id || 'unknown'}`;
  // Staff override: admin/moderator hep içeriği görür. Backend safe RPC
  // de aynı kontrolü yapar; bu FE bayrağı sadece görsel mizansenin (cam
  // efekti + "Yönetici Görüntülemesi" mesajı) ne zaman render edileceğini
  // belirler. Server kararı bağlayıcı.
  const isStaff = !!user && ['admin', 'moderator'].includes(profile?.role);
  const confidence = roll?.confidence || 0;
  const title = roll?.title || "Atilla Özel Roll";
  const analystName = roll?.analystName || roll?.analyst_name || 'Admin';
  
  const { isUnlockedMatch: cachedUnlocked, setIsUnlocked: setCachedUnlocked } = useUnlockCache(user?.id, analysisId);
  
  const lost = isRollConcluded && (finalStatus === 'Kaybetti' || finalStatus === 'Lost');

  const iddaaRaw = roll?.totalOddIddaa || roll?.total_odd_iddaa;
  const abroadRaw = roll?.totalOddAbroad || roll?.total_odd_abroad;
  const displayIddaa = useMemo(() => cleanOdd(iddaaRaw), [iddaaRaw]);
  const displayAbroad = useMemo(() => cleanOdd(abroadRaw), [abroadRaw]);

  const displayDate = roll?.displayDate || roll?.display_date || roll?.rollDate || roll?.roll_date;
  
  const theme = useMemo(() => getCategoryTheme(category), [category]);

  useEffect(() => {
    if (!roll || !roll.id) return;
    // Strict ticket gating: Ücretsiz dışında her durumda (concluded dahil)
    // ticket unlock şart. result_status'un Kazandı/Kaybetti olması artık
    // otomatik unlock saymaz — ürün kararı.
    if (category === 'Ücretsiz' || cachedUnlocked) {
      setIsUnlocked(true);
      return;
    }
    setIsUnlocked(safeVerifyUnlockStatus(analysisId));
  }, [roll, category, cachedUnlocked, analysisId, safeVerifyUnlockStatus]);

  const { secureContent, isLoading: isSecureLoading, error: secureError } = useSecureTicketContent(
    analysisId,
    'whatsapp_roll',
    isUnlocked && category !== 'Ücretsiz'
  );

  // Always use the shared mergeBundleMatches helper for displayMatches —
  // it enforces the "live fields from live path, premium overlay from
  // secure path" rule. Do not inline the merge logic; the helper is the
  // single barrier against the frozen-snapshot bug.
  const displayMatches = useMemo(
    () => mergeBundleMatches(
      roll?.matches || roll?.whatsapp_roll_matches,
      secureContent?.matches,
    ),
    [roll, secureContent],
  );

  const startTime = useMemo(() => {
    if (roll?.start_time) return roll.start_time;
    if (displayMatches.length > 0) {
      const times = displayMatches.map(m => m.matchTime || m.match_time).filter(Boolean).sort();
      return times[0];
    }
    return null;
  }, [roll?.start_time, displayMatches]);

  // Kickoff cut-off: maç saatinden 1 dakika sonra unlock'a izin verilmez.
  // Ücretsiz kategori bu kuraldan muaf — para zaten alınmıyor.
  const { unlockBlocked: kickoffPassed } = useUnlockKickoffGate(startTime, displayDate);
  const unlockBlocked = kickoffPassed && category !== 'Ücretsiz';

  const handleUnlockRoll = useCallback(async () => {
    if (isUnlocking) return;
    if (cachedUnlocked || safeVerifyUnlockStatus(analysisId)) {
        setIsUnlocked(true);
        return;
    }
    if (!user) {
      if (showLogin) showLogin();
      return;
    }

    setIsUnlocking(true);
    try {
      await unlockAnalysis(analysisId, requiredTickets, 'whatsapp_roll');

      setCachedUnlocked(true);
      setIsUnlocked(true);
      // Section'a "yeniden çek" sinyali: safe RPC unlock'a göre prediction
      // ve takım adlarını/canlı state'i maskelemeyi bırakır. Yoksa kullanıcı
      // unlock sonrası tahmini görse de takım adları null kalır.
      if (typeof onUnlocked === 'function') onUnlocked();
    } catch (error) {
      throw error;
    } finally {
      setIsUnlocking(false);
    }
  }, [isUnlocking, user, profile, requiredTickets, analysisId, unlockAnalysis, showLogin, safeVerifyUnlockStatus, cachedUnlocked, setCachedUnlocked, onUnlocked]);
  
  if (!roll || !roll.id) return null;

  return (
    <div className={cn("w-full corporate-card-bg h-full flex flex-col relative rounded-b-xl shadow-md hover:shadow-lg", theme.bg, theme.border)}>

        <div className={cn("relative px-2 py-1.5 md:p-2.5 border-b flex flex-col items-center bg-slate-900/55 border-slate-700/40")}>

            {/* Inner header removed — status + time + category now render in
                the MatchCardWrapper top bar via desktop_* props passed from
                WhatsappRollSection. */}

            <h2 className={cn("hidden md:block text-center md:text-[1.18rem] font-semibold tracking-tight mb-0 text-slate-50/95 md:leading-snug", lost ? "text-slate-300" : "")}>
                Günün Alternatif Kombinesi
            </h2>
        </div>

        <style>{`
          .mobile-abroad-odd-card {
            animation: mobileAbroadPulseGlow 2.1s ease-in-out infinite;
          }

          .mobile-abroad-odd-card::after {
            content: "";
            position: absolute;
            inset: 0;
            transform: translateX(-135%) skewX(-18deg);
            background: linear-gradient(90deg, transparent 0%, rgba(255, 226, 132, 0.08) 35%, rgba(255, 240, 185, 0.26) 50%, rgba(255, 226, 132, 0.08) 65%, transparent 100%);
            animation: mobileAbroadShine 5.2s ease-in-out infinite;
            pointer-events: none;
          }

          .mobile-abroad-odd-value {
            animation: mobileAbroadValuePop 1.5s cubic-bezier(0.22, 1, 0.36, 1) both;
            transform-origin: center;
            will-change: transform, filter;
          }

          @keyframes mobileAbroadPulseGlow {
            0%, 100% {
              box-shadow: 0 0 0 rgba(250, 204, 21, 0), inset 0 0 0 rgba(250, 204, 21, 0);
            }
            50% {
              box-shadow: 0 0 16px rgba(250, 204, 21, 0.16), inset 0 0 12px rgba(250, 204, 21, 0.08);
            }
          }

          @keyframes mobileAbroadShine {
            0%, 62%, 100% {
              transform: translateX(-135%) skewX(-18deg);
              opacity: 0;
            }
            68% {
              opacity: 1;
            }
            84% {
              transform: translateX(135%) skewX(-18deg);
              opacity: 1;
            }
            92% {
              opacity: 0;
            }
          }

          @keyframes mobileAbroadValuePop {
            0% {
              transform: scale(0.92);
              filter: brightness(0.9);
            }
            55% {
              transform: scale(1.08);
              filter: brightness(1.12);
            }
            100% {
              transform: scale(1);
              filter: brightness(1);
            }
          }
        `}</style>

        <div className="relative z-10 flex-grow">
            <CardContent className="p-2 md:p-5 space-y-1.5 md:space-y-3 flex flex-col h-full">
                
                {/* Standard amber-glow boxes — identical to Kombine. */}
                <div className="grid grid-cols-2 gap-1.5 md:gap-2">
                    <div className="w-full match-card-odd-glow relative overflow-hidden bg-amber-500/10 backdrop-blur-xl border border-amber-400/45 rounded-lg md:rounded-2xl px-1.5 py-1 md:px-3.5 md:py-1.5 flex flex-col items-center justify-center min-h-[56px] md:min-h-[68px] md:shadow-[0_0_24px_rgba(245,158,11,.16)]">
                        <div className="flex items-center gap-1">
                            <TrendingUp className="w-2.5 h-2.5 md:w-3 md:h-3 text-yellow-500" />
                            <span className="text-[8px] md:text-[9px] uppercase font-bold text-yellow-500/90 tracking-[0.18em] md:tracking-[.28em]">İddaa</span>
                        </div>
                        <div className="text-[1.05rem] md:text-[1.5rem] font-extrabold text-yellow-400 tabular-nums leading-none">
                            <AnimatedCounter to={displayIddaa} decimals={2} />
                        </div>
                    </div>
                    <div className="mobile-abroad-odd-card w-full match-card-odd-glow relative overflow-hidden bg-amber-500/10 backdrop-blur-xl border border-amber-400/45 rounded-lg md:rounded-2xl px-1.5 py-1 md:px-3.5 md:py-1.5 flex flex-col items-center justify-center min-h-[56px] md:min-h-[68px] md:shadow-[0_0_24px_rgba(245,158,11,.16)]">
                        <div className="flex items-center gap-1">
                            <Globe2 className="w-2.5 h-2.5 md:w-3 md:h-3 text-yellow-500" />
                            <span className="text-[8px] md:text-[9px] uppercase font-bold text-yellow-500/90 tracking-[0.18em] md:tracking-[.28em]">Yurt Dışı</span>
                        </div>
                        <div className="mobile-abroad-odd-value text-[1.05rem] md:text-[1.5rem] font-extrabold text-yellow-400 tabular-nums leading-none">
                            <AnimatedCounter to={displayAbroad} decimals={2} />
                        </div>
                    </div>
                </div>

                <ConfidenceBar
                    value={confidence}
                    label={`Güven Endeksi: ${confidence}%`}
                    className="mt-1"
                    labelClassName="text-[9px] tracking-[.3em]"
                />

                {/* Match list — unlocked, Ücretsiz veya staff (admin/mod)
                    kullanıcılarda render edilir. Cam efekti kaldırıldı;
                    staff override yalnızca altta "Yönetici Görüntülemesi"
                    bilgi banner'ı ile işaretlenir. */}
                {(isUnlocked || category === 'Ücretsiz' || isStaff) && (
                    <div className="relative space-y-1.5 mt-2">
                        {displayMatches?.map((matchItem, index) => (
                            <RollMatchRow
                                key={matchItem.id || index}
                                matchItem={matchItem}
                                finalStatus={finalStatus}
                                displayDate={displayDate}
                                locked={false}
                            />
                        ))}
                    </div>
                )}

                {/* Unlock CTA (locked) OR analyst credit (unlocked) — wrapper's
                    children are only rendered in the unlocked branch, so the
                    analyst line lives inside while the lock UI is generated by
                    the wrapper itself. */}
                <div className="mt-3">
                    <SecureContentWrapper
                        analysisId={analysisId}
                        requiredTickets={requiredTickets}
                        isUnlocked={isUnlocked}
                        isLoading={isSecureLoading}
                        error={secureError}
                        onUnlock={handleUnlockRoll}
                        isUnlocking={isUnlocking}
                        isConcluded={false}
                        isFree={category === 'Ücretsiz'}
                        unlockBlocked={unlockBlocked}
                        isStaffView={isStaff && !isUnlocked && category !== 'Ücretsiz'}
                        staffHideChildren={true}
                        lockedPlaceholder="KİLİTLİ ROLL"
                        confidence={confidence}
                        analystName={analystName}
                    >
                        <div className="mt-1.5 pt-0.5 flex justify-center">
                            <div className="text-[9px] text-gray-500 font-medium">
                                Analist: {analystName}
                            </div>
                        </div>
                    </SecureContentWrapper>
                </div>

                <div className="mt-1.5 p-1.5 md:p-2 rounded-lg border border-slate-800/80 bg-slate-900/35 relative group/legal overflow-hidden">
                    <div className="flex items-start gap-1.5 md:gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-slate-500 mt-0.5 flex-shrink-0" />
                        <p className="text-[9px] md:text-[10px] leading-tight text-slate-500 font-medium italic">
                            Bu içerik yalnızca Türkiye Cumhuriyeti sınırları dışında ikamet eden üyelerimiz için hazırlanmıştır. 
                            Türkiye Cumhuriyeti sınırları içerisinde oynanması mümkün değildir.
                        </p>
                    </div>
                </div>

            </CardContent>
        </div>
    </div>
  );
});

WhatsappSpecialRollCard.displayName = 'WhatsappSpecialRollCard';
