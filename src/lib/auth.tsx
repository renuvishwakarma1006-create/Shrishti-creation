import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { friendlyAuthError, safeNext } from '@/lib/authValidation';

/**
 * Customer accounts on top of Supabase Auth (email + password).
 *
 * - The name and phone live in the account's own `user_metadata`. They are convenience data only and are
 *   NEVER used to decide what someone may do: studio access is decided solely by the `admin_profiles`
 *   table (see AdminPage / `is_studio_user()`), so a customer account can never reach studio data.
 * - Without Supabase (sample mode) accounts are unavailable and the pages say so; nothing is faked.
 */
export const OWNER_ACCOUNT_MESSAGE = 'This is the studio owner account. Please sign in on the Studio page (footer link "Owner login").';
export type AuthResult = { ok: boolean; error?: string; needsConfirmation?: boolean; message?: string };

export type SignUpInput = { name: string; email: string; phone: string; password: string };

type AuthValue = {
  /** Accounts can be used (Supabase is configured). */
  available: boolean;
  /** The initial session check has finished. */
  ready: boolean;
  user: User | null;
  /** True while the user arrived from a password-reset email and must choose a new password. */
  recovering: boolean;
  displayName: string;
  phone: string;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  /** Continue with Google (the customer's own Gmail login). Redirects the browser; resolves only on failure. */
  signInWithGoogle: (next?: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  updateProfile: (input: { name: string; phone: string }) => Promise<AuthResult>;
};

const AuthContext = createContext<AuthValue | null>(null);

const meta = (user: User | null, key: string): string => {
  const value = user?.user_metadata?.[key];
  return typeof value === 'string' ? value : '';
};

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

  const signUp = useCallback<AuthValue['signUp']>(async ({ name, email, phone, password }) => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim(), phone: phone.trim() },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) return { ok: false, error: friendlyAuthError(error.message, 'signup') };
    // With email confirmation on there is no session yet. The same message is shown whether or not the address
    // is already registered, so the form never reveals which emails have accounts.
    if (!data.session) return { ok: true, needsConfirmation: true };
    return { ok: true };
  }, []);

  const signIn = useCallback<AuthValue['signIn']>(async (email, password) => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: friendlyAuthError(error.message, 'login') };
    // Customer login is for customers only: the studio owner signs in on the admin page.
    const uid = data.user?.id;
    if (uid) {
      const { data: rows } = await supabase.from('admin_profiles').select('id').eq('id', uid).limit(1);
      if (rows && rows.length > 0) {
        await supabase.auth.signOut();
        return { ok: false, error: OWNER_ACCOUNT_MESSAGE };
      }
    }
    return { ok: true };
  }, []);

  const signInWithGoogle = useCallback<AuthValue['signInWithGoogle']>(async (next = '/account') => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const target = safeNext(next);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${target}` } });
    if (!error) return { ok: true };
    return { ok: false, error: /provider|not enabled|unsupported/i.test(error.message) ? 'Google sign-in is not switched on yet. Please create an account with your email.' : friendlyAuthError(error.message, 'login') };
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

  const updateProfile = useCallback<AuthValue['updateProfile']>(async ({ name, phone }) => {
    if (!supabase) return { ok: false, error: 'Accounts are not available right now.' };
    const { data, error } = await supabase.auth.updateUser({ data: { full_name: name.trim(), phone: phone.trim() } });
    if (error) return { ok: false, error: friendlyAuthError(error.message, 'update') };
    if (data.user) setSession((current) => (current ? { ...current, user: data.user } : current));
    return { ok: true };
  }, []);

  const user = session?.user ?? null;
  const value = useMemo<AuthValue>(
    () => ({
      available: isSupabaseConfigured,
      ready,
      user,
      recovering,
      displayName: meta(user, 'full_name'),
      phone: meta(user, 'phone'),
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateProfile,
    }),
    [ready, user, recovering, signUp, signIn, signInWithGoogle, signOut, requestPasswordReset, updatePassword, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
