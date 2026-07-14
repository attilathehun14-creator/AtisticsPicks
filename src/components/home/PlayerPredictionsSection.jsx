import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { UserCheck } from 'lucide-react';
import { PlayerPredictionCard } from '@/components/PlayerPredictionCard.jsx';
import { LoadingPlaceholder, ErrorPlaceholder, NoDataPlaceholder } from '@/components/home/CommonComponents.jsx';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

const PlayerPredictionsSection = React.memo(({ selectedDate }) => {
    const { t } = useTranslation();
    const [predictions, setPredictions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let isMounted = true;
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            
            try {
                // Fetch player predictions strictly for the selected date
                const targetDate = format(selectedDate || new Date(), 'yyyy-MM-dd');
                const { data, error: fetchError } = await supabase
                    .rpc('get_player_predictions_safe', { p_date: targetDate });

                if (fetchError) throw fetchError;

                if (isMounted) {
                    setPredictions(data || []);
                }
            } catch (err) {
                console.error("Error fetching Player Predictions:", err);
                if (isMounted) setError(err);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();
        return () => { isMounted = false; };
    }, [selectedDate]);

    const displayDateString = selectedDate ? format(selectedDate, 'd MMMM yyyy', { locale: tr }) : '';
    const hasData = Array.isArray(predictions) && predictions.length > 0;

    // Gün için oyuncu tahmini yoksa bölümü tamamen gizle (header dahil).
    if (!loading && !error && !hasData) return null;

    return (
        <>
            <div className="h-px bg-gradient-to-r from-transparent via-blue-800/20 to-transparent w-full my-4" />
            <div className="space-y-6 w-full py-2">
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl bg-slate-900/60 border border-green-900/30 shadow-lg relative overflow-hidden backdrop-blur-sm"
                >
                    <div
                        className="absolute inset-0 opacity-[0.03]"
                        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='52' height='26' viewBox='0 0 52 26' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill-rule='evenodd'%3E%3Cg fill='%234ade80' fill-opacity='0.4'%3E%3Cpath d='M10 10c0-2.21-1.79-4-4-4-3.314 0-6-2.686-6-6h2c0 2.21 1.79 4 4 4 3.314 0 6 2.686 6 6 0 2.21 1.79 4 4 4v2c-3.314 0-6-2.686-6-6 0-2.21-1.79-4-4-4-3.314 0-6-2.686-6-6zm25.464-1.95l8.486 8.486-1.414 1.414-8.486-8.486 1.414-1.414zM41.95 17.536l8.486-8.486 1.414 1.414-8.486 8.486-1.414-1.414zM0 26h52v-2H0v2z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }}
                    ></div>
                    
                    <div className="relative z-10 flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-white">
                                {t('homePage.playerPredictions', 'Oyuncu Tahminleri')}
                            </h2>
                        </div>
                        <p className="text-sm text-green-200/70 font-medium">Özel oyuncu performans analizleri</p>
                    </div>
                    
                    {displayDateString && (
                        <div className="relative z-10 flex items-center text-sm font-semibold text-slate-300 bg-slate-950/40 px-4 py-2.5 rounded-lg border border-slate-800/60 shadow-sm">
                            <UserCheck className="h-4 w-4 mr-2 text-green-400" />
                            {displayDateString}
                        </div>
                    )}
                </motion.div>

                <div className="flex flex-col gap-6 w-full relative min-h-[50px]">
                    <ErrorBoundary fallback={<ErrorPlaceholder />}>
                        {loading ? (
                            <LoadingPlaceholder count={2} />
                        ) : error ? (
                            <ErrorPlaceholder />
                        ) : predictions && predictions.length > 0 ? (
                            predictions.map((prediction) => (
                                <motion.div 
                                    key={`player-prediction-${prediction.id}`}
                                    initial={{ opacity: 0, y: 15 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, margin: "-50px" }}
                                >
                                    <PlayerPredictionCard prediction={prediction} />
                                </motion.div>
                            ))
                        ) : (
                            <NoDataPlaceholder message="Seçilen tarihe ait oyuncu tahmini bulunmamaktadır." />
                        )}
                    </ErrorBoundary>
                </div>
            </div>
        </>
    );
});

PlayerPredictionsSection.displayName = 'PlayerPredictionsSection';
export default PlayerPredictionsSection;
