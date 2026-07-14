import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarDays, UserCircle, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { fetchWithTimeout } from '@/lib/fetchWithTimeout.js';
import { cn } from '@/lib/utils';
import { format, subDays, isSameDay } from 'date-fns';
import { tr } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ResultBadge from './ResultBadge';
import { useAuth } from '@/hooks/useAuth';

export function PastResults({ baseDate }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const today = baseDate ? new Date(baseDate) : new Date();
  const [selectedDate, setSelectedDate] = useState(() => subDays(today, 1));
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (baseDate) {
      setSelectedDate(subDays(new Date(baseDate), 1));
    }
  }, [baseDate]);

  const pastDates = Array.from({ length: 6 }, (_, i) => subDays(baseDate ? new Date(baseDate) : new Date(), i + 1));

  const fetchResults = async () => {
    setLoading(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      // Use SECURITY DEFINER RPC: returns prediction only for concluded matches,
      // eliminating column-level exposure via direct table SELECT
      const req = supabase.rpc('get_concluded_matches_with_predictions', { p_date: dateStr });

      const { data, error: matchError } = await fetchWithTimeout(req);

      if (matchError || !data) {
        if (isMounted.current) setResults([]);
        return;
      }

      const formattedMatches = data.map(m => ({
          id: m.id,
          home: m.home_team,
          away: m.away_team,
          prediction: user ? m.prediction : null,
          status: m.result_status,
          time: m.match_time ? m.match_time.slice(0, 5) : '00:00',
          category: m.category,
          confidence: m.confidence,
          odds: m.base_odd,
          analyst: m.analyst_name
      })).sort((a, b) => {
          const aWon = a.status === 'Kazandı' || a.status === 'Won' || a.status === 'Kısmi Kazandı';
          const bWon = b.status === 'Kazandı' || b.status === 'Won' || b.status === 'Kısmi Kazandı';
          if (aWon && !bWon) return -1;
          if (!aWon && bWon) return 1;
          return a.time.localeCompare(b.time);
      });

      if (isMounted.current) setResults(formattedMatches);
    } catch (err) {
      if (isMounted.current) setResults([]);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [selectedDate]);

  const successCount = results.filter(r => r.status === 'Kazandı' || r.status === 'Won' || r.status === 'Kısmi Kazandı').length;
  const totalCount = results.length;
  const successRate = totalCount > 0 ? Math.round((successCount / totalCount) * 100) : 0;

  const getRateColor = (rate) => {
      if (rate >= 70) return 'bg-green-500/20 text-green-400 border-green-500/30';
      if (rate >= 50) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      return 'bg-red-500/20 text-red-400 border-red-500/30';
  };

  const getStatusBorderClass = (status) => {
      const s = status?.toLowerCase() || '';
      if (s.includes('kazandı') && !s.includes('kısmi')) return 'border-l-green-500';
      if (s.includes('kısmi') || s.includes('partial')) return 'border-l-orange-500';
      if (s.includes('kaybetti')) return 'border-l-red-500';
      return 'border-l-slate-500';
  };

  return (
    <Card className="border-0 bg-slate-900/50 backdrop-blur-md shadow-xl overflow-hidden ring-1 ring-white/5">
      <CardHeader className="px-4 py-4 border-b border-white/5 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800/50">
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-orange-500" />
                    <CardTitle className="text-base md:text-lg font-bold text-white tracking-tight">Geçmiş İstatistikler</CardTitle>
                </div>
                {!loading && results.length > 0 && (
                    <div className={cn("px-3 py-1.5 rounded-lg border text-sm font-bold shadow-sm", getRateColor(successRate))}>
                    % {successRate} Başarı
                    </div>
                )}
            </div>

            <div className="flex overflow-x-auto pb-2 -mx-2 px-2 gap-2 scrollbar-none mask-linear-fade">
                {pastDates.map((date) => {
                    const isSelected = isSameDay(date, selectedDate);
                    return (
                        <button
                            key={date.toISOString()}
                            onClick={() => setSelectedDate(date)}
                            className={cn(
                                "flex-shrink-0 flex flex-col items-center justify-center min-w-[60px] h-[50px] rounded-xl transition-all duration-300 border relative overflow-hidden group",
                                isSelected ? "bg-gradient-to-br from-orange-600 to-orange-700 border-orange-500 text-white shadow-lg transform scale-105" : "bg-slate-800/40 border-slate-700/50 text-slate-400 hover:bg-slate-800"
                            )}
                        >
                            <span className="text-[10px] font-bold uppercase opacity-80">{format(date, 'MMM', { locale: tr })}</span>
                            <span className="text-lg font-black leading-none mt-0.5">{format(date, 'd')}</span>
                        </button>
                    )
                })}
            </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 min-h-[200px] bg-slate-950/30">
        <AnimatePresence mode="wait">
        {loading ? (
             <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-3">
                 {[1, 2, 3].map(i => <div key={i} className="h-28 rounded-xl bg-slate-800/50 animate-pulse border border-slate-700/30" />)}
             </motion.div>
        ) : results.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-12 text-center">
                <div className="p-4 rounded-full bg-slate-800/50 mb-3 border border-slate-700 shadow-inner">
                    <CalendarDays className="h-6 w-6 text-slate-500" />
                </div>
                <p className="text-sm text-slate-400">Bu tarihe ait sonuç bulunamadı.</p>
            </motion.div>
        ) : (
            <div className="flex flex-col gap-4">
                {results.map((item, idx) => {
                    const isWin = item.status === 'Kazandı' || item.status === 'Won';
                    return (
                        <motion.div key={item.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: idx * 0.1 }} className={cn("relative overflow-hidden rounded-xl border-l-[6px] bg-slate-900 border-t border-r border-b border-slate-800 shadow-lg", getStatusBorderClass(item.status))}>
                            <div className="relative p-4">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className="px-2 py-1 rounded-md bg-slate-950/80 border border-slate-800 text-slate-400 font-mono text-xs font-bold">{item.time}</div>
                                        <div className="text-[10px] font-bold tracking-widest uppercase text-slate-500 px-2 py-0.5 rounded bg-slate-800/50 border border-slate-700/50">{item.category}</div>
                                    </div>
                                    <ResultBadge status={item.status} />
                                </div>
                                <div className="mb-4 pl-1">
                                    <h3 className="text-lg md:text-xl font-bold text-white leading-tight">{item.home} <span className="text-slate-600 font-light px-1">v</span> {item.away}</h3>
                                    {item.analyst && (
                                        <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-400"><UserCircle className="w-3.5 h-3.5" /><span>{item.analyst}</span></div>
                                    )}
                                </div>
                                <div className="flex items-end justify-between gap-4 pt-2 border-t border-slate-800/50">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-1">Tahmin</p>
                                        <div className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2">
                                          {user
                                            ? <span className="text-sm font-semibold text-slate-200 block truncate">{item.prediction}</span>
                                            : <span className="text-xs text-slate-500 flex items-center gap-1"><Lock className="w-3 h-3" /> Tahminleri görmek için giriş yapın</span>
                                          }
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end min-w-[60px]">
                                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-0.5">Oran</p>
                                        <span className={cn("text-2xl font-black tracking-tighter tabular-nums leading-none", isWin ? "text-green-400" : (item.status.includes('Kısmi') ? "text-orange-400" : "text-red-400"))}>{item.odds ? Number(item.odds).toFixed(2) : '-.--'}</span>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    );
                })}
            </div>
        )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}