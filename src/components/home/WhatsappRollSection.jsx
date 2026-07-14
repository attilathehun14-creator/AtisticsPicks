import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { useHomepageSectionRealtime } from '@/hooks/useHomepageSectionRealtime.js';
import { useGoalDetector } from '@/hooks/useGoalDetector.js';
import { WhatsappSpecialRollCard } from '@/components/WhatsappSpecialRollCard.jsx';
import { SectionTitle, LoadingPlaceholder, ErrorPlaceholder, NoDataPlaceholder } from '@/components/home/CommonComponents.jsx';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { format } from 'date-fns';
import { sortMatches } from '@/lib/matchSortingUtils.js';
import { MatchCardWrapper } from '@/components/MatchCardWrapper.jsx';
import { MessageCircle, Star, Sparkles, Crown } from 'lucide-react';
import { motion } from 'framer-motion';
import { bundlePassesHomeFilter } from '@/lib/homeFilter.js';

const WhatsappRollSection = ({ selectedDate, homeFilter = 'all', onStatus }) => {
    const { t } = useTranslation();
    const [data, setData] = useState([]);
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
            // SECURITY DEFINER RPC: returns rolls + inner matches with the
            // prediction column masked server-side for users who haven't
            // unlocked. RLS on whatsapp_roll_matches blocks direct SELECT for
            // pending rolls so we couldn't render team-name boxes via the raw
            // table query.
            const { data: result, error: fetchError } = await supabase
                .rpc('get_whatsapp_rolls_safe', { p_date: dateStr });

            if (fetchError) {
                throw fetchError;
            }

            if (isMountedRef.current) {
                setData(Array.isArray(result) ? result : []);
            }
        } catch (err) {
            if (import.meta.env.DEV) {
                console.error("Error fetching Whatsapp Roll:", err);
            }
            if (isMountedRef.current && showSpinner) setError(err);
        } finally {
            if (isMountedRef.current && showSpinner) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        if (!selectedDate) return undefined;
        fetchData(true);
        // 20s polling fallback; primary update path is Realtime via the
        // parent-bump trigger on whatsapp_special_rolls.
        const pollHandle = setInterval(() => fetchData(false), 20000);
        return () => clearInterval(pollHandle);
    }, [selectedDate, fetchData]);

    useHomepageSectionRealtime(
        ['whatsapp_special_rolls', 'whatsapp_roll_matches'],
        () => fetchData(false),
    );

    const sortedData = useMemo(() => {
        if (!Array.isArray(data)) return [];
        const sorted = sortMatches(data);
        return sorted.filter((r) => bundlePassesHomeFilter(r, homeFilter, (x) => x?.whatsapp_roll_matches || []));
    }, [data, homeFilter]);

    const flatMatches = useMemo(() => {
        if (!Array.isArray(data)) return [];
        return data.flatMap(r => Array.isArray(r?.whatsapp_roll_matches) ? r.whatsapp_roll_matches : []);
    }, [data]);
    useGoalDetector(flatMatches);

    const rollAnalystName = sortedData.length > 0 ? (sortedData[0].analystName || sortedData[0].analyst_name) : null;
    const hasData = sortedData.length > 0;

    const isFilteredEmpty = !!homeFilter && homeFilter !== 'all' && !loading && !error && !hasData;
    const sectionStatus = loading ? 'loading' : isFilteredEmpty ? 'empty' : 'has-data';
    useEffect(() => { onStatus?.(sectionStatus); }, [sectionStatus, onStatus]);

    if (isFilteredEmpty) return null;

    return (
        <div className="space-y-4 w-full">
            <SectionTitle
                title={t('homePage.whatsappRoll')}
                borderColor="border-orange-500/10"
                analystName={rollAnalystName}
                category="Whatsapp Special Roll"
                streakType="whatsapp_roll"
            />
            <div className="w-full relative min-h-[100px] flex flex-col gap-6">
                <ErrorBoundary fallback={<ErrorPlaceholder />}>
                    {loading ? <LoadingPlaceholder /> :
                    error ? <ErrorPlaceholder /> :
                        hasData ? sortedData.map(roll => {
                            const resultStatus = roll.resultStatus || roll.result_status;
                            const matchScore = roll.matchScore || roll.match_score;

                            // Surface category + start time to MatchCardWrapper so the
                            // top-bar shows status + time + category in one centered row
                            // (mirroring the tekli MatchCard layout). Removes the need
                            // for a duplicate header inside WhatsappSpecialRollCard.
                            const startTime = roll.start_time || roll.startTime;
                            const desktopMatchTime = startTime ? String(startTime).substring(0, 5) : null;
                            const desktopCategoryLabel = 'Günün Alternatif Kombinesi'; // yasal: kullanıcıya sabit isim
                            const normCat = (roll.category || '').toLowerCase();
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
                                    key={`wr-wrap-${roll.id}`}
                                    initial={{ opacity: 0, y: 15 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, margin: "-50px" }}
                                >
                                    <MatchCardWrapper
                                        result_status={resultStatus}
                                        match_score={matchScore}
                                        is_signature_match={false}
                                        mobileStatusTitle="Günün Alternatif Kombinesi"
                                        desktop_match_time={desktopMatchTime}
                                        desktop_category_label={desktopCategoryLabel}
                                        desktop_category_icon={desktopCategoryIcon}
                                        desktop_category_class={desktopCategoryClass}
                                    >
                                        <WhatsappSpecialRollCard
                                            roll={roll}
                                            result_status={resultStatus}
                                            match_score={matchScore}
                                            onUnlocked={() => fetchData(false)}
                                        />
                                    </MatchCardWrapper>
                                </motion.div>
                            );
                        }) :
                        <NoDataPlaceholder message="Bugün veri yok" />}
                </ErrorBoundary>
            </div>
        </div>
    );
};

export default React.memo(WhatsappRollSection);
