import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Lock, Star, Sparkles, MessageCircle, Check, X, ChevronDown, ChevronUp, Clock, TrendingUp, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useUnlock } from '@/contexts/UnlockContext.jsx';
import { useUnlockCache } from '@/hooks/useUnlockCache';
import { useToast } from '@/components/ui/use-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { cn, truncateText, getCategoryDisplayLabel } from '@/lib/utils';
import ConfidenceBar from '@/components/ConfidenceBar';
import { useRandomOddsRange } from '@/hooks/useRandomOddsRange';
import { useSecureTicketContent } from '@/hooks/useSecureTicketContent';
import { SecureContentWrapper } from '@/components/SecureContentWrapper';
import ResultBadge from './ResultBadge';

const formatOdds = (oddValue) => {
    if (oddValue === null || oddValue === undefined) return '-.--';
    if (typeof oddValue === 'number') return oddValue.toFixed(2);
    const cleaned = String(oddValue).replace(/[+\-\s]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? '-.--' : num.toFixed(2);
};

const formatDisplayDate = (value) => {
  if (!value) return '';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
};

const getCategoryTheme = (category) => {
  const normCat = category?.toLowerCase() || '';
  if (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) return { badge: 'category-badge-default text-blue-300 border-blue-500/30', bg: 'category-bg-default', border: 'category-border-default', title: 'text-blue-50', icon: <Sparkles className="w-3.5 h-3.5" /> };
  return { badge: 'category-badge-default text-purple-300 border-purple-500/30', bg: 'category-bg-default', border: 'category-border-default', title: 'text-slate-50', icon: <User className="w-3.5 h-3.5" /> };
};

export const PlayerPredictionCard = React.memo(({ prediction }) => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  
  const auth = useAuth() || {};
  const { user, profile, showLogin } = auth;
  const { verifyUnlockStatus, unlockAnalysis } = useUnlock();
  const safeVerifyUnlockStatus = verifyUnlockStatus || (() => false);
  
  const { toast } = useToast();

  const finalStatus = prediction.resultStatus || prediction.result_status || 'Bekleniyor';
  const isPredictionConcluded = prediction && finalStatus && finalStatus !== 'Bekleniyor' && finalStatus !== 'Devam Ediyor';
  const won = isPredictionConcluded && (finalStatus === 'Kazandı' || finalStatus === 'Won');
  const lost = isPredictionConcluded && (finalStatus === 'Kaybetti' || finalStatus === 'Lost');
  
  const requiredTickets = prediction.requiredTickets || prediction.required_tickets || 0;
  const isFree = prediction.category === 'Ücretsiz' || prediction.category === 'ucretsiz' || requiredTickets === 0;

  const analysisId = `player_prediction_${prediction.id}`;
  
  const { isUnlockedMatch: cachedUnlocked, setIsUnlocked: setCachedUnlocked } = useUnlockCache(user?.id, analysisId);

  useEffect(() => {
    if (isPredictionConcluded || isFree || cachedUnlocked) {
        setIsUnlocked(true);
        return;
    }
    setIsUnlocked(safeVerifyUnlockStatus(analysisId));
  }, [analysisId, isPredictionConcluded, isFree, cachedUnlocked, safeVerifyUnlockStatus]);

  const { secureContent, isLoading: isSecureLoading, error: secureError } = useSecureTicketContent(
    analysisId, 
    'player_prediction', 
    isUnlocked && !isFree && !isPredictionConcluded
  );

  const displayContent = secureContent || {
    prediction: prediction.prediction,
    analysis: prediction.analysis,
  };

  const theme = useMemo(() => getCategoryTheme(prediction.category), [prediction.category]);
  const analystName = prediction.analystName || prediction.analyst_name || 'Atilla Arda Bora';

  const truncatedAnalysis = useMemo(() => {
    if (!displayContent?.analysis) return '';
    return truncateText(displayContent.analysis, 2);
  }, [displayContent?.analysis]);
  
  const isAnalysisLong = displayContent?.analysis && displayContent.analysis.length > truncatedAnalysis.length;

  const rawOdd = prediction.odds;
  const displayOdd = useMemo(() => formatOdds(rawOdd), [rawOdd]);
  const { display: oddsRange } = useRandomOddsRange(rawOdd);
  
  const rawTime = prediction.matchTime || prediction.match_time;
  const displayTime = rawTime ? String(rawTime).substring(0, 5) : '00:00';
  const rawDate = prediction.displayDate || prediction.display_date;
  const displayDate = useMemo(() => formatDisplayDate(rawDate), [rawDate]);

  const handleUnlock = useCallback(async () => {
    if (isUnlocking) return;
    if (cachedUnlocked || safeVerifyUnlockStatus(analysisId)) {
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
      await unlockAnalysis(analysisId, requiredTickets, 'player_prediction');

      setCachedUnlocked(true);
      setIsUnlocked(true);
    } catch (error) {
      throw error;
    } finally {
      setIsUnlocking(false);
    }
  }, [isUnlocking, user, profile, requiredTickets, analysisId, unlockAnalysis, showLogin, cachedUnlocked, setCachedUnlocked, safeVerifyUnlockStatus]);

  const toggleExpand = useCallback(() => setIsExpanded(prev => !prev), []);

  if (!prediction || !prediction.id) return null;

  return (
    <div className={cn("w-full corporate-card-bg transition-all duration-300 hover:shadow-md hover:scale-[1.01] h-full shadow-lg rounded-xl overflow-hidden", theme.bg, theme.border)}>
        <div className="relative p-5 sm:p-7 flex flex-col gap-5">
            
            <div className="flex flex-col items-start gap-3">
                <div className="flex flex-wrap items-center gap-3 w-full">
                     {displayDate ? (
                        <div className="px-2.5 py-1 rounded bg-slate-900/80 border border-slate-700/50 text-slate-300 text-xs font-semibold shadow-sm">
                          {displayDate}
                        </div>
                     ) : null}
                     <div className="px-2.5 py-1 rounded bg-slate-900/80 border border-slate-700/50 text-slate-300 font-mono text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        {displayTime}
                     </div>
                     <div className={cn(theme.badge, "uppercase tracking-wider text-[10px]")}>
                        {theme.icon}
                        {getCategoryDisplayLabel(prediction.category) || "Oyuncu Tahmini"}
                     </div>
                     
                     <div className="ml-auto flex items-center gap-1.5 bg-blue-500/10 border border-blue-500/30 px-3 py-1 rounded-md shadow-sm">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                        <span className="text-xs font-bold text-slate-200 tracking-wider">
                           ORAN: <span className="text-blue-300 font-black ml-1">{isUnlocked ? displayOdd : oddsRange}</span>
                        </span>
                     </div>
                </div>

                <div className="flex items-center">
                    <ResultBadge status={finalStatus} />
                </div>
            </div>

            <div className="flex flex-col gap-2 mt-1">
                <div className="min-h-[40px] flex items-center">
                  <div className="w-full rounded-xl border border-slate-700/50 bg-slate-900/45 px-3 py-2">
                    <h2 className={cn("text-center text-lg sm:text-xl font-bold leading-tight tracking-tight", theme.title)}>
                        {prediction.playerName || prediction.player_name}
                    </h2>
                  </div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-5 sm:gap-6 mt-2">
                <div className="flex-1 space-y-4">
                    <div className="mt-2">
                        <SecureContentWrapper
                            analysisId={analysisId}
                            requiredTickets={requiredTickets}
                            isUnlocked={isUnlocked}
                            isLoading={isSecureLoading}
                            error={secureError}
                            onUnlock={handleUnlock}
                            isUnlocking={isUnlocking}
                            isConcluded={isPredictionConcluded}
                            isFree={isFree}
                            lockedPlaceholder="KİLİTLİ OYUNCU TAHMİNİ"
                            confidence={prediction.confidence}
                            analystName={analystName}
                        >
                            <ConfidenceBar value={prediction.confidence} />
                            
                            <div className={cn("mt-4 relative w-full px-4 py-3 rounded-lg border bg-slate-900/50 backdrop-blur-sm transition-all shadow-sm border-slate-700/50")}>
                                <div className="flex items-center justify-between gap-4">
                                    <span className={cn("text-base sm:text-lg font-semibold tracking-tight flex items-center gap-2", theme.title)}>
                                        Tahmin: {displayContent?.prediction}
                                    </span>
                                </div>
                            </div>
                            
                            {displayContent?.analysis && (
                                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-4 pt-4 border-t border-slate-800/50">
                                     <h4 className="text-[11px] font-bold text-muted-foreground uppercase mb-2 flex items-center gap-1.5 tracking-wider">
                                        <MessageCircle className="w-3.5 h-3.5" /> Analist Yorumu
                                     </h4>
                                     <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                                        <AnimatePresence mode="wait">
                                            <motion.div key={isExpanded ? 'expanded' : 'collapsed'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                                                {isExpanded || !isAnalysisLong ? displayContent.analysis : truncatedAnalysis + '...'}
                                            </motion.div>
                                        </AnimatePresence>
                                     </div>
                                     {isAnalysisLong && (
                                         <Button variant="ghost" size="sm" onClick={toggleExpand} className="mt-3 h-8 text-xs font-semibold text-blue-400 hover:text-blue-300 hover:bg-slate-800/50 px-2 -ml-2">
                                            {isExpanded ? <>Daha Az Göster <ChevronUp className="ml-1.5 w-3 h-3" /></> : <>Devamını Oku <ChevronDown className="ml-1.5 w-3 h-3" /></>}
                                         </Button>
                                     )}
                                </motion.div>
                            )}
                            
                            {isUnlocked && (
                                <div className="mt-3 text-xs text-gray-500 text-right font-medium">
                                    Analist: {analystName}
                                </div>
                            )}
                        </SecureContentWrapper>
                    </div>
                </div>

                <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto sm:min-w-[120px] bg-slate-900/80 p-4 rounded-xl border border-slate-700 shadow-md">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mb-1 sm:mb-2 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" />
                        {isUnlocked ? "GÜNCEL ORAN" : "ORAN ARALIĞI"}
                    </p>
                    <div className="relative">
                        <motion.div 
                            key={isUnlocked ? displayOdd : oddsRange}
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.3 }}
                            className="flex flex-col items-end"
                        >
                            <div className="flex items-center gap-2 bg-slate-950/50 px-3 py-1.5 rounded-lg border border-slate-800/80">
                                <span className={cn(
                                    "font-black tracking-tighter tabular-nums leading-none",
                                    isUnlocked ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl text-slate-400",
                                    isUnlocked && won ? "text-green-400 drop-shadow-md" : isUnlocked && lost ? "text-red-400/80" : "text-blue-400 drop-shadow-sm"
                                )}>
                                    {isUnlocked ? displayOdd : oddsRange}
                                </span>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>

        </div>
    </div>
  );
});

PlayerPredictionCard.displayName = 'PlayerPredictionCard';
