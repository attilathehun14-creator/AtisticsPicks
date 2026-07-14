import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, TrendingUp, Ticket, Star, Sparkles, MessageCircle, Crown } from 'lucide-react';
import { cn, getCategoryDisplayLabel } from '@/lib/utils';
import ConfidenceBar from '@/components/ConfidenceBar';
import { useRandomOddsRange } from '@/hooks/useRandomOddsRange';
import { useExtrapolatedMinute } from '@/hooks/useExtrapolatedMinute';

const getCategoryTheme = (category) => {
  const normCat = category?.toLowerCase() || '';
  if (normCat.includes('whatsapp')) return { badge: 'category-badge-whatsapp', bg: 'category-bg-whatsapp', border: 'category-border-whatsapp', icon: <MessageCircle className="w-3.5 h-3.5" /> };
  if (normCat.includes('delux')) return { badge: 'category-badge-delux', bg: 'category-bg-delux', border: 'category-border-delux', icon: <Star className="w-3.5 h-3.5" /> };
  if (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) return { badge: 'category-badge-free', bg: 'category-bg-free', border: 'category-border-free', icon: <Sparkles className="w-3.5 h-3.5 text-[#FFB84D]" /> };
  if (normCat.includes('imza') || normCat.includes('signature')) return { badge: 'category-badge-imza', bg: 'category-bg-imza', border: 'category-border-imza', icon: <Crown className="w-3.5 h-3.5" /> };
  return { badge: 'category-badge-default', bg: 'category-bg-default', border: 'category-border-default', icon: <Star className="w-3.5 h-3.5" /> };
};

const formatLiveLabel = (statusCode, statusLabel) => {
    const label = String(statusLabel || '').trim();
    if (label) return /\d$/.test(label) ? `${label}'` : label;
    if (statusCode === 1 || statusCode === 3) return 'Canlı';
    if (statusCode === 2) return 'İY';
    if (statusCode === 4) return 'MS';
    if (statusCode === 5) return 'Ertelendi';
    return null;
};

