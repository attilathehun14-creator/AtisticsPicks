import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { Megaphone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const NewsBanner = () => {
  const [headlines, setHeadlines] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHeadlines = async () => {
      try {
        const { data, error } = await supabase
          .from('news_headlines')
          .select('id, text')
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setHeadlines(data || []);
      } catch (err) {
        console.error('Error fetching headlines:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHeadlines();
  }, []);

  useEffect(() => {
    if (headlines.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % headlines.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [headlines]);

  if (loading || headlines.length === 0) return null;

  return (
    <div className="w-full">
      {/* News Ticker */}
      <div className="flex-1 relative overflow-hidden bg-slate-900/80 border border-blue-900/30 rounded-xl h-12 flex items-center px-4 backdrop-blur-sm shadow-inner group">
        <div className="flex items-center gap-3 shrink-0 mr-4 border-r border-blue-900/30 pr-4">
          <Megaphone className="w-4 h-4 text-blue-400 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400/80 hidden sm:inline">Son Dakika</span>
        </div>
        
        <div className="relative flex-1 h-full flex items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="absolute inset-0 flex items-center"
            >
              <p className="text-sm font-bold text-slate-100 truncate pr-8 tracking-tight">
                {headlines[currentIndex].text}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute right-4 flex items-center gap-1.5">
           <div className="flex gap-1">
             {headlines.map((_, idx) => (
               <div 
                 key={idx} 
                 className={`h-1 rounded-full transition-all duration-300 ${idx === currentIndex ? 'w-4 bg-blue-500' : 'w-1 bg-slate-700'}`}
               />
             ))}
           </div>
        </div>
      </div>
    </div>
  );
};
