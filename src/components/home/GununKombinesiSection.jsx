import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { useHomepageSectionRealtime } from '@/hooks/useHomepageSectionRealtime.js';
import { useGoalDetector } from '@/hooks/useGoalDetector.js';
import * as GKCardModule from '@/components/GununKombinesiCard.jsx';
import { SectionTitle, LoadingPlaceholder, ErrorPlaceholder, NoDataPlaceholder } from '@/components/home/CommonComponents.jsx';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { format } from 'date-fns';
import { sortMatches } from '@/lib/matchSortingUtils.js';
import { MatchCardWrapper } from '@/components/MatchCardWrapper.jsx';
import { MessageCircle, Star, Sparkles, Crown } from 'lucide-react';
import { motion } from 'framer-motion';
import { bundlePassesHomeFilter } from '@/lib/homeFilter.js';
import { getCategoryDisplayLabel } from '@/lib/utils';

const GununKombinesiCard = GKCardModule.default || GKCardModule.GununKombinesiCard || (() => <div className="text-white p-4 border border-red-500 rounded">GununKombinesiCard Componenti Yüklenemedi</div>);

const GununKombinesiSection = ({ selectedDate, homeFilter = 'all', onStatus }) => {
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
            // SECURITY DEFINER RPC — same reason as the Whatsapp Roll
            // section: inner matches are RLS-blocked for non-unlocked users,
            // so we need a server-side path that returns team names but masks
            // predictions.
            const { data: result, error: fetchError } = await supabase
                .rpc('get_gunun_kombinesi_safe', { p_date: dateStr });

            if (fetchError) {
                throw fetchError;
            }

            if (isMountedRef.current) {
                setData(Array.isArray(result) ? result : []);
            }
        } catch (err) {
            console.error("Error fetching Gunun Kombinesi:", err);
            if (isMountedRef.current && showSpinner) setError(err);
        } finally {
            if (isMountedRef.current && showSpinner) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        if (!selectedDate) return undefined;
        fetchData(true);
        // 20s polling fallback; Realtime parent-bump trigger handles the
        // primary path so updates land within a few seconds.
        const pollHandle = setInterval(() => fetchData(false), 20000);
        return () => clearInterval(pollHandle);
    }, [selectedDate, fetchData]);

    useHomepageSectionRealtime(
        ['gunun_kombinesi', 'gunun_kombinesi_matches'],
        () => fetchData(false),
    );

    const sortedData = useMemo(() => {
        if (!Array.isArray(data)) return [];
        const sorted = sortMatches(data);
        return sorted.filter((b) => bundlePassesHomeFilter(b, homeFilter, (x) => x?.gunun_kombinesi_matches || []));
    }, [data, homeFilter]);

    const flatMatches = useMemo(() => {
        if (!Array.isArray(data)) return [];
        return data.flatMap(k => Array.isArray(k?.gunun_kombinesi_matches) ? k.gunun_kombinesi_matches : []);
    }, [data]);
    useGoalDetector(flatMatches);

    const kombineAnalystName = sortedData.length > 0 ? sortedData[0].analystName || sortedData[0].analyst_name : null;
    const hasData = sortedData.length > 0;

    const isFilteredEmpty = !!homeFilter && homeFilter !== 'all' && !loading && !error && !hasData;
    const sectionStatus = loading ? 'loading' : isFilteredEmpty ? 'empty' : 'has-data';
    useEffect(() => { onStatus?.(sectionStatus); }, [sectionStatus, onStatus]);

    if (isFilteredEmpty) return null;

    return (
        <div className="space-y-4 w-full">
            <SectionTitle
                title={t('homePage.gununKombinesi')}
                borderColor="border-blue-500/20"
                analystName={kombineAnalystName}
                category="Günün Kombinesi"
                streakType="gunun_kombinesi"
            />
            <div className="w-full relative min-h-[100px] mt-2 md:mt-4 flex flex-col gap-6">
                <ErrorBoundary fallback={<ErrorPlaceholder />}>
                    {loading ? <LoadingPlaceholder /> :
                    error ? <ErrorPlaceholder /> :
                        hasData ? sortedData.map(kombine => {
                            const resultStatus = kombine.resultStatus || kombine.result_status;
                            const matchScore = kombine.matchScore || kombine.match_score;

                            const startTime = kombine.start_time || kombine.startTime;
                            const desktopMatchTime = startTime ? String(startTime).substring(0, 5) : null;
                            const desktopCategoryLabel = getCategoryDisplayLabel(kombine.category) || 'Günün Kombinesi';
                            const normCat = (kombine.category || '').toLowerCase();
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
                                    key={`gk-wrap-${kombine.id}`}
                                    initial={{ opacity: 0, y: 15 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, margin: "-50px" }}
                                >
                                    <MatchCardWrapper
                                        result_status={resultStatus}
                                        match_score={matchScore}
                                        is_signature_match={false}
                                        mobileStatusTitle={kombine.title}
                                        desktop_match_time={desktopMatchTime}
                                        desktop_category_label={desktopCategoryLabel}
                                        desktop_category_icon={desktopCategoryIcon}
                                        desktop_category_class={desktopCategoryClass}
                                    >
                                        <GununKombinesiCard
                                            kombine={kombine}
                                            result_status={resultStatus}
                                            match_score={matchScore}
                                            onUnlocked={() => fetchData(false)}
                                        />
                                    </MatchCardWrapper>
                                </motion.div>
                            );
                        }) :
                        <NoDataPlaceholder message="Seçilen tarihe ait Günün Kombinesi bulunmamaktadır." />}
                </ErrorBoundary>
            </div>
        </div>
    );
};

export default React.memo(GununKombinesiSection);
