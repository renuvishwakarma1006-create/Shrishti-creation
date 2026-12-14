import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, LogOut, Sparkles, UserRound } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useAuth } from '@/lib/auth';
import { passwordStrength, safeNext, validateEmail, validateName, validatePassword, validatePhone } from '@/lib/authValidation';
import { GoogleButton } from '@/components/AccountWall';
import { CanvaPanel, EnquiriesPanel } from '@/components/CustomerDashboard';
import { MyDesignsPanel, OrderTrackingPanel, OverviewPanel, QuotationsPanel, UploadsPanel } from '@/components/dashboardExtras';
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
function useAttemptLimiter() {
  const [fails, setFails] = useState(0);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [until]);
  const waitSeconds = Math.max(0, Math.ceil((until - now) / 1000));
  return {
    waitSeconds,
    fail: () => {
      const next = fails + 1;
      setFails(next);
      if (next >= 5) { setUntil(Date.now() + 30_000); setNow(Date.now()); setFails(0); }
    },
    reset: () => setFails(0),
  };
}

/* ------------------------------------------------------------------ login */

export function LoginPage() {
  const { available, ready, user, signIn } = useAuth();
  const { query, navigate } = useRouter();
  const next = safeNext(query.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const limiter = useAttemptLimiter();

  useEffect(() => { if (ready && user && !busy) navigate(next, { replace: true }); }, [ready, user, busy, next, navigate]);

  if (!available) return <Unavailable />;
  if (!ready) return <Container><Spinner /></Container>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (limiter.waitSeconds > 0) return;
    const problem = validateEmail(email) ?? (password ? null : 'Please enter your password.');
    if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    const result = await signIn(email, password);
    setBusy(false);
    if (!result.ok) { limiter.fail(); setError(result.error ?? 'Incorrect email or password.'); return; }
    limiter.reset();
  };

  return (
    <AuthShell
      title="Welcome back"
      intro="Log in to keep your details ready for every enquiry."
      footer={<>New here? <Link to={`/signup${query.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-bold text-[#e42b52]">Create an account</Link><span className="mt-3 block text-[11px] text-[#99999e]">Studio owner? <Link to="/admin" className="font-bold">Owner login</Link></span></>}
    >
      <GoogleButton next={next} />
      <p className="my-4 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#99999e]">or log in with email</p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <div role="alert"><StateMessage tone="error">{error}</StateMessage></div> : null}
        {limiter.waitSeconds > 0 ? <StateMessage tone="info">Too many attempts. You can try again in {limiter.waitSeconds} seconds.</StateMessage> : null}
        <Field label="Email"><TextInput id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></Field>
        <Field label="Password"><PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Your password" /></Field>
        <div className="text-right"><Link to="/forgot-password" className="text-xs font-bold text-[#e42b52]">Forgot password?</Link></div>
        <Button variant="coral" type="submit" className="w-full justify-center" disabled={busy || limiter.waitSeconds > 0}>{busy ? 'Logging in…' : 'Log in'}</Button>
      </form>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ sign up */

export function SignupPage() {
  const { available, ready, user, signUp } = useAuth();
  const { query, navigate } = useRouter();
  const next = safeNext(query.get('next'));
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', agree: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');

  useEffect(() => { if (ready && user && !busy) navigate(next, { replace: true }); }, [ready, user, busy, next, navigate]);

  if (!available) return <Unavailable />;
  if (!ready) return <Container><Spinner /></Container>;

  if (sentTo) {
    return (
      <AuthShell title="Check your email" intro={`If ${sentTo} can be registered, we have sent a confirmation link. Open it to activate your account, then log in.`} footer={<Link to="/login" className="font-bold text-[#e42b52]">Go to log in</Link>}>
        <StateMessage tone="success">The link can take a few minutes to arrive. Please also check your spam folder.</StateMessage>
      </AuthShell>
    );
  }

  const set = (key: keyof typeof form) => (value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    const checks: [string, string | null][] = [
      ['name', validateName(form.name)],
      ['email', validateEmail(form.email)],
      ['phone', validatePhone(form.phone)],
      ['password', validatePassword(form.password)],
      ['confirm', form.confirm === form.password ? null : 'The passwords do not match.'],
      ['agree', form.agree ? null : 'Please accept the terms to continue.'],
    ];
    for (const [key, problem] of checks) if (problem) found[key] = problem;
    setErrors(found); setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    const result = await signUp({ name: form.name, email: form.email, phone: form.phone, password: form.password });
    setBusy(false);
    if (!result.ok) { setFormError(result.error ?? 'Something went wrong. Please try again.'); return; }
    if (result.needsConfirmation) setSentTo(form.email.trim());
  };

  const err = (key: string) => (errors[key] ? <span role="alert" className="mt-1.5 block text-[11px] font-semibold text-[#b81f43]">{errors[key]}</span> : null);

  return (
    <AuthShell
      title="Create your account"
      intro="Save your name and phone once, and skip retyping them on every enquiry."
      footer={<>Already have an account? <Link to={`/login${query.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-bold text-[#e42b52]">Log in</Link></>}
    >
      <GoogleButton next={next} />
      <p className="my-4 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#99999e]">or sign up with email</p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError ? <div role="alert"><StateMessage tone="error">{formError}</StateMessage></div> : null}
        <div><Field label="Full name"><TextInput id="name" name="name" value={form.name} onChange={(e) => set('name')(e.target.value)} autoComplete="name" placeholder="e.g. Ramesh Sharma" /></Field>{err('name')}</div>
        <div><Field label="Email"><TextInput id="email" name="email" type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} autoComplete="email" placeholder="you@example.com" /></Field>{err('email')}</div>
        <div><Field label="Phone (optional)" hint="Used only to prefill your enquiries."><TextInput id="phone" name="phone" type="tel" value={form.phone} onChange={(e) => set('phone')(e.target.value)} autoComplete="tel" placeholder="10-digit mobile number" /></Field>{err('phone')}</div>
        <div>
          <Field label="Password" hint="At least 8 characters, with a letter and a number."><PasswordInput id="password" value={form.password} onChange={(v) => set('password')(v)} autoComplete="new-password" /></Field>
          <StrengthMeter password={form.password} />{err('password')}
        </div>
        <div><Field label="Confirm password"><PasswordInput id="confirm" value={form.confirm} onChange={(v) => set('confirm')(v)} autoComplete="new-password" /></Field>{err('confirm')}</div>
        <div>
          <label className="flex items-start gap-3 text-xs leading-5 text-[#4f5157]">
            <input type="checkbox" checked={form.agree} onChange={(e) => set('agree')(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#e42b52]" name="agree" />
            <span>I agree to the <Link to="/terms" className="font-bold underline">Terms</Link> and <Link to="/privacy" className="font-bold underline">Privacy Policy</Link>.</span>
          </label>
          {err('agree')}
        </div>
        <Button variant="coral" type="submit" className="w-full justify-center" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</Button>
      </form>
    </AuthShell>
  );
}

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
    <AuthShell title="Reset your password" intro="Enter your email and we will send you a link to choose a new password." footer={<Link to="/login" className="font-bold text-[#e42b52]">Back to log in</Link>}>
      {done ? (
        <StateMessage tone="success">If that address has an account, a reset link is on its way. It can take a few minutes; please check your spam folder too.</StateMessage>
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
      <AuthShell title="This reset link has expired" intro="Reset links work once and for a short time. Request a new one to continue." footer={<Link to="/login" className="font-bold text-[#e42b52]">Back to log in</Link>}>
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
    navigate('/account', { replace: true });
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

/* ------------------------------------------------------------------ account */

const TABS: [string, string][] = [['overview', 'Overview'], ['profile', 'Profile'], ['canva', 'Canva connection'], ['designs', 'My designs'], ['enquiries', 'My enquiries'], ['orders', 'My orders'], ['files', 'Uploaded files'], ['settings', 'Account settings']];
const TAB_IDS = TABS.map(([id]) => id);

export function AccountPage() {
  const { available, ready, user, displayName, phone, updateProfile, updatePassword, signOut } = useAuth();
  const { navigate, query } = useRouter();
  const presetService = query.get('canva') && query.get('canva') !== 'connected' ? query.get('canva') ?? undefined : undefined;
  const [name, setName] = useState('');
  const [tel, setTel] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState(() => (query.get('canva') ? 'canva' : TAB_IDS.includes(query.get('tab') ?? '') ? (query.get('tab') as string) : 'overview'));

  useEffect(() => { setName(displayName); setTel(phone); }, [displayName, phone]);
  useEffect(() => { if (available && ready && !user) navigate('/login?next=%2Faccount', { replace: true }); }, [available, ready, user, navigate]);

  if (!available) return <Unavailable />;
  if (!ready || !user) return <Container><Spinner /></Container>;

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateName(name) ?? validatePhone(tel);
    if (problem) { setProfileMsg({ tone: 'error', text: problem }); return; }
    setBusy('profile'); setProfileMsg(null);
    const result = await updateProfile({ name, phone: tel });
    setBusy('');
    setProfileMsg(result.ok ? { tone: 'success', text: 'Your details have been saved.' } : { tone: 'error', text: result.error ?? 'Something went wrong.' });
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validatePassword(pw.password) ?? (pw.confirm === pw.password ? null : 'The passwords do not match.');
    if (problem) { setPwMsg({ tone: 'error', text: problem }); return; }
    setBusy('password'); setPwMsg(null);
    const result = await updatePassword(pw.password);
    setBusy('');
    if (result.ok) setPw({ password: '', confirm: '' });
    setPwMsg(result.ok ? { tone: 'success', text: 'Your password has been changed.' } : { tone: 'error', text: result.error ?? 'Something went wrong.' });
  };

  const logout = async () => { await signOut(); navigate('/', { replace: true }); };

  return (
    <Section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1e2024] text-white"><UserRound size={22} /></span>
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">{displayName || 'Your account'}</h1>
                <p className="text-sm text-[#686a70]">{user.email}</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => void logout()}><LogOut size={15} /> Log out</Button>
          </div>

          <div role="tablist" aria-label="Account sections" className="flex gap-1 overflow-x-auto rounded-2xl bg-[#f3efe9] p-1">
            {TABS.map(([id, label]) => <button key={id} role="tab" type="button" id={`tab-${id}`} aria-selected={tab === id} aria-controls="account-tabpanel" onClick={() => setTab(id)} className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${tab === id ? 'bg-white text-[#e42b52] shadow-sm' : 'text-[#686a70] hover:text-[#1e2024]'}`}>{label}</button>)}
          </div>
          <div role="tabpanel" id="account-tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-6">
            {tab === 'overview' ? <OverviewPanel go={setTab} /> : null}
            {tab === 'profile' ? (
              <form onSubmit={saveProfile} className="space-y-4 rounded-[1.5rem] border border-[#ebe5de] bg-white p-6" noValidate>
                <h2 className="font-display text-lg font-semibold">Your details</h2>
                {profileMsg ? <div role={profileMsg.tone === 'error' ? 'alert' : 'status'}><StateMessage tone={profileMsg.tone}>{profileMsg.text}</StateMessage></div> : null}
                <Field label="Full name"><TextInput id="account-name" name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
                <Field label="Phone" hint="Prefilled on your enquiries."><TextInput id="account-phone" name="phone" type="tel" value={tel} onChange={(e) => setTel(e.target.value)} autoComplete="tel" /></Field>
                <Button variant="dark" type="submit" disabled={busy === 'profile'}>{busy === 'profile' ? 'Saving…' : 'Save details'}</Button>
              </form>

            ) : null}
            {tab === 'canva' ? <CanvaPanel presetServiceId={presetService} /> : null}
            {tab === 'designs' ? <MyDesignsPanel /> : null}
            {tab === 'enquiries' ? <EnquiriesPanel /> : null}
            {tab === 'orders' ? <><QuotationsPanel /><OrderTrackingPanel /></> : null}
            {tab === 'files' ? <UploadsPanel /> : null}
            {tab === 'settings' ? (
          <form onSubmit={savePassword} className="space-y-4 rounded-[1.5rem] border border-[#ebe5de] bg-white p-6" noValidate>
            <h2 className="font-display text-lg font-semibold">Change password</h2>
            {pwMsg ? <div role={pwMsg.tone === 'error' ? 'alert' : 'status'}><StateMessage tone={pwMsg.tone}>{pwMsg.text}</StateMessage></div> : null}
            <div>
              <Field label="New password" hint="At least 8 characters, with a letter and a number."><PasswordInput id="new-password" value={pw.password} onChange={(v) => setPw((c) => ({ ...c, password: v }))} autoComplete="new-password" /></Field>
              <StrengthMeter password={pw.password} />
            </div>
            <Field label="Confirm new password"><PasswordInput id="confirm-password" value={pw.confirm} onChange={(v) => setPw((c) => ({ ...c, confirm: v }))} autoComplete="new-password" /></Field>
            <Button variant="dark" type="submit" disabled={busy === 'password'}>{busy === 'password' ? 'Saving…' : 'Change password'}</Button>
          </form>

            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/services" className="button-coral"><Sparkles size={15} /> Start Your Design</Link>
            <Link to="/quote" className="button-outline">Send an enquiry</Link>
          </div>
        </div>
      </Container>
    </Section>
  );
}
