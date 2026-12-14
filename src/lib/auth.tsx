import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { friendlyAuthError } from '@/lib/authValidation';

/**
 * Studio-owner session on top of Supabase Auth. There are no customer accounts: visitors browse and send enquiries
 * without logging in. Studio access is decided solely by the `admin_profiles` table (see AdminPage / `is_studio_user()`).
 */
export type AuthResult = { ok: boolean; error?: string; needsConfirmation?: boolean; message?: string };

type AuthValue = {
  /** Accounts can be used (Supabase is configured). */
  available: boolean;
  /** The initial session check has finished. */
  ready: boolean;
  user: User | null;
  /** True while the user arrived from a password-reset email and must choose a new password. */
  recovering: boolean;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      setReady(true);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setRecovering(false);
  }, []);

  const requestPasswordReset = useCallback<AuthValue['requestPasswordReset']>(async (email) => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    // Only real failures (rate limit, network) are shown; an unknown address looks exactly like a known one.
    if (error && /rate|too many|fetch|network/i.test(error.message)) return { ok: false, error: friendlyAuthError(error.message, 'reset') };
    return { ok: true };
  }, []);

  const updatePassword = useCallback<AuthValue['updatePassword']>(async (password) => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: friendlyAuthError(error.message, 'update') };
    setRecovering(false);
    return { ok: true };
  }, []);

  const user = session?.user ?? null;
  const value = useMemo<AuthValue>(
    () => ({
      available: isSupabaseConfigured,
      ready,
      user,
      recovering,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [ready, user, recovering, signOut, requestPasswordReset, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
