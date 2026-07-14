import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, XCircle, Lock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { motion } from 'framer-motion';
import { supabase } from '@/lib/supabaseClient';
import { fetchWithTimeout } from '@/lib/fetchWithTimeout';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

const transformDailyMatchToPastResult = (match) => {
  if (!match) return null;
  return {
    id: `match_${match.id}`,
    match_name: `${match.home_team || 'Ev'} vs ${match.away_team || 'Dep'}`,
    prediction: match.prediction,
    odds: match.base_odd ? match.base_odd.toFixed(2) : 'N/A',
    is_correct: match.result_status === 'Kazandı',
    result_status: match.result_status,
    match_time: match.match_time
  };
};

const toLocalISOString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function NbaPastResults({ baseDate }) {
  const { user } = useAuth();
  const [pastMatches, setPastMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('');
  const [pastDates, setPastDates] = useState([]);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    const dates = [];
    const today = baseDate ? new Date(baseDate) : new Date();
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
  }, [baseDate]);

  const fetchPastResultsData = useCallback(async (date) => {
    if (!date) return;
    if (isMounted.current) setLoading(true);
    
    try {
      const req = supabase.rpc('get_concluded_matches_with_predictions', { p_date: date });
      const { data: dailyMatchesResults, error: dbError } = await fetchWithTimeout(req);

      // Silent fail
      if (dbError || !dailyMatchesResults) {
        if (isMounted.current) setPastMatches([]);
        return;
      }
      
      const nbaMatches = (dailyMatchesResults || []).filter(match => match.category === 'NBA Whatsapp Special');
      const transformedMatches = nbaMatches.map(match => ({
        ...match,
        prediction: user ? match.prediction : null,
      })).map(transformDailyMatchToPastResult).filter(r => r).sort((a, b) => {
        const orderA = a.result_status === 'Kazandı' ? 1 : 3;
        const orderB = b.result_status === 'Kazandı' ? 1 : 3;
        if (orderA !== orderB) return orderA - orderB;
        return (a.match_time || '00:00').localeCompare(b.match_time || '00:00');
      });
      
      if (isMounted.current) setPastMatches(transformedMatches);
    } catch (e) {
      if (isMounted.current) setPastMatches([]);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (selectedDate) fetchPastResultsData(selectedDate);
  }, [selectedDate, fetchPastResultsData]);

  const correctPredictions = pastMatches.filter(match => match.is_correct).length;
  const totalPredictions = pastMatches.length;
  const successRate = totalPredictions > 0 ? Math.round((correctPredictions / totalPredictions) * 100) : 0;

  if (loading && pastMatches.length === 0 && pastDates.length > 0) {
    return (
      <Card className="border-orange-500/20 bg-gradient-to-br from-orange-900/20 to-slate-900/20 animate-pulse">
        <CardHeader className="p-4"><div className="h-5 bg-slate-700 rounded w-3/4 mb-4"></div></CardHeader>
        <CardContent className="p-4 pt-0"><div className="h-8 bg-slate-800/50 rounded-lg mb-3"></div></CardContent>
      </Card>
    );
  }

  // Silent fail: render nothing if no predictions and not loading (hides component smoothly)
  if (totalPredictions === 0 && !loading) {
      return null; 
  }

  return (
    <div className="space-y-6">
      <Card className="border-orange-500/20 bg-gradient-to-br from-orange-900/20 to-slate-900/20">
        <CardHeader className="p-4">
          <CardTitle className="text-base font-bold text-orange-400 flex items-center mb-3">
            <img loading="lazy" alt="Basketball icon" className="h-5 w-5 mr-2" src="https://images.unsplash.com/photo-1689855812766-224321190018" />
            NBA Geçmiş Sonuçlar
          </CardTitle>
          <div className="flex flex-wrap justify-center gap-2">
            {pastDates.map(date => {
              const dateString = toLocalISOString(date);
              const isSelected = dateString === selectedDate;
              return (
                <Button
                  key={dateString}
                  variant={isSelected ? 'default' : 'outline'}
                  size="sm"
                  className={`text-xs h-auto px-3 py-1.5 transition-all ${isSelected ? 'bg-orange-600 hover:bg-orange-700 shadow-lg scale-105' : 'bg-slate-800/50 border-slate-700 hover:bg-slate-700'}`}
                  onClick={() => setSelectedDate(dateString)}
                >
                  {date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                </Button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          <div className="flex items-center justify-between mb-3 p-2 bg-slate-800/50 rounded-lg">
            <span className="text-xs text-muted-foreground">Başarı Oranı</span>
            <span className={`text-lg font-bold ${successRate >= 70 ? 'text-green-400' : successRate >=50 ? 'text-yellow-400' : 'text-red-400'}`}>{successRate}%</span>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {pastMatches.map((match, index) => {
          const hasHighOdds = match.odds !== null && parseFloat(match.odds) >= 1.70;
          return (
            <motion.div key={match.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: index * 0.05 }}>
              <Card className={cn('bg-slate-900/20 border', match.is_correct ? (hasHighOdds ? 'neon-border-pulse' : 'border-green-500/50') : 'border-red-500/50')}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-xs text-white truncate max-w-[70%]">{match.match_name}</span>
                    {match.is_correct ? <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" /> : <XCircle className="h-4 w-4 text-red-500 flex-shrink-0" />}
                  </div>
                  <div className="space-y-0.5 text-xs border-t border-slate-700/50 pt-2 mt-2 flex justify-between">
                    <span className="text-muted-foreground">Tahmin:</span>
                    {user
                      ? <span className="text-orange-400">{match.prediction}</span>
                      : <span className="text-xs text-slate-500 flex items-center gap-1"><Lock className="w-3 h-3" /> Giriş yapın</span>
                    }
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>
    </div>
  );
}
