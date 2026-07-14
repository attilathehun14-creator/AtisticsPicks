import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const AnnouncementBanner = ({ className }) => {
  const [announcement, setAnnouncement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const fetchAnnouncement = async () => {
      try {
        const { data, error } = await supabase
          .from('announcements')
          .select('id, title, content, image_url, type, created_at')
          .or('type.is.null,type.eq.banner')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (error && error.code !== 'PGRST116') {
          throw error;
        }

        if (data) {
          setAnnouncement(data);
        }
      } catch (error) {
        console.error('Error fetching announcement:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncement();
  }, []);

  if (loading || !announcement || !isVisible) {
    return null;
  }

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -10, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -10, height: 0 }}
          transition={{ duration: 0.5, ease: "circOut" }}
          className={cn("w-full z-40 h-full", className)}
        >
          <div className="relative group perspective-1000 h-full">
            {/* Ambient Pulse Glow */}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500/50 via-purple-500/50 to-blue-500/50 rounded-xl blur opacity-30 group-hover:opacity-60 transition duration-1000 animate-pulse"></div>
            
            <div className="relative h-full rounded-xl overflow-hidden bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-2xl flex items-center">
              
              {/* Background Gradient & Decoration */}
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900/80 via-transparent to-slate-900/80 pointer-events-none"></div>
              <div className="absolute top-0 right-0 -mt-16 -mr-16 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute bottom-0 left-0 -mb-16 -ml-16 w-48 h-48 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none"></div>
              
              <div className="flex flex-col md:flex-row p-4 md:p-5 gap-4 md:gap-5 items-start md:items-center relative z-10 w-full">
                
                {/* Icon Container */}
                <motion.div 
                  className="flex-shrink-0 relative"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.3 }}
                  whileHover={{ scale: 1.05, rotate: 3 }}
                >
                  <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 shadow-inner flex items-center justify-center relative overflow-hidden group-hover:border-cyan-500/50 transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-purple-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    <Megaphone className="h-5 w-5 text-cyan-400 relative z-10 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]" />
                  </div>
                  
                  <span className="absolute -top-1 -right-1 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-slate-950 shadow-sm"></span>
                  </span>
                </motion.div>

                {/* Text Content */}
                <div className="flex-1 min-w-0 space-y-1 flex flex-col items-center justify-center text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <h3 className="text-base font-bold text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-200 to-slate-400 tracking-tight group-hover:from-cyan-100 group-hover:to-white transition-all duration-300">
                      {announcement.title}
                    </h3>
                    <span className="inline-flex px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-500/30 uppercase tracking-widest shadow-sm">
                      DUYURU
                    </span>
                  </div>
                  <p className="text-xs md:text-xs text-slate-300/90 leading-relaxed font-medium tracking-wide line-clamp-2 md:line-clamp-1 hover:line-clamp-none transition-all text-center">
                    {announcement.content}
                  </p>
                </div>

                {/* Close Button */}
                <div className="absolute top-2 right-2 md:relative md:top-auto md:right-auto md:self-center">
                  <motion.button
                    whileHover={{ scale: 1.1, rotate: 90, backgroundColor: "rgba(255, 255, 255, 0.1)" }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setIsVisible(false)}
                    className="p-1.5 rounded-full text-slate-400/70 hover:text-white transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    aria-label="Duyuruyu Kapat"
                  >
                    <X className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AnnouncementBanner;
