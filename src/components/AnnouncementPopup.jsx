import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Megaphone, X } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { useAuth } from '@/hooks/useAuth';

const ANNOUNCEMENT_POPUP_DISMISS_KEY = 'announcement_popup_dismissed_';

export default function AnnouncementPopup() {
  const { user } = useAuth();
  const [announcement, setAnnouncement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isVisible, setIsVisible] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const dismissKey = useMemo(() => {
    if (!announcement?.id) return null;
    const version = announcement.updated_at || announcement.created_at || 'v1';
    return `${ANNOUNCEMENT_POPUP_DISMISS_KEY}${announcement.id}_${version}`;
  }, [announcement?.created_at, announcement?.id, announcement?.updated_at]);

  useEffect(() => {
    let isMounted = true;

    const fetchPopup = async () => {
      try {
        const { data, error } = await supabase.rpc('get_active_popup_announcement');

        if (!isMounted) return;
        if (error) throw error;

        const popup = Array.isArray(data) ? data[0] : data;

        if (!popup) {
          setAnnouncement(null);
          setIsVisible(false);
          return;
        }

        const popupVersion = popup.updated_at || popup.created_at || 'v1';
        const alreadyDismissed = localStorage.getItem(
          `${ANNOUNCEMENT_POPUP_DISMISS_KEY}${popup.id}_${popupVersion}`
        ) === 'true';
        setAnnouncement(popup);
        setImageFailed(false);
        setIsVisible(!alreadyDismissed);
      } catch (error) {
        console.error('Error fetching popup announcement:', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPopup();

    const channel = supabase
      .channel(`popup-announcements:${user?.id || 'guest'}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'popup_announcements',
        },
        async () => {
          await fetchPopup();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!isVisible) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isVisible]);

  const handleClose = () => {
    setIsVisible(false);
    if (dismissKey) {
      localStorage.setItem(dismissKey, 'true');
    }
  };

  if (loading || !announcement) {
    return null;
  }

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-slate-950/88 px-4 py-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="announcement-popup-title"
            className="relative flex h-[65vh] min-h-[24rem] w-[65vw] min-w-[18rem] max-w-[92vw] max-h-[92vh] overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-slate-950 shadow-[0_40px_120px_rgba(2,6,23,0.8)]"
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <button
              type="button"
              onClick={handleClose}
              className="absolute right-4 top-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-slate-950/85 text-slate-200 transition hover:bg-slate-800 hover:text-white"
              aria-label="Duyuruyu kapat"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="grid h-full w-full gap-0 md:grid-cols-[1.05fr_0.95fr]">
              <div className="relative h-full overflow-hidden bg-slate-900">
                {announcement.image_url && !imageFailed ? (
                  <img
                    src={announcement.image_url}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                    loading="eager"
                    onError={() => setImageFailed(true)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.32),_transparent_30%),linear-gradient(135deg,rgba(8,47,73,0.92),rgba(2,6,23,1)_58%,rgba(8,47,73,0.8))]">
                    <div className="flex flex-col items-center gap-4 px-6 text-center text-slate-200">
                      <div className="flex h-20 w-20 items-center justify-center rounded-[1.75rem] border border-cyan-400/30 bg-cyan-400/10 shadow-lg shadow-cyan-950/30">
                        <Megaphone className="h-10 w-10 text-cyan-200" />
                      </div>
                      <span className="text-sm font-semibold uppercase tracking-[0.45em] text-cyan-100/85">
                        Popup Duyuru
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex h-full flex-col justify-center gap-6 overflow-y-auto bg-slate-950 p-6 md:p-10">
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.3em] text-cyan-200">
                  <Megaphone className="h-3.5 w-3.5" />
                  Duyuru
                </div>
                <div className="space-y-4">
                  <h2
                    id="announcement-popup-title"
                    className="mb-0 text-3xl font-extrabold leading-tight text-white md:text-4xl"
                  >
                    {announcement.title}
                  </h2>
                  <p className="mb-0 whitespace-pre-wrap text-base leading-8 text-slate-300 md:text-lg">
                    {announcement.content}
                  </p>
                </div>
                <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center text-sm text-slate-400">
                  Bu pencere, sen sağ üstteki kapatma ikonuna basana kadar ekranda kalır.
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
