import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Loader2, TrendingUp, BarChart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

const MonthlyStreakTracker = ({ streakType }) => {
  const [streak, setStreak] = useState({ wins: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const fetchStreakData = async () => {
      setLoading(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

      let query;
      let dateColumn;

      switch (streakType) {
        case 'signature_match':
          query = supabase.from('daily_matches').select('result_status');
          query = query.eq('is_signature_match', true);
          dateColumn = 'match_date';
          break;
        case 'whatsapp_roll':
          query = supabase.from('whatsapp_special_rolls').select('result_status');
          dateColumn = 'roll_date';
          break;
        case 'gunun_kombinesi':
          query = supabase.from('gunun_kombinesi').select('result_status');
          dateColumn = 'kombine_date';
          break;
        default:
          setLoading(false);
          return;
      }

      const { data, error } = await query
        .gte(dateColumn, firstDay)
        .lte(dateColumn, lastDay)
        .in('result_status', ['Kazandı', 'Kaybetti']);

      if (error) {
        console.error('Error fetching streak data:', error);
        setLoading(false);
        return;
      }

      if (data) {
        const wins = data.filter(item => item.result_status === 'Kazandı').length;
        const total = data.length;
        setStreak({ wins, total });
      }

      setLoading(false);
    };

    fetchStreakData();
  }, [streakType]);

  const monthName = new Date().toLocaleString(i18n.language, { month: 'long' });

  if (loading) {
    return (
      <div className="flex items-center text-xs text-slate-400">
        <Loader2 className="h-3 w-3 animate-spin mr-1" />
        <span>{t('monthlyStreak.loading')}</span>
      </div>
    );
  }

  if (streak.total === 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5 }}
      className="flex items-center space-x-2 text-xs font-medium bg-slate-800/50 border border-slate-700/50 px-2 py-1 rounded-full"
    >
      <TrendingUp className="h-3.5 w-3.5 text-green-400" />
      <span className="text-slate-300">{t('monthlyStreak.title', { month: monthName })}:</span>
      <span className="font-bold text-green-400 bg-green-900/50 px-1.5 py-0.5 rounded-md">
        {streak.wins}/{streak.total}
      </span>
    </motion.div>
  );
};

export default MonthlyStreakTracker;