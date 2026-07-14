import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, XCircle, TrendingUp, CalendarDays } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '@/lib/supabaseClient';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

const toLocalISOString = (date) => {
    const pad = (num) => (num < 10 ? '0' : '') + num;
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export function DununIstatistikleri() {
    const [stats, setStats] = useState({ roll: null, kombine: null });
    const [summary, setSummary] = useState({ roll: { won: 0, lost: 0 }, kombine: { won: 0, lost: 0 } });
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState('');
    const [pastDates, setPastDates] = useState([]);

    useEffect(() => {
        const dates = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = 0; i < 6; i++) { 
            const pastDate = new Date(today);
            pastDate.setDate(today.getDate() - (i + 1));
            dates.push(pastDate);
        }
        setPastDates(dates);
        if (dates.length > 0) {
            setSelectedDate(toLocalISOString(dates[0]));
        }
    }, []);

    const fetchStatsForDate = useCallback(async (date) => {
        setLoading(true);
        try {
            const { data: rollData, error: rollError } = await supabase
                .from('whatsapp_special_rolls')
                .select('total_odd_abroad, result_status')
                .eq('roll_date', date)
                .in('result_status', ['Kazandı', 'Kaybetti'])
                .maybeSingle();

            if (rollError) throw rollError;

            const { data: kombineData, error: kombineError } = await supabase
                .from('gunun_kombinesi')
                .select('total_odd_abroad, result_status')
                .eq('kombine_date', date)
                .in('result_status', ['Kazandı', 'Kaybetti'])
                .maybeSingle();

            if (kombineError) throw kombineError;

            setStats({
                roll: rollData ? { status: rollData.result_status, odd: rollData.total_odd_abroad } : null,
                kombine: kombineData ? { status: kombineData.result_status, odd: kombineData.total_odd_abroad } : null,
            });
        } catch (error) {
            console.error("Error fetching daily stats:", error);
            setStats({ roll: null, kombine: null });
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchSummaryStats = useCallback(async () => {
        const sixDaysAgo = new Date();
        sixDaysAgo.setDate(sixDaysAgo.getDate() - 6); 
        const startDate = toLocalISOString(sixDaysAgo);

        try {
            const { data: rollData, error: rollError } = await supabase
                .from('whatsapp_special_rolls')
                .select('result_status')
                .gte('roll_date', startDate)
                .in('result_status', ['Kazandı', 'Kaybetti']);

            if (rollError) throw rollError;

            const { data: kombineData, error: kombineError } = await supabase
                .from('gunun_kombinesi')
                .select('result_status')
                .gte('kombine_date', startDate)
                .in('result_status', ['Kazandı', 'Kaybetti']);

            if (kombineError) throw kombineError;

            const rollSummary = rollData.reduce((acc, item) => {
                if (item.result_status === 'Kazandı') acc.won++;
                else if (item.result_status === 'Kaybetti') acc.lost++;
                return acc;
            }, { won: 0, lost: 0 });

            const kombineSummary = kombineData.reduce((acc, item) => {
                if (item.result_status === 'Kazandı') acc.won++;
                else if (item.result_status === 'Kaybetti') acc.lost++;
                return acc;
            }, { won: 0, lost: 0 });

            setSummary({ roll: rollSummary, kombine: kombineSummary });

        } catch (error) {
            console.error("Error fetching summary stats:", error);
        }
    }, []);

    useEffect(() => {
        if (selectedDate) {
            fetchStatsForDate(selectedDate);
        }
        fetchSummaryStats();
    }, [selectedDate, fetchStatsForDate, fetchSummaryStats]);

    const bothWon = stats.roll?.status === 'Kazandı' && stats.kombine?.status === 'Kazandı';

    const StatRow = ({ title, data, colorClass }) => {
        if (!data) {
            return (
                <div className="flex justify-between items-center p-4 bg-slate-900/60 border border-slate-800/50 rounded-xl">
                    <span className="font-semibold text-sm text-slate-300">{title}</span>
                    <span className="text-xs font-medium text-slate-500 bg-slate-800/50 px-2 py-1 rounded">Veri Yok</span>
                </div>
            );
        }

        const isWon = data.status === 'Kazandı';

        return (
            <div className="flex justify-between items-center p-4 bg-slate-900/60 border border-slate-800/50 rounded-xl transition-all hover:bg-slate-800/60">
                <div>
                    <p className="font-semibold text-sm text-slate-200 mb-1">{title}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Ortalama Oran</p>
                </div>
                <div className="text-right flex flex-col items-end">
                    <div className={`flex items-center justify-end font-bold text-xs px-2 py-0.5 rounded border mb-1 ${isWon ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-red-400 border-red-500/30 bg-red-500/10'}`}>
                        {isWon ? <CheckCircle className="h-3 w-3 mr-1" /> : <XCircle className="h-3 w-3 mr-1" />}
                        {data.status}
                    </div>
                    <p className={`font-black text-lg leading-none ${colorClass}`}>{data.odd ? data.odd.toFixed(2) : 'N/A'}</p>
                </div>
            </div>
        );
    };

    return (
        <Card className={cn(
            "corporate-card-bg border-0 rounded-xl shadow-lg ring-1 ring-blue-900/40",
            bothWon && "ring-2 ring-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)]"
        )}>
            <CardHeader className="p-5 border-b border-blue-900/30 bg-slate-900/40">
                <CardTitle className="text-lg font-bold text-slate-100 flex items-center mb-4">
                    <CalendarDays className="h-5 w-5 mr-2 text-blue-400" />
                    Geçmiş İstatistikler
                </CardTitle>
                <div className="flex flex-wrap justify-start gap-2">
                    {pastDates.map(date => {
                        const dateString = toLocalISOString(date);
                        const isSelected = dateString === selectedDate;
                        return (
                            <Button
                                key={dateString}
                                variant={isSelected ? 'default' : 'outline'}
                                size="sm"
                                className={cn(
                                    "text-xs h-8 px-3 transition-all rounded-md font-semibold",
                                    isSelected 
                                    ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md border-transparent" 
                                    : "bg-slate-900/50 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
                                )}
                                onClick={() => setSelectedDate(dateString)}
                            >
                                {date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                            </Button>
                        );
                    })}
                </div>
            </CardHeader>
            <CardContent className="p-5">
                {loading ? (
                    <div className="space-y-3 animate-pulse">
                        <div className="h-20 bg-slate-800/40 rounded-xl border border-slate-700/50"></div>
                        <div className="h-20 bg-slate-800/40 rounded-xl border border-slate-700/50"></div>
                    </div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                        className="space-y-3"
                    >
                        <StatRow title="Günün Alternatif Kombinesi" data={stats.roll} colorClass="text-blue-400" />
                        <StatRow title="Günün Kombinesi" data={stats.kombine} colorClass="text-cyan-400" />
                    </motion.div>
                )}
                
                <div className="mt-5 pt-5 border-t border-blue-900/30">
                    <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center">
                        <TrendingUp className="h-4 w-4 mr-2 text-blue-400" />
                        Son 6 Günün Özeti
                    </h3>
                    <div className="text-xs text-slate-300 space-y-2 bg-slate-900/50 p-4 rounded-xl border border-slate-800/50">
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-blue-300">Atilla Özel Roll</span>
                            <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-emerald-400">{summary.roll.won}W - <span className="text-red-400">{summary.roll.lost}L</span></span>
                        </div>
                        <div className="w-full h-px bg-slate-800"></div>
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-cyan-300">Günün Kombinesi</span>
                            <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-emerald-400">{summary.kombine.won}W - <span className="text-red-400">{summary.kombine.lost}L</span></span>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}