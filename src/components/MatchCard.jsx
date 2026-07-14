import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Lock, Star, Sparkles, MessageCircle, Clock, TrendingUp, Crown, ChevronDown, ChevronUp, Target } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useUnlock } from '@/contexts/UnlockContext.jsx';
import { useUnlockCache } from '@/hooks/useUnlockCache';
import { useToast } from '@/components/ui/use-toast';
import { cn, truncateText, getCategoryDisplayLabel } from '@/lib/utils';
import ConfidenceBar from '@/components/ConfidenceBar';
import { useRandomOddsRange } from '@/hooks/useRandomOddsRange';
import { useSecureTicketContent } from '@/hooks/useSecureTicketContent';
import { useExtrapolatedMinute } from '@/hooks/useExtrapolatedMinute';
import { SecureContentWrapper } from '@/components/SecureContentWrapper';
import ResultBadge from './ResultBadge';
import { getScorePresentation } from '@/lib/scoreSync.js';

const formatOdds = (oddValue) => {
    if (oddValue === null || oddValue === undefined) return '-.--';
    if (typeof oddValue === 'number') return oddValue.toFixed(2);
    const cleaned = String(oddValue).replace(/[+\-\s]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? '-.--' : num.toFixed(2);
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
  if (normCat.includes('whatsapp')) return { badge: 'category-badge-whatsapp', bg: 'category-bg-whatsapp', border: 'category-border-whatsapp', title: 'text-purple-50', icon: <MessageCircle className="w-3.5 h-3.5" /> };
  if (normCat.includes('delux')) return { badge: 'category-badge-delux', bg: 'category-bg-delux', border: 'category-border-delux', title: 'text-cyan-50', icon: <Star className="w-3.5 h-3.5" /> };
  if (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) return { badge: 'category-badge-free', bg: 'category-bg-free', border: 'category-border-free', title: 'text-[#FFB84D]', icon: <Sparkles className="w-3.5 h-3.5 text-[#FFB84D]" /> };
  if (normCat.includes('imza') || normCat.includes('signature')) return { badge: 'category-badge-imza', bg: 'category-bg-imza', border: 'category-border-imza', title: 'text-yellow-50', icon: <Crown className="w-3.5 h-3.5" /> };
  return { badge: 'category-badge-default', bg: 'category-bg-default', border: 'category-border-default', title: 'text-slate-50', icon: <Star className="w-3.5 h-3.5" /> };
};

const getLiveStatusPresentation = (match) => {
  const statusCode = Number(
    match?.live_status_code
    ?? match?.match_status
    ?? match?.status_code
    ?? match?.status
  );
  const statusLabel = String(
    match?.live_status_label
    ?? match?.status_label
    ?? match?.match_status_label
    ?? ''
  ).trim();

  if (statusLabel) {
    return /\d$/.test(statusLabel) ? `${statusLabel}'` : statusLabel;
  }
  // Admin result_status girdiğinde live_status_code güncellenmemiş olabilir
  // (Mackolik eşleşmesi yoksa); o durumda da "MS" göster.
  const resultStatus = match?.result_status ?? match?.resultStatus;
  const isResolved = resultStatus && !['Bekleniyor', '', null, undefined].includes(resultStatus);
  if (isResolved) return 'MS';
  if (statusCode === 0) return 'Başlamadı';
  if (statusCode === 1 || statusCode === 3) return 'Canlı';
  if (statusCode === 2) return 'İY';
  if (statusCode === 4) return 'MS';
  if (statusCode === 5) return 'Ertelendi';
  return 'Başlamadı';
};

const getLiveScoreValue = (match) => {
  const home = match?.live_home_goals ?? match?.home_goals ?? match?.liveHomeGoals;
  const away = match?.live_away_goals ?? match?.away_goals ?? match?.liveAwayGoals;
  if (Number.isFinite(Number(home)) && Number.isFinite(Number(away))) {
    return `${Number(home)}:${Number(away)}`;
  }
  const text = String(match?.live_score ?? match?.liveScore ?? '').trim();
  if (text) return text.replace('-', ':');
  const fallbackScore = String(match?.match_score ?? match?.matchScore ?? '').trim();
  if (fallbackScore) return fallbackScore.replace('-', ':');
  return null;
};

const MatchCard = React.memo(({ match, match_score, result_status }) => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(false);
  
  const auth = useAuth() || {};
  const { user, profile, showLogin } = auth;
  const { verifyUnlockStatus, unlockAnalysis } = useUnlock();
  const safeVerifyUnlockStatus = verifyUnlockStatus || (() => false);
  
  const { toast } = useToast();

  const finalStatus = result_status || match.resultStatus || match.result_status || 'Bekleniyor';
  const isMatchConcluded = match && finalStatus && finalStatus !== 'Bekleniyor' && finalStatus !== 'Devam Ediyor';
  const won = isMatchConcluded && (finalStatus === 'Kazandı' || finalStatus === 'Won');
  const lost = isMatchConcluded && (finalStatus === 'Kaybetti' || finalStatus === 'Lost');
  const isSignature = match.category === 'İmza Maçı' || match.isSignatureMatch || match.is_signature_match;
  const scoreDisplay = getScorePresentation({
    resultStatus: finalStatus,
    matchScore: match_score || match.match_score,
    scoreSyncStatus: match.score_sync_status,
    matchDate: match.matchDate || match.match_date,
  });
  const scoreParts = getScoreParts(scoreDisplay.value);
  
  const requiredTickets = match.requiredTickets || match.required_tickets || 0;
  const isFree = match.category === 'Ücretsiz' || match.category === 'ucretsiz' || requiredTickets === 0;
  // Staff override: admin/moderator ticket harcamadan içeriği görür. Server
  // (get_daily_matches_safe) zaten role kontrolü yaparak prediction/analysis
  // döndürür; bu bayrak sadece görsel mizansenin (cam efekti + "Yönetici
  // Görüntülemesi" mesajı) tetiklenmesi için.
  const isStaff = !!user && ['admin', 'moderator'].includes(profile?.role);

  const matchId = useMemo(() => {
      if (match.unlockId) return match.unlockId;
      const type = isSignature ? 'imza_maci' : 'daily_match';
      return `${type}_${match.id}`;
  }, [match.unlockId, isSignature, match.id]);

  const { isUnlockedMatch: cachedUnlocked, setIsUnlocked: setCachedUnlocked } = useUnlockCache(user?.id, matchId);

  useEffect(() => {
    if (isFree || isMatchConcluded || cachedUnlocked) {
        setIsUnlocked(true);
        return;
    }
    setIsUnlocked(safeVerifyUnlockStatus(matchId));
  }, [matchId, isFree, cachedUnlocked, safeVerifyUnlockStatus]);

  const analysisType = isSignature ? 'imza_maci' : 'daily_match';
  const shouldFetchSecureContent = isUnlocked && !isFree && !isMatchConcluded;
  
  const { secureContent, isLoading: isSecureLoading, error: secureError } = useSecureTicketContent(
    matchId, 
    analysisType, 
    shouldFetchSecureContent
  );

  const displayContent = secureContent || {
    prediction: match.prediction,
    analysis: match.analysis,
  };
  const hasLongAnalysis = Boolean(displayContent?.analysis && displayContent.analysis.trim().length > 0);

  const theme = useMemo(() => getCategoryTheme(match.category), [match.category]);
  const analystName = match.analystName || match.analyst_name || 'Admin';

  const rawOdd = match.base_odd || match.baseOdd || match.odds;
  const displayOdd = useMemo(() => formatOdds(rawOdd), [rawOdd]);
  const { display: oddsRange } = useRandomOddsRange(rawOdd);
  
  const rawTime = match.matchTime || match.match_time;
  const displayTime = rawTime ? String(rawTime).substring(0, 5) : '00:00';
  const extrapolatedMinute = useExtrapolatedMinute(match);
  const liveStatusText = extrapolatedMinute ?? getLiveStatusPresentation(match);
  const liveStatusCode = Number(match?.live_status_code ?? match?.liveStatusCode ?? 0);
  const isLive = !isMatchConcluded && [1, 2, 3].includes(liveStatusCode);
  const isHalfTime = !isMatchConcluded && liveStatusCode === 2;
  // Mackolik says MS but local result_status not yet finalized — treat as finished for score display
  const isMackolikFinished = !isMatchConcluded && liveStatusCode === 4;
  const liveScoreRaw = getLiveScoreValue(match);
  const liveScoreParts = (isLive || isMackolikFinished) ? getScoreParts(liveScoreRaw) : null;
  const liveScoreFallback = (isLive || isMackolikFinished) ? (liveScoreRaw || '0:0') : null;

  // Score flash animation when live score changes
  const [flashScore, setFlashScore] = useState(false);
  useEffect(() => {
    if (!isLive || !liveScoreRaw) return;
    setFlashScore(true);
    const timer = setTimeout(() => setFlashScore(false), 800);
    return () => clearTimeout(timer);
  }, [liveScoreRaw, isLive]);

  // Per-team flash highlight — green for a new goal, red+strike for a goal
  // that got reversed. Mirrors futbol24's goalCanceled signal so the user
  // immediately sees a VAR/referee reversal instead of having to refresh.
  const [homeJustScored, setHomeJustScored] = useState(false);
  const [awayJustScored, setAwayJustScored] = useState(false);
  const [homeJustCancelled, setHomeJustCancelled] = useState(false);
  const [awayJustCancelled, setAwayJustCancelled] = useState(false);
  const prevHomeRef = useRef(null);
  const prevAwayRef = useRef(null);
  useEffect(() => {
    const home = Number(match?.live_home_goals);
    const away = Number(match?.live_away_goals);
    const prevHome = prevHomeRef.current;
    const prevAway = prevAwayRef.current;

    const timers = [];
    if (isLive && prevHome != null && Number.isFinite(home)) {
      if (home > prevHome) {
        setHomeJustScored(true);
        timers.push(setTimeout(() => setHomeJustScored(false), 10000));
      } else if (home < prevHome) {
        setHomeJustCancelled(true);
        timers.push(setTimeout(() => setHomeJustCancelled(false), 10000));
      }
    }
    if (isLive && prevAway != null && Number.isFinite(away)) {
      if (away > prevAway) {
        setAwayJustScored(true);
        timers.push(setTimeout(() => setAwayJustScored(false), 10000));
      } else if (away < prevAway) {
        setAwayJustCancelled(true);
        timers.push(setTimeout(() => setAwayJustCancelled(false), 10000));
      }
    }

    if (Number.isFinite(home)) prevHomeRef.current = home;
    if (Number.isFinite(away)) prevAwayRef.current = away;

    return () => { timers.forEach((t) => clearTimeout(t)); };
  }, [match?.live_home_goals, match?.live_away_goals, isLive]);

  const handleUnlock = useCallback(async () => {
    if (isUnlocking) return;
    if (cachedUnlocked || safeVerifyUnlockStatus(matchId)) {
        setIsUnlocked(true);
        return;
    }
    if (!user) {
      if (showLogin) showLogin();
      return;
    }
    
    if ((profile?.tickets ?? 0) < requiredTickets) {
      throw new Error("Yetersiz bakiye");
    }

    setIsUnlocking(true);
    try {
      await unlockAnalysis(matchId, requiredTickets, analysisType);

      setCachedUnlocked(true);
      setIsUnlocked(true);
    } catch (error) {
      throw error;
    } finally {
      setIsUnlocking(false);
    }
  }, [isUnlocking, user, profile, requiredTickets, matchId, analysisType, unlockAnalysis, showLogin, cachedUnlocked, setCachedUnlocked, safeVerifyUnlockStatus]);

  if (!match || !match.id) return null;

  return (
    <div className={cn("w-full corporate-card-bg shadow-md h-full rounded-xl overflow-hidden", theme.bg, theme.border)}>
        <div className="relative p-2.5 sm:p-3 flex flex-col gap-2">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 md:hidden">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <div className="px-2 py-1 rounded-md bg-slate-900/90 border border-slate-600/60 text-slate-100 font-mono text-[11px] sm:text-[10px] font-bold flex items-center gap-1.5 shadow-[0_0_0_1px_rgba(15,23,42,0.35)]">
                                <Clock className={cn("w-3.5 h-3.5 sm:w-3 sm:h-3", isFree ? "text-[#FF8C00]" : "text-blue-300")} />
                                {(isSignature && !isUnlocked && !isStaff) ? '??:??' : displayTime}
                            </div>
                            <div className={cn(theme.badge, "text-[10px] py-0.5")}>
                                {theme.icon}
                                {getCategoryDisplayLabel(match.category) || "Maç"}
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {isLive ? (
                                isHalfTime ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
                                        İY
                                    </div>
                                ) : (
                                    <div className="inline-flex items-center gap-1.5 rounded-md border border-red-500/50 bg-red-500/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-red-300">
                                        <span className="relative flex h-2 w-2">
                                            <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping"></span>
                                            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                                        </span>
                                        Canlı {liveStatusText}
                                    </div>
                                )
                            ) : (
                                <ResultBadge status={finalStatus} type={isSignature ? 'signature' : 'default'} />
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-1">
                        <div className={cn(
                            "w-full rounded-xl border bg-slate-900/45 px-3 h-9 flex items-center justify-center",
                            isLive ? "border-blue-500/40" : "border-amber-500/30"
                        )}>
                        <h2 className={cn("w-full text-center sm:text-left text-[1rem] sm:text-[1.08rem] font-semibold tracking-tight leading-none", theme.title)}>
                            {(isSignature && !isUnlocked && !isStaff) ? (
                                <div className="flex items-center gap-1.5">
                                    <Lock className={cn("w-4 h-4", isSignature ? "text-yellow-500" : "text-slate-400")} />
                                    <span className={cn("tracking-widest", isSignature ? "text-yellow-400/90" : "text-slate-300")}>??? - ???</span>
                                </div>
                            ) : (isLive || isMackolikFinished || (isMatchConcluded && scoreParts)) ? (
                                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 w-full text-lg sm:text-xl font-bold leading-none tracking-tight">
                                    <span className={cn(
                                        "text-slate-300 text-right truncate transition-all duration-300",
                                        homeJustScored && "text-emerald-400 motion-safe:animate-pulse font-bold",
                                        homeJustCancelled && "text-red-400 motion-safe:animate-pulse font-bold line-through decoration-red-400/80"
                                    )}>
                                        {homeJustScored && <span aria-hidden className="inline-block mr-1 motion-safe:animate-spin motion-safe:[animation-duration:1.67s] leading-none">⚽</span>}
                                        {homeJustCancelled && <span aria-hidden className="inline-block mr-1 leading-none">❌</span>}
                                        {match.homeTeam || match.home_team}
                                    </span>
                                    <span className={cn(
                                        "flex items-center gap-1 px-2 py-0.5 md:px-3 md:py-1 rounded-lg tabular-nums font-bold text-base sm:text-lg md:text-[1.4rem] leading-none border bg-slate-950/70 md:bg-black md:border-amber-500/30 text-white transition-transform duration-300",
                                        isLive
                                            ? "border-blue-500/40"
                                            : won
                                                ? "border-green-500/40"
                                                : lost
                                                    ? "border-red-500/40"
                                                    : "border-slate-700/60",
                                        isLive && flashScore && "scale-110 ring-2 ring-blue-400/60"
                                    )}>
                                        {(() => {
                                            const parts = (isLive || isMackolikFinished) ? liveScoreParts : scoreParts;
                                            const sepClass = isLive ? "text-blue-400/70 px-0.5" : won ? "text-green-400/70 px-0.5" : lost ? "text-red-400/70 px-0.5" : "text-slate-400 px-0.5";
                                            if (parts) {
                                                return (
                                                    <>
                                                        <span className={cn(homeJustScored && "goal-score-zoom", homeJustCancelled && "goal-cancel-zoom")}>{parts.home}</span>
                                                        <span className={sepClass}>-</span>
                                                        <span className={cn(awayJustScored && "goal-score-zoom", awayJustCancelled && "goal-cancel-zoom")}>{parts.away}</span>
                                                    </>
                                                );
                                            }
                                            return <span>{(isLive || isMackolikFinished) ? liveScoreFallback : scoreDisplay.value}</span>;
                                        })()}
                                    </span>
                                    <span className={cn(
                                        "text-slate-300 text-left truncate transition-all duration-300",
                                        awayJustScored && "text-emerald-400 motion-safe:animate-pulse font-bold",
                                        awayJustCancelled && "text-red-400 motion-safe:animate-pulse font-bold line-through decoration-red-400/80"
                                    )}>
                                        {match.awayTeam || match.away_team}
                                        {awayJustScored && <span aria-hidden className="inline-block ml-1 motion-safe:animate-spin motion-safe:[animation-duration:1.67s] leading-none">⚽</span>}
                                        {awayJustCancelled && <span aria-hidden className="inline-block ml-1 leading-none">❌</span>}
                                    </span>
                                </div>
                            ) : (
                                <div className="cap-trim text-center text-lg sm:text-xl font-bold leading-none tracking-tight text-slate-300">
                                   {match.homeTeam || match.home_team} <span className="text-slate-500 font-light text-base px-1">vs</span> {match.awayTeam || match.away_team}
                                </div>
                            )}
                        </h2>
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-start justify-center gap-2 sm:justify-end md:hidden">
                <div className="min-w-[112px] rounded-xl border border-amber-500/30 bg-slate-900/88 px-3 py-2">
                    <p className="text-[9px] uppercase font-bold text-slate-400 tracking-widest mb-1 flex items-center gap-1 justify-end">
                        <TrendingUp className="w-2.5 h-2.5" />
                        {isUnlocked ? "GUNCEL ORAN" : "ORAN ARALIGI"}
                    </p>
                    <div className="flex items-center justify-end">
                        <div className="flex min-h-[40px] items-center gap-1.5 bg-slate-950/60 px-3 py-1 rounded-lg border border-slate-800/70">
                            <span className={cn(
                                "font-black tracking-tight tabular-nums leading-none",
                                isUnlocked ? "text-[1.45rem] sm:text-[1.55rem]" : "text-[1rem] sm:text-[1.1rem] text-slate-400",
                                isUnlocked && won ? "text-green-400 drop-shadow-md" :
                                isUnlocked && lost ? "text-red-400/80" :
                                isFree ? "text-[#FFB84D] drop-shadow-sm" : "text-blue-400 drop-shadow-sm"
                            )}>
                                {isUnlocked ? displayOdd : oddsRange}
                            </span>
                        </div>
                    </div>
                </div>
                {scoreDisplay.show && (
                    <div className={cn(
                        "min-w-[96px] rounded-xl border border-slate-700/60 bg-slate-900/88 px-3 py-2",
                        scoreDisplay.pendingLabel && "h-[64px] w-[96px] flex flex-col items-center justify-center px-2 py-1"
                    )}>
                        <p className={cn(
                            "text-[9px] uppercase font-bold text-slate-400 tracking-widest mb-1",
                            scoreDisplay.pendingLabel && "mb-1 text-center text-[8px]"
                        )}>
                            Mac Skoru
                        </p>
                        <div className={cn(
                            "flex items-center justify-end",
                            scoreDisplay.pendingLabel && "w-full justify-center"
                        )}>
                            <div className={cn(
                                "flex min-h-[40px] items-center gap-1.5 bg-slate-950/60 px-3 py-1 rounded-lg border border-slate-800/70",
                                scoreDisplay.pendingLabel && "min-h-0 px-2 py-0.5"
                            )}>
                                <span className={cn(
                                    "font-black tracking-tight tabular-nums leading-none text-[1.28rem] sm:text-[1.36rem]",
                                    scoreDisplay.pendingLabel && "text-[0.95rem] sm:text-[1rem]"
                                )}>
                                    {scoreParts ? (
                                        <>
                                            <span className="text-white">
                                                {scoreParts.home}
                                            </span>
                                            <span className="px-0.5 text-white">
                                                {scoreParts.separator}
                                            </span>
                                            <span className="text-white">
                                                {scoreParts.away}
                                            </span>
                                        </>
                                    ) : (
                                        <span className="text-white">
                                            {scoreDisplay.value}
                                        </span>
                                    )}
                                </span>
                            </div>
                        </div>
                        {scoreDisplay.pendingLabel && (
                            <div className="mt-1 inline-flex h-5 items-center justify-center rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0 text-[8px] font-black uppercase tracking-[0.12em] text-amber-300 text-center whitespace-nowrap">
                                {scoreDisplay.pendingLabel}
                            </div>
                        )}
                    </div>
                )}
            </div>
            </div>

            <div className="mt-0.5">
                <div className="space-y-2">
                    <div className="mt-0.5">
                        <SecureContentWrapper
                            analysisId={matchId}
                            requiredTickets={requiredTickets}
                            isUnlocked={isUnlocked}
                            isLoading={isSecureLoading}
                            error={secureError}
                            onUnlock={handleUnlock}
                            isUnlocking={isUnlocking}
                            isConcluded={isMatchConcluded}
                            isFree={isFree}
                            isStaffView={isStaff && !isUnlocked && !isFree && !isMatchConcluded}
                            lockedPlaceholder="KİLİTLİ TAHMİN"
                            confidence={match.confidence}
                            analystName={analystName}
                        >
                            <ConfidenceBar value={match.confidence} />

                            <div className="mt-2 flex flex-col md:flex-row md:items-stretch md:justify-center gap-2">
                                {/* Ana Tahmin — same size/style as Güncel Oran box on desktop */}
                                <div className={cn("relative w-full md:w-auto md:min-w-[93px] rounded-xl border bg-slate-900/60 backdrop-blur-sm border-amber-500/30 px-2.5 py-2 md:bg-slate-900/88 md:border-amber-500/30 md:px-2 md:py-1")}>
                                    {/* Mobile label */}
                                    <div className="md:hidden mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                        Ana Tahmin
                                    </div>
                                    {/* Desktop label — matches Güncel Oran (icon + centered) */}
                                    <p className="hidden md:flex text-[9px] uppercase font-bold text-slate-400 tracking-widest mb-1 items-center gap-1 justify-center">
                                        <Target className="w-2.5 h-2.5" />
                                        Ana Tahmin
                                    </p>
                                    {/* Mobile: original layout (full width prediction) */}
                                    <div className="md:hidden flex items-center justify-center gap-3">
                                        <span className={cn("text-center text-[13px] sm:text-[14px] font-bold tracking-tight tabular-nums flex items-center justify-center gap-1.5 w-full", theme.title)}>
                                            {displayContent?.prediction}
                                        </span>
                                    </div>
                                    {/* Desktop: prediction value (no inner pill — bg/border removed) */}
                                    <div className="hidden md:flex items-center justify-center">
                                        <span className={cn(
                                            "font-bold tracking-tight tabular-nums leading-none text-[1.05rem]",
                                            theme.title
                                        )}>
                                            {displayContent?.prediction}
                                        </span>
                                    </div>
                                </div>

                                {/* Desktop-only: Güncel Oran box — styled after WhatsappSpecialRoll YURT DIŞI:
                                    soft amber surface + backdrop blur + pulse glow + shine sweep.
                                    Content / text are unchanged (label, icon, value, color logic). */}
                                <div className="match-card-odd-glow hidden md:flex relative overflow-hidden shrink-0 min-w-[93px] flex-col rounded-2xl border border-amber-400/45 bg-amber-500/10 backdrop-blur-xl px-2 py-1 shadow-[0_0_24px_rgba(245,158,11,.16)] min-h-[54px] items-center justify-center">
                                    <div className="flex items-center gap-1">
                                        <TrendingUp className="w-2.5 h-2.5 text-yellow-500" />
                                        <span className="text-[9px] uppercase font-bold text-yellow-500/90 tracking-[.28em]">
                                            {isUnlocked ? "GUNCEL ORAN" : "ORAN ARALIGI"}
                                        </span>
                                    </div>
                                    <div className={cn(
                                        "match-card-odd-value font-black tracking-tight tabular-nums leading-none",
                                        isUnlocked ? "text-[1.5rem]" : "text-[0.95rem] text-slate-400",
                                        isUnlocked && won ? "text-green-400 drop-shadow-md" :
                                        isUnlocked && lost ? "text-red-400/80" :
                                        isUnlocked ? "text-yellow-400" : ""
                                    )}>
                                        {isUnlocked ? displayOdd : oddsRange}
                                    </div>
                                </div>

                            </div>
                            
                            {displayContent?.analysis && (
                                <div className="mt-2 w-full rounded-xl border border-amber-500/30 bg-slate-950/25 px-2.5 py-2">
                                     <div className="mb-1.5 flex items-center justify-between gap-3">
                                        <h4 className="text-[9px] font-bold text-muted-foreground uppercase flex items-center gap-1 tracking-widest">
                                        <MessageCircle className="w-3 h-3" /> Analist Yorumu
                                        </h4>
                                        <span className="text-[10px] text-slate-500 font-medium">Analist: {analystName}</span>
                                     </div>
                                     <div className={cn(
                                        "text-[13px] text-slate-300 leading-[1.75]",
                                        !isAnalysisExpanded && "line-clamp-1 md:line-clamp-none"
                                     )}>
                                        {displayContent.analysis}
                                     </div>
                                     {hasLongAnalysis && (
                                        <button
                                            type="button"
                                            onClick={() => setIsAnalysisExpanded((prev) => !prev)}
                                            className="mt-1.5 inline-flex w-full items-center justify-center gap-1 text-center text-[10px] font-semibold text-slate-400 md:hidden"
                                        >
                                            {isAnalysisExpanded ? <>Daha Az <ChevronUp className="h-3 w-3" /></> : <>Daha Fazla <ChevronDown className="h-3 w-3" /></>}
                                        </button>
                                     )}
                                </div>
                            )}
                        </SecureContentWrapper>
                    </div>
                </div>
            </div>

        </div>

        {/* "Güncel Oran" kutusu animasyonları src/index.css'e taşındı (her kartta
            inline <style> tekrarını önlemek için — görsel birebir aynı). */}
    </div>
  );
});

MatchCard.displayName = 'MatchCard';
export { MatchCard };
