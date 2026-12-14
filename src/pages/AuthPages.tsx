import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useAuth } from '@/lib/auth';
import { passwordStrength, validateEmail, validatePassword } from '@/lib/authValidation';
import { Button, Container, Field, Section, Spinner, StateMessage, TextInput } from '@/components/ui';

/** Centred card used by every account screen. */
function AuthShell({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto w-full max-w-md">
          <div className="rounded-[2rem] border border-[#ebe5de] bg-white p-7 shadow-[0_18px_50px_rgba(42,31,24,0.07)] sm:p-9">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#1e2024]">{title}</h1>
            {intro ? <p className="mt-2 text-sm leading-6 text-[#686a70]">{intro}</p> : null}
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <p className="mt-6 text-center text-sm text-[#686a70]">{footer}</p> : null}
        </div>
      </Container>
    </Section>
  );
}

function Unavailable() {
  return (
    <AuthShell title="Accounts are not available here" intro="Customer accounts need the live studio database. You can still browse services and send an enquiry without an account.">
      <Link to="/services" className="button-coral w-full justify-center"><Sparkles size={15} /> Browse services</Link>
    </AuthShell>
  );
}

function PasswordInput({ value, onChange, autoComplete, id, placeholder }: { value: string; onChange: (value: string) => void; autoComplete: string; id: string; placeholder?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextInput id={id} name={id} type={shown ? 'text' : 'password'} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} placeholder={placeholder} className="pr-12" />
      <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8a8b90] transition hover:text-[#e42b52]">
        {shown ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

function StrengthMeter({ password }: { password: string }) {
  const score = passwordStrength(password);
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  return password ? (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= score ? 'bg-[#e42b52]' : 'bg-[#ebe5de]'}`} />
        ))}
      </div>
      <p className="mt-1 text-[11px] font-semibold text-[#8a8b90]">Password strength: {labels[score] || 'Weak'}</p>
    </div>
  ) : null;
}

/** After 5 wrong attempts the form waits 30 seconds. Supabase enforces its own server-side limits as well. */
/* ------------------------------------------------------------------ forgot / reset password */

export function ForgotPasswordPage() {
  const { available, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!available) return <Unavailable />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateEmail(email);
    if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    const result = await requestPasswordReset(email);
    setBusy(false);
    if (!result.ok) { setError(result.error ?? 'Something went wrong.'); return; }
    setDone(true);
  };

  return (
    <AuthShell title="Reset your password" intro="Studio owner: enter your email and we will send you a link to choose a new password." footer={<Link to="/admin" className="font-bold text-[#e42b52]">Back to owner login</Link>}>
      {done ? (
        <StateMessage tone="success">If that address is the studio owner account, a reset link is on its way. It can take a few minutes; please check your spam folder too.</StateMessage>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <div role="alert"><StateMessage tone="error">{error}</StateMessage></div> : null}
          <Field label="Email"><TextInput id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></Field>
          <Button variant="coral" type="submit" className="w-full justify-center" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { available, ready, user, recovering, updatePassword } = useAuth();
  const { navigate } = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!available) return <Unavailable />;
  if (!ready) return <Container><Spinner /></Container>;

  // Only someone who arrived from a reset email may set a new password here.
  if (!recovering || !user) {
    return (
      <AuthShell title="This reset link has expired" intro="Reset links work once and for a short time. Request a new one to continue." footer={<Link to="/admin" className="font-bold text-[#e42b52]">Back to owner login</Link>}>
        <Link to="/forgot-password" className="button-coral w-full justify-center">Request a new link</Link>
      </AuthShell>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validatePassword(password) ?? (confirm === password ? null : 'The passwords do not match.');
    if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    const result = await updatePassword(password);
    setBusy(false);
    if (!result.ok) { setError(result.error ?? 'Something went wrong.'); return; }
    navigate('/admin', { replace: true });
  };

  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <div role="alert"><StateMessage tone="error">{error}</StateMessage></div> : null}
        <div>
          <Field label="New password" hint="At least 8 characters, with a letter and a number."><PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" /></Field>
          <StrengthMeter password={password} />
        </div>
        <Field label="Confirm new password"><PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" /></Field>
        <Button variant="coral" type="submit" className="w-full justify-center" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</Button>
      </form>
    </AuthShell>
  );
}

