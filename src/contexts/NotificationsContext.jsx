import React, { createContext, useState, useCallback, useContext, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { fetchNotifications as apiFetchNotifications, markNotificationsRead, deleteNotificationById } from '@/infrastructure/api/notifications.api.js';

export const NotificationsContext = createContext(null);

export function NotificationsProvider({ userId, children }) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState(null);
  const audioContextRef = useRef(null);
  const hasPrimedAudioRef = useRef(false);

  const ensureAudioContext = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioCtx();
    }

    const ctx = audioContextRef.current;

    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch (error) {
        console.error('[NotificationsContext] audio context resume failed:', error);
      }
    }

    return ctx;
  }, []);

  const playNotificationTone = useCallback(async () => {
    try {
      const ctx = await ensureAudioContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, now);
      oscillator.frequency.exponentialRampToValueAtTime(1320, now + 0.08);

      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.exponentialRampToValueAtTime(0.153, now + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(now);
      oscillator.stop(now + 0.24);
    } catch (error) {
      console.error('[NotificationsContext] notification tone failed:', error);
    }
  }, [ensureAudioContext]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setError(null);
      return;
    }
    try {
      const { data, error: apiError } = await apiFetchNotifications(userId);
      if (apiError) {
        console.error('[NotificationsContext] fetch failed:', apiError);
        setError(apiError);
        return;
      }
      setNotifications(data);
      setError(null);
    } catch (err) {
      console.error('[NotificationsContext] fetch threw:', err);
      setError(err);
    }
  }, [userId]);

  const markNotificationsAsRead = useCallback(async (notificationIds) => {
    if (!userId || !notificationIds?.length) return;
    try {
      const { error: apiError } = await markNotificationsRead(userId, notificationIds);
      if (apiError) {
        console.error('[NotificationsContext] markRead failed:', apiError);
        setError(apiError);
        return;
      }
      setNotifications(current =>
        current.map(n => notificationIds.includes(n.id) ? { ...n, is_read: true } : n)
      );
    } catch (err) {
      console.error('[NotificationsContext] markRead threw:', err);
      setError(err);
    }
  }, [userId]);

  const deleteNotification = useCallback(async (notificationId) => {
    if (!userId || !notificationId) return;
    const snapshot = notifications;
    try {
      setNotifications(current => current.filter(n => n.id !== notificationId));
      const { error: apiError } = await deleteNotificationById(userId, notificationId);
      if (apiError) {
        // Roll back optimistic update so UI stays consistent with the server.
        console.error('[NotificationsContext] delete failed:', apiError);
        setNotifications(snapshot);
        setError(apiError);
      }
    } catch (err) {
      console.error('[NotificationsContext] delete threw:', err);
      setNotifications(snapshot);
      setError(err);
    }
  }, [userId, notifications]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || hasPrimedAudioRef.current) return;

    const primeAudio = () => {
      hasPrimedAudioRef.current = true;
      ensureAudioContext().catch(() => {});
    };

    window.addEventListener('pointerdown', primeAudio, { once: true });
    return () => window.removeEventListener('pointerdown', primeAudio);
  }, [ensureAudioContext]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!userId) return undefined;

    const channel = supabase
      .channel(`user-notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setNotifications((current) => {
            if (current.some((item) => item.id === payload.new.id)) {
              return current;
            }

            const next = [{ ...payload.new }, ...current].slice(0, 50);
            return next;
          });
          playNotificationTone();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          fetchNotifications();
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications, playNotificationTone]);

  return (
    <NotificationsContext.Provider value={{
      notifications,
      error,
      fetchNotifications,
      markNotificationsAsRead,
      deleteNotification,
      clearNotifications,
    }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
}
