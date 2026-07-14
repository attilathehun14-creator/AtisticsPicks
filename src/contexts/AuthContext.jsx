
import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { AuthDialog } from '@/components/AuthDialog.jsx';
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog.jsx';
import { sanitizeProfileResponse, filterMetadata } from '@/lib/emailProtection';
import { NotificationsProvider } from '@/contexts/NotificationsContext.jsx';
import { UnlockProvider } from '@/contexts/UnlockContext.jsx';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [authDialogMode, setAuthDialogMode] = useState('login');
  const [isChangePasswordDialogOpen, setIsChangePasswordDialogOpen] = useState(false);
  const [lastProfileFetch, setLastProfileFetch] = useState(null);
  const [hasActiveForumAccess, setHasActiveForumAccess] = useState(false);
  const [authError, setAuthError] = useState(null);

  // ─── Profile ────────────────────────────────────────────────────────────────

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null;
    try {
      // Single RPC call replaces the previous Promise.all([profiles, profiles_private]).
      // Server merges the role into the profile row and enforces caller==user_id.
      const { data, error } = await supabase.rpc('get_profile_with_role', { p_user_id: user.id });

      if (error && error.code !== 'PGRST116') {
        console.error('[AuthContext] refreshProfile failed:', error);
        setAuthError(error);
        return null;
      }

      if (data) {
        const sanitized = sanitizeProfileResponse(data, user.id, false);
        if (data.email) sanitized.email = data.email;
        if (data.role) sanitized.role = data.role;

        sanitized.tickets =
          sanitized.tickets === null || sanitized.tickets === undefined || isNaN(sanitized.tickets)
            ? 0
            : Number(sanitized.tickets);

        setProfile(sanitized);
        setLastProfileFetch(Date.now());

        if (sanitized.vip_chat_expires_at) {
          setHasActiveForumAccess(new Date(sanitized.vip_chat_expires_at) > new Date());
        } else {
          setHasActiveForumAccess(false);
        }

        return data;
      }
      return null;
    } catch (error) {
      console.error('[AuthContext] refreshProfile threw:', error);
      setAuthError(error);
      return null;
    }
  }, [user?.id]);

  const updateLocalTicketBalance = useCallback((newBalance) => {
    setProfile(prev => prev ? { ...prev, tickets: newBalance } : prev);
  }, []);

  // ─── Session bootstrap ──────────────────────────────────────────────────────

  const resetUserState = useCallback(() => {
    setProfile(null);
    setHasActiveForumAccess(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const bootstrap = async () => {
      // Safety net: never leave isLoading=true longer than 10s. If getSession
      // or refreshProfile hangs (network glitch, server slow), we still let the
      // user reach the login UI instead of staring at a spinner forever.
      const bootstrapSafety = setTimeout(() => {
        if (isMounted) setIsLoading(false);
      }, 10_000);

      try {
        setIsLoading(true);
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        const session = data?.session;
        if (session?.user) {
          const safeUser = {
            ...session.user,
            user_metadata: filterMetadata(session.user.user_metadata),
          };
          if (isMounted) setUser(safeUser);
          await refreshProfile();
        }
      } catch (error) {
        console.error('[AuthContext] bootstrap failed:', error);
        setAuthError(error);
      } finally {
        clearTimeout(bootstrapSafety);
        if (isMounted) setIsLoading(false);
      }
    };

    bootstrap();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;

        // Only SIGNED_IN / SIGNED_OUT visibly change user state — lock the UI
        // with isLoading for those. TOKEN_REFRESHED and USER_UPDATED happen
        // silently every ~hour (and after tab visibility regains). If we set
        // isLoading=true on those, then await a Supabase fetch that the browser
        // throttled while the tab was hidden, the fetch may never resolve →
        // finally never fires → isLoading stays true → admin spinner locks.
        const shouldShowLoading = event === 'SIGNED_IN' || event === 'SIGNED_OUT';
        if (shouldShowLoading) setIsLoading(true);

        // Safety net: guarantee isLoading flips back to false after 10s no
        // matter what (covers any hung Supabase call we can't influence).
        const safetyTimer = shouldShowLoading
          ? setTimeout(() => { if (isMounted) setIsLoading(false); }, 10_000)
          : null;

        try {
          const currentUser = session?.user ?? null;
          if (currentUser) {
            currentUser.user_metadata = filterMetadata(currentUser.user_metadata);
          }

          setUser(currentUser);

          if (currentUser) {
            // Don't await — for TOKEN_REFRESHED we don't want to block on a
            // potentially-throttled fetch. For SIGNED_IN the finally clause
            // (and the safety timer) still releases the loader.
            refreshProfile().catch((err) => {
              console.warn('[AuthContext] background refreshProfile failed:', err);
            });
          } else {
            resetUserState();
          }
        } catch (err) {
          console.error('[AuthContext] auth state change failed:', err);
          setAuthError(err);
        } finally {
          if (safetyTimer) clearTimeout(safetyTimer);
          if (isMounted && shouldShowLoading) setIsLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [refreshProfile, resetUserState]);

  // ─── Auth actions ───────────────────────────────────────────────────────────

  const signUp = async (email, password, name) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) {
        return { success: false, error };
      }
      return { success: true, user: data.user, data, error: null };
    } catch (error) {
      console.error('[AuthContext] signUp threw:', error);
      return { success: false, error };
    }
  };

  const signInWithPassword = async (email, password) => {
    try {
      const result = await supabase.auth.signInWithPassword({ email, password });

      if (result.data?.user) {
        try {
          const u = result.data.user;
          const metaName = u.user_metadata?.name || '';

          // Fetch current profile to check if name is missing
          const { data: existing } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', u.id)
            .single();

          const updates = { last_login_at: new Date().toISOString() };
          // If the profile row has no name, backfill from signup metadata
          if (!existing?.name && metaName) {
            updates.name = metaName;
          }

          await supabase.from('profiles').update(updates).eq('id', u.id);
        } catch (err) {
          console.error('[AuthContext] post-login profile backfill failed:', err);
        }
      } else if (result.error) {
        console.error('[AuthContext] signIn error:', result.error.message);
      }

      return result;
    } catch (error) {
      console.error('[AuthContext] signIn threw:', error);
      throw error;
    }
  };

  const logout = async () => {
    const userId = user?.id;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.error('[AuthContext] logout failed:', err);
    } finally {
      setUser(null);
      resetUserState();

      // Yalnızca uygulama anahtarlarını temizle
      const UNLOCK_CACHE_PREFIX = 'unlock_cache_';
      const APP_STORAGE_KEYS = ['ageVerified'];
      APP_STORAGE_KEYS.forEach(key => {
        try { localStorage.removeItem(key); } catch (_) {}
      });
      Object.keys(localStorage)
        .filter(key => key.startsWith(UNLOCK_CACHE_PREFIX))
        .forEach(key => {
          try { localStorage.removeItem(key); } catch (_) {}
        });
    }
  };

  const sendPasswordResetEmail = async (email) => {
    try {
      return await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/update-password`,
      });
    } catch (error) {
      console.error('[AuthContext] sendPasswordResetEmail failed:', error);
      throw error;
    }
  };

  const updateUserPassword = async (password) => {
    try {
      const result = await supabase.auth.updateUser({ password });
      return result;
    } catch (error) {
      console.error('[AuthContext] updateUserPassword failed:', error);
      throw error;
    }
  };

  // ─── Dialog helpers ─────────────────────────────────────────────────────────

  const showLogin = (mode = 'login') => {
    setAuthDialogMode(mode);
    setIsAuthDialogOpen(true);
  };
  const hideLogin = () => setIsAuthDialogOpen(false);
  const showChangePasswordDialog = () => setIsChangePasswordDialogOpen(true);

  // ─── Context value ──────────────────────────────────────────────────────────

  const value = {
    user,
    profile,
    refreshProfile,
    lastProfileFetch,
    updateLocalTicketBalance,
    isLoading,
    isSubmitting,
    setIsSubmitting,
    logout,
    signUp,
    signInWithPassword,
    sendPasswordResetEmail,
    updateUserPassword,
    showLogin,
    hideLogin,
    isAuthDialogOpen,
    setAuthDialogMode,
    showChangePasswordDialog,
    hasActiveForumAccess,
    authError,
    clearAuthError: () => setAuthError(null),
  };

  return (
    <AuthContext.Provider value={value}>
      <NotificationsProvider userId={user?.id}>
        <UnlockProvider
          user={user}
          profile={profile}
          updateLocalTicketBalance={updateLocalTicketBalance}
        >
          {children}
        </UnlockProvider>
      </NotificationsProvider>
      <AuthDialog
        open={isAuthDialogOpen}
        onOpenChange={setIsAuthDialogOpen}
        mode={authDialogMode}
        onSwitchMode={setAuthDialogMode}
      />
      <ChangePasswordDialog
        open={isChangePasswordDialogOpen}
        onOpenChange={setIsChangePasswordDialogOpen}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
