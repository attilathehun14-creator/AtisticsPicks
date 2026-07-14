import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { useAuth } from '@/hooks/useAuth.js';

export function useSessionTimeout() {
  const auth = useAuth();
  const user = auth?.user;

  const [isExpired, setIsExpired] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function checkTimeout() {
      if (!user?.id) {
        if (isMounted) setIsChecking(false);
        return;
      }

      try {
        // Use the JWT's own iat (issued-at) — not user-writable profile data
        const { data, error } = await supabase.auth.getSession();
        if (error || !data?.session) {
          if (isMounted) setIsChecking(false);
          return;
        }

        const iat = data.session.user?.confirmed_at
          ? null
          : null;

        // iat is embedded in the JWT payload
        const jwtPayload = data.session.access_token?.split('.')?.[1];
        if (!jwtPayload) {
          if (isMounted) setIsChecking(false);
          return;
        }

        const payload = JSON.parse(atob(jwtPayload));
        const issuedAt = payload.iat; // seconds since epoch
        const now = Math.floor(Date.now() / 1000);
        const elapsedSeconds = now - issuedAt;

        if (elapsedSeconds >= 86400) { // 24 hours
          if (isMounted) setIsExpired(true);
        }
      } catch (err) {
        console.error('[useSessionTimeout] Session check failed:', err);
      } finally {
        if (isMounted) setIsChecking(false);
      }
    }

    checkTimeout();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  return { isExpired, isChecking };
}