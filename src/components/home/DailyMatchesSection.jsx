import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { useHomepageSectionRealtime } from '@/hooks/useHomepageSectionRealtime.js';
import { useGoalDetector } from '@/hooks/useGoalDetector.js';
import { CalendarDays, Crown, Star, Sparkles, MessageCircle } from 'lucide-react';
import { MatchCard } from '@/components/MatchCard.jsx';
import { PreviewMatchCard } from '@/components/PreviewMatchCard.jsx';
import { LoadingPlaceholder, ErrorPlaceholder, NoDataPlaceholder } from '@/components/home/CommonComponents.jsx';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useAuth } from '@/hooks/useAuth.js';
import { sortMatches } from '@/lib/matchSortingUtils.js';
import { MatchCardWrapper } from '@/components/MatchCardWrapper.jsx';
import { matchPassesHomeFilter } from '@/lib/homeFilter.js';
import { getCategoryDisplayLabel } from '@/lib/utils';

const DailyMatchesSection = React.memo(({ selectedDate, homeFilter = 'all', onStatus }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const isMountedRef = useRef(true);
    useEffect(() => () => { isMountedRef.current = false; }, []);

    const fetchData = useCallback(async (showSpinner = true) => {
        if (!selectedDate) return;
        if (showSpinner) setLoading(true);
        setError(null);

        try {
            const dateStr = format(selectedDate, 'yyyy-MM-dd');
            const { data: result, error: fetchError } = await supabase
                .rpc('get_daily_matches_safe', { p_date: dateStr });

            if (fetchError) {
                throw fetchError;
            }

            if (isMountedRef.current) {
                setMatches(result || []);
            }
        } catch (err) {
            console.error("Error fetching Daily Matches:", err);
            if (isMountedRef.current && showSpinner) setError(err);
        } finally {
            if (isMountedRef.current && showSpinner) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        if (!selectedDate) return undefined;
        fetchData(true);
        // Polling kept as a backup if Realtime drops (e.g. brief network
        // partition or supabase channel reconnect window). Interval bumped
        // from 30s -> 60s now that realtime pushes carry most live updates.
        // 20s polling as a fallback in case Realtime drops. Mackolik live
        // sync runs every minute server-side, so the worst-case staleness is
        // mackolik-cron-tick (≤60s) + this poll (≤20s).
        const pollHandle = setInterval(() => fetchData(false), 20000);
        return () => clearInterval(pollHandle);
    }, [selectedDate, fetchData]);

    useHomepageSectionRealtime(['daily_matches'], () => fetchData(false));

    const safeMatches = Array.isArray(matches) ? matches : [];
    useGoalDetector(safeMatches);
    const signatureCount = safeMatches.filter(m => m && (m.category === 'İmza Maçı' || m.isSignatureMatch || m.is_signature_match)).length;

    const sortedMatches = useMemo(() => {
        if (safeMatches.length === 0) return [];
        const sorted = sortMatches(safeMatches);
        return sorted.filter((m) => matchPassesHomeFilter(m, homeFilter));
    }, [safeMatches, homeFilter]);

    const hasData = sortedMatches.length > 0;
    const displayDateString = selectedDate ? format(selectedDate, 'd MMMM yyyy', { locale: tr }) : '';

    const isFilteredEmpty = !!homeFilter && homeFilter !== 'all' && !loading && !error && !hasData;
    const sectionStatus = loading ? 'loading' : isFilteredEmpty ? 'empty' : 'has-data';
    useEffect(() => { onStatus?.(sectionStatus); }, [sectionStatus, onStatus]);

    if (isFilteredEmpty) return null;

    return (
        <div className="space-y-4 w-full">
            <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-row items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-900/60 border border-blue-900/30 shadow-lg relative overflow-hidden backdrop-blur-sm"
            >
                <div
                    className="absolute inset-0 opacity-[0.03]"
                    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='52' height='26' viewBox='0 0 52 26' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill-rule='evenodd'%3E%3Cg fill='%2360a5fa' fill-opacity='0.4'%3E%3Cpath d='M10 10c0-2.21-1.79-4-4-4-3.314 0-6-2.686-6-6h2c0 2.21 1.79 4 4 4 3.314 0 6 2.686 6 6 0 2.21 1.79 4 4 4v2c-3.314 0-6-2.686-6-6 0-2.21-1.79-4-4-4-3.314 0-6-2.686-6-6zm25.464-1.95l8.486 8.486-1.414 1.414-8.486-8.486 1.414-1.414zM41.95 17.536l8.486-8.486 1.414 1.414-8.486 8.486-1.414-1.414zM0 26h52v-2H0v2z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }}
                ></div>

                <div className="relative z-10 flex min-w-0 flex-1 items-center gap-x-2">
                    <h2 className="shrink-0 text-base md:text-lg font-extrabold tracking-tight text-white">
                        {t('homePage.dailyMatches', 'Günün Maçları')}
                    </h2>
                    <span className="text-[11px] text-blue-200/60">·</span>
                    <span className="truncate text-[11px] md:text-xs text-blue-200/70 font-medium">Günün en güvendiğimiz karşılaşmaları</span>
                    {signatureCount > 0 && (
                        <Badge variant="outline" className="hidden md:flex items-center gap-1 border-amber-500/40 text-amber-300 bg-amber-500/10 px-2 py-0.5 shadow-sm">
                            <Crown className="w-3 h-3 text-amber-400" />
                            <span className="text-[9px] font-extrabold uppercase tracking-wide">İmza Maçı</span>
                        </Badge>
                    )}
                </div>

                {displayDateString && (
                    <div className="relative z-10 hidden md:flex shrink-0 items-center text-[11px] md:text-xs font-semibold text-slate-300 bg-slate-950/40 px-2.5 py-1 rounded-md border border-slate-800/60 shadow-sm">
                        <CalendarDays className="h-3.5 w-3.5 mr-1.5 text-blue-400" />
                        {displayDateString}
                    </div>
                )}
            </motion.div>

            <div className="flex flex-col gap-6 w-full relative min-h-[100px]">
                <ErrorBoundary fallback={<ErrorPlaceholder />}>
                    {loading ? (
                        <LoadingPlaceholder count={3} />
                    ) : error ? (
                        <ErrorPlaceholder />
                    ) : hasData ? (
                        sortedMatches.map((match) => {
                            const isSignature = match.category === 'İmza Maçı' || match.isSignatureMatch || match.is_signature_match;
                            const resultStatus = match.resultStatus || match.result_status;
                            const matchScore = match.matchScore || match.match_score;
                            const scoreSyncStatus = match.scoreSyncStatus || match.score_sync_status;
                            const matchDate = match.matchDate || match.match_date;
                            const liveStatusCode = Number(match.live_status_code ?? match.liveStatusCode ?? 0);
                            const isResolved = !['Bekleniyor', null, undefined].includes(resultStatus);
                            const isLive = !isResolved && [1, 2, 3].includes(liveStatusCode);
                            const isMackolikFinishedTop = !isResolved && liveStatusCode === 4;
                            const liveStatusLabel = String(match.live_status_label ?? match.liveStatusLabel ?? '').trim();
                            const liveMinuteLabel = isLive
                                ? (liveStatusCode === 2 ? 'İY' : (/\d$/.test(liveStatusLabel) ? `${liveStatusLabel}'` : (liveStatusLabel || '')))
                                : isMackolikFinishedTop
                                    ? 'MS'
                                    : null;

                            // Check if content is free to bypass preview locks entirely
                            const isFree = match.category === 'Ücretsiz' || match.category === 'ucretsiz' || (match.requiredTickets || match.required_tickets) === 0;
                            const showFullCard = user || isFree;

                            // Desktop top-bar chip data (time + category)
                            const isSig = match.category === 'İmza Maçı' || match.isSignatureMatch || match.is_signature_match;
                            const rawMatchTime = match.matchTime || match.match_time;
                            const displayMatchTime = rawMatchTime ? String(rawMatchTime).substring(0, 5) : '00:00';
                            const desktopMatchTime = (isSig && !user) ? '??:??' : displayMatchTime;
                            const desktopCategoryLabel = getCategoryDisplayLabel(match.category) || 'Maç';
                            const normCat = (match.category || '').toLowerCase();
                            const desktopCategoryClass =
                                normCat.includes('whatsapp') ? 'category-badge-whatsapp' :
                                normCat.includes('delux') ? 'category-badge-delux' :
                                (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) ? 'category-badge-free' :
                                (normCat.includes('imza') || normCat.includes('signature')) ? 'category-badge-imza' :
                                'category-badge-default';
                            const desktopCategoryIcon =
                                normCat.includes('whatsapp') ? <MessageCircle className="w-3 h-3" /> :
                                normCat.includes('delux') ? <Star className="w-3 h-3" /> :
                                (normCat.includes('ücretsiz') || normCat.includes('ucretsiz')) ? <Sparkles className="w-3 h-3 text-[#FFB84D]" /> :
                                (normCat.includes('imza') || normCat.includes('signature')) ? <Crown className="w-3 h-3" /> :
                                <Star className="w-3 h-3" />;

                            return (
                                <motion.div
                                    key={`daily-match-wrap-${match.id}`}
                                    initial={{ opacity: 0, y: 15 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, margin: "-50px" }}
                                >
                                    <MatchCardWrapper
                                        result_status={resultStatus}
                                        match_score={matchScore}
                                        score_sync_status={scoreSyncStatus}
                                        match_date={matchDate}
                                        enable_score_placeholder
                                        is_signature_match={isSignature}
                                        is_live={isLive}
                                        live_minute_label={liveMinuteLabel}
                                        desktop_match_time={desktopMatchTime}
                                        desktop_category_label={desktopCategoryLabel}
                                        desktop_category_icon={desktopCategoryIcon}
                                        desktop_category_class={desktopCategoryClass}
                                        desktop_is_free={isFree}
                                    >
                                        {!showFullCard ? (
                                            <PreviewMatchCard match={match} />
                                        ) : (
                                            <MatchCard 
                                                match={match} 
                                                result_status={resultStatus} 
                                                match_score={matchScore} 
                                            />
                                        )}
                                    </MatchCardWrapper>
                                </motion.div>
                            );
                        })
                    ) : (
                        <NoDataPlaceholder message="Seçilen tarihe ait maç bulunmamaktadır." />
                    )}
                </ErrorBoundary>
            </div>
        </div>
    );
});

DailyMatchesSection.displayName = 'DailyMatchesSection';
export default DailyMatchesSection;
