import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth.js';
import { clearActiveUserPresence, upsertActiveUserPresence } from '@/infrastructure/api/adminPresence.api.js';

const SESSION_KEY = 'ap_active_presence_session_id_v1';
const VISITOR_KEY = 'ap_active_presence_visitor_id_v1';
const HEARTBEAT_MS = 30000;

function detectBrowserLabel(userAgent) {
  if (!userAgent) return 'Bilinmiyor';
  if (/Edg\//.test(userAgent)) return 'Edge';
  if (/OPR\//.test(userAgent) || /Opera/.test(userAgent)) return 'Opera';
  if (/Chrome\//.test(userAgent) && !/Edg\//.test(userAgent)) return 'Chrome';
  if (/Safari\//.test(userAgent) && !/Chrome\//.test(userAgent)) return 'Safari';
  if (/Firefox\//.test(userAgent)) return 'Firefox';
  return 'Diğer';
}

function detectDeviceLabel(userAgent) {
  if (!userAgent) return 'Bilinmiyor';
  if (/iPhone/.test(userAgent)) return 'iPhone';
  if (/iPad/.test(userAgent)) return 'iPad';
  if (/Android/.test(userAgent)) return 'Android';
  if (/Macintosh|Mac OS X/.test(userAgent)) return 'Mac';
  if (/Windows/.test(userAgent)) return 'Windows';
  if (/Linux/.test(userAgent)) return 'Linux';
  return 'Diğer';
}

function createSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `presence-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getPresenceSessionId() {
  if (typeof window === 'undefined') return null;
  const existing = window.sessionStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const next = createSessionId();
  window.sessionStorage.setItem(SESSION_KEY, next);
  return next;
}

function getPresenceVisitorKey() {
  if (typeof window === 'undefined') return null;
  const existing = window.localStorage.getItem(VISITOR_KEY);
  if (existing) return existing;
  const next = createSessionId();
  window.localStorage.setItem(VISITOR_KEY, next);
  return next;
}

export default function ActiveUserPresenceTracker() {
  const location = useLocation();
  const { user } = useAuth();
  const sessionId = useMemo(() => getPresenceSessionId(), []);
  const visitorKey = useMemo(() => getPresenceVisitorKey(), []);
  const actorKey = useMemo(() => {
    if (user?.id) return `user:${user.id}`;
    if (visitorKey) return `guest:${visitorKey}`;
    return null;
  }, [user?.id, visitorKey]);
  const latestPayloadRef = useRef(null);
  const lastSentRef = useRef({ signature: '', at: 0 });

  useEffect(() => {
    if (!sessionId || !actorKey) return undefined;

    let cancelled = false;

    const sendPresence = async ({ force = false } = {}) => {
      if (cancelled || document.visibilityState === 'hidden') return;

      const currentPath = `${location.pathname}${location.search}${location.hash}`;
      const pageTitle = typeof document !== 'undefined' ? document.title : '';
      const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      const browserLabel = detectBrowserLabel(userAgent);
      const deviceLabel = detectDeviceLabel(userAgent);
      const clientLocale = typeof navigator !== 'undefined' ? navigator.language : '';
      const clientTimezone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';
      const now = Date.now();
      const signature = `${currentPath}__${pageTitle}`;

      latestPayloadRef.current = { currentPath, pageTitle };

      if (!force && lastSentRef.current.signature === signature && now - lastSentRef.current.at < 10000) {
        return;
      }

      const { error } = await upsertActiveUserPresence({
        sessionId,
        visitorKey,
        currentPath,
        pageTitle,
        userAgent,
        browserLabel,
        deviceLabel,
        clientLocale,
        clientTimezone,
      });

      if (!error) {
        lastSentRef.current = { signature, at: now };
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void sendPresence({ force: true });
      }
    };

    void sendPresence({ force: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendPresence();
      }
    }, HEARTBEAT_MS);

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [actorKey, location.hash, location.pathname, location.search, sessionId, visitorKey]);

  useEffect(() => {
    if (!sessionId || !actorKey) return undefined;

    const clearPresence = () => {
      void clearActiveUserPresence(sessionId, actorKey);
    };

    window.addEventListener('beforeunload', clearPresence);
    return () => {
      window.removeEventListener('beforeunload', clearPresence);
    };
  }, [actorKey, sessionId]);

  return null;
}