export const PreviewMatchCard = React.memo(({ match }) => {
    const rawOdd = match.base_odd || match.baseOdd || match.odds;
    const { display: oddsRange } = useRandomOddsRange(rawOdd);

    const theme = useMemo(() => getCategoryTheme(match.category), [match.category]);
    const isFree = match.category === 'Ücretsiz' || match.category === 'ucretsiz';

    // Live state — same fields the logged-in MatchCard consumes. Public live
    // scores are not part of the premium content (anyone can find them on
    // Mackolik); exposing them here just removes the "log in to see what
    // happened" friction. Premium prediction/analysis stays gated by RPC.
    const liveStatusCode = Number(match?.live_status_code ?? 0);
    const liveStatusLabel = String(match?.live_status_label ?? '').trim();
    const isLive = [1, 2, 3].includes(liveStatusCode);
    const isHalfTime = liveStatusCode === 2;
    const isFullTime = liveStatusCode === 4;
    const homeGoals = Number(match?.live_home_goals);
    const awayGoals = Number(match?.live_away_goals);
    const hasScore = Number.isFinite(homeGoals) && Number.isFinite(awayGoals);
    const extrapolatedMinute = useExtrapolatedMinute(match);
    const liveLabel = isLive || isFullTime
        ? (extrapolatedMinute ?? formatLiveLabel(liveStatusCode, liveStatusLabel))
        : null;

    // Per-team goal flash (mirrors futbol24's flash-highlight: 2s pulse on
    // whichever side just scored). Tracks previous goal counts in refs and
    // toggles a state on transition. Sound is fired by the section-level
    // useGoalDetector hook so we don't double-play here.
    const [homeJustScored, setHomeJustScored] = useState(false);
    const [awayJustScored, setAwayJustScored] = useState(false);
    const [homeJustCancelled, setHomeJustCancelled] = useState(false);
    const [awayJustCancelled, setAwayJustCancelled] = useState(false);
    const prevHomeRef = useRef(null);
    const prevAwayRef = useRef(null);
    useEffect(() => {
        const prevHome = prevHomeRef.current;
        const prevAway = prevAwayRef.current;
        const timers = [];
        if (isLive && prevHome != null && Number.isFinite(homeGoals)) {
            if (homeGoals > prevHome) {
                setHomeJustScored(true);
                timers.push(setTimeout(() => setHomeJustScored(false), 10000));
            } else if (homeGoals < prevHome) {
                setHomeJustCancelled(true);
                timers.push(setTimeout(() => setHomeJustCancelled(false), 10000));
            }
        }
        if (isLive && prevAway != null && Number.isFinite(awayGoals)) {
            if (awayGoals > prevAway) {
                setAwayJustScored(true);
                timers.push(setTimeout(() => setAwayJustScored(false), 10000));
            } else if (awayGoals < prevAway) {
                setAwayJustCancelled(true);
                timers.push(setTimeout(() => setAwayJustCancelled(false), 10000));
            }
        }
        if (Number.isFinite(homeGoals)) prevHomeRef.current = homeGoals;
        if (Number.isFinite(awayGoals)) prevAwayRef.current = awayGoals;
        return () => { timers.forEach((t) => clearTimeout(t)); };
    }, [homeGoals, awayGoals, isLive]);

    if (!match || !match.id) return null;

    const showScore = isLive || (isFullTime && hasScore);

    return (
        <div className={cn(
            "relative w-full overflow-hidden rounded-xl border-y border-r shadow-sm select-none",
            isFree ? "border-l-[4px] border-l-[#FF8C00] opacity-100 grayscale-0 pointer-events-auto" : "border-l-[4px] border-l-slate-700/50 border-slate-800/40 opacity-75 grayscale-[20%] pointer-events-none",
            theme.bg,
            theme.border
        )}>
            <div className="p-5 sm:p-7 flex flex-col gap-5">
                <div className="flex items-center justify-between flex-wrap gap-3">
                     {!isFree && (
                         <div className="flex items-center gap-2">
                             <Lock className="w-4 h-4 text-slate-500" />
                             <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400">Kilitli İçerik</span>
                         </div>
                     )}
                     {isFree && (
                         <div className="flex items-center gap-2">
                             <Sparkles className="w-4 h-4 text-[#FFB84D]" />
                             <span className="text-[10px] font-bold tracking-widest uppercase text-[#FFB84D]">Ücretsiz İçerik</span>
                         </div>
                     )}

                     {/* Live status chip — only when there's something live to show */}
                     {liveLabel && (
                         <div className={cn(
                             "flex items-center gap-1.5 px-2.5 py-1 rounded border text-[12.5px] leading-none font-bold uppercase tracking-wider",
                             isLive
                                 ? "border-blue-500/40 bg-blue-500/15 text-blue-300"
                                 : isHalfTime
                                     ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                                     : "border-blue-500/30 bg-blue-500/10 text-blue-200"
                         )}>
                             {isLive && (
                                 <span className="relative flex h-2 w-2">
                                     <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping"></span>
                                     <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                                 </span>
                             )}
                             {liveLabel}
                         </div>
                     )}

                     <div className={cn(theme.badge)}>
                        {theme.icon}
                        {getCategoryDisplayLabel(match.category) || "Maç"}
                     </div>

                     <div className="match-card-odd-glow relative overflow-hidden bg-amber-500/10 backdrop-blur-xl border border-amber-400/45 rounded-lg md:rounded-2xl px-2 py-1 md:px-3 md:py-1.5 flex flex-col items-center justify-center min-h-[44px] md:min-h-[54px] ml-auto shadow-[0_0_18px_rgba(245,158,11,.18)]">
                        <div className="flex items-center gap-1">
                            <TrendingUp className="w-2.5 h-2.5 md:w-3 md:h-3 text-yellow-500" />
                            <span className="text-[8px] md:text-[9px] uppercase font-bold text-yellow-500/90 tracking-[0.18em] md:tracking-[.28em]">Tahmini Oran</span>
                        </div>
                        <div className="text-[0.95rem] md:text-[1.2rem] font-extrabold text-yellow-400 tabular-nums leading-none">
                           {oddsRange}
                        </div>
                     </div>
                </div>

                <div className="flex flex-col gap-1">
                    <div className={cn(
                        "w-full rounded-xl border bg-slate-900/45 px-3 h-9 flex items-center justify-center",
                        isLive ? "border-blue-500/40" : "border-amber-500/30"
                    )}>
                      {showScore && hasScore ? (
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
                                "flex items-center gap-1 px-2 py-0.5 md:px-3 md:py-1 rounded-lg tabular-nums font-black text-base sm:text-lg md:text-[1.4rem] leading-none border",
                                isLive ? "bg-slate-950/70 md:bg-black border-blue-500/40 md:border-amber-500/30 text-white" : "bg-slate-950/70 md:bg-black border-slate-700/60 md:border-amber-500/30 text-white"
                            )}>
                                <span className={cn(homeJustScored && "goal-score-zoom", homeJustCancelled && "goal-cancel-zoom")}>{homeGoals}</span>
                                <span className={isLive ? "text-blue-400/70 px-0.5" : "text-slate-400 px-0.5"}>-</span>
                                <span className={cn(awayJustScored && "goal-score-zoom", awayJustCancelled && "goal-cancel-zoom")}>{awayGoals}</span>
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
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5 sm:gap-6">
                    <div className="flex-1">
                        <ConfidenceBar value={match.confidence} />
                    </div>
                    {!isFree && (
                        <div className="flex items-center justify-center bg-slate-950/40 px-4 py-2 rounded-lg border border-slate-800/50">
                            <Ticket className="w-4 h-4 text-amber-500/70 mr-2" />
                            <span className="text-sm font-bold text-slate-400">{match.requiredTickets || match.required_tickets || 0} Ticket</span>
                        </div>
                    )}
                </div>

                {!isFree && (
                    <div className="mt-2 w-full flex items-center justify-center p-3 rounded-lg border border-slate-700/50 bg-slate-800/30">
                        <Lock className="w-4 h-4 text-slate-400 mr-2" />
                        <span className="text-sm font-medium text-slate-300">Detayları görmek için giriş yapınız</span>
                    </div>
                )}
            </div>
        </div>
    );
});

PreviewMatchCard.displayName = 'PreviewMatchCard';
