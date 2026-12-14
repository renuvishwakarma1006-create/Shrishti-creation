import { useState } from 'react';
import { UserPlus, LogIn } from 'lucide-react';
import { Link } from '@/lib/router';
import { useAuth } from '@/lib/auth';
import { StateMessage } from '@/components/ui';

/** "Continue with Google": the customer's own Gmail login, so there is no new password to remember. */
export function GoogleButton({ next }: { next: string }) {
  const { signInWithGoogle } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setError('');
    const result = await signInWithGoogle(next);
    if (!result.ok) { setError(result.error ?? 'Google sign-in did not start. Please try again.'); setBusy(false); }
  };
  return (
    <div>
      <button type="button" onClick={() => void go()} disabled={busy} data-testid="google-signin" className="flex w-full items-center justify-center gap-3 rounded-full border border-[#ded8d0] bg-white px-5 py-3 text-sm font-bold text-[#1e2024] transition hover:border-[#e42b52] disabled:opacity-60">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" /><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" /></svg>
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {error ? <div className="mt-2" role="alert"><StateMessage tone="error">{error}</StateMessage></div> : null}
    </div>
  );
}

/**
 * Shown in place of a form when a visitor who is not signed in tries to buy or do something.
 * The landing page and browsing stay open to everyone; only actions need an account.
 */
export function AccountWall({ reason, next }: { reason: string; next: string }) {
  const q = `?next=${encodeURIComponent(next)}`;
  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center" data-testid="account-wall">
      <h1 className="font-display text-3xl font-semibold tracking-[-0.03em]">Create your account to continue</h1>
      <p className="mt-3 text-sm leading-6 text-[#686a70]">{reason} It takes less than a minute and lets you track your orders, quotations and designs.</p>
      <div className="mt-7 space-y-3">
        <GoogleButton next={next} />
        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[#99999e]"><span className="h-px flex-1 bg-[#e4ddd4]" />or<span className="h-px flex-1 bg-[#e4ddd4]" /></div>
        <Link to={`/signup${q}`} className="button-coral w-full justify-center"><UserPlus size={15} /> Sign up with your name and email</Link>
        <Link to={`/login${q}`} className="button-outline w-full justify-center"><LogIn size={15} /> I already have an account</Link>
      </div>
    </div>
  );
}
