// Sign-in and registration happen only in this pop-up. One BlinqOn account serves Gate and Pay.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Ico, Lockup } from './Ico';
import { SlowHint } from './NetworkStatus';
import { PasswordHints, lacking, usePolicy } from './passwordPolicy';
import { ApiError, api, setCsrfToken, type Kind, type Me } from './api';

export type AuthMode = 'signin' | 'register';

export const KINDS: { value: Kind; label: string; note: string; icon: 'person' | 'building' | 'code' }[] = [
  { value: 'INDIVIDUAL', label: 'Individual', note: 'For yourself. Verified with your identity (KYC).', icon: 'person' },
  { value: 'BUSINESS', label: 'Organisation', note: 'A company, school or group. Verified with its papers (KYB).', icon: 'building' },
  { value: 'DEVELOPER', label: 'Developer', note: 'Free, for testing. No verification, and each payment is limited to a small amount. Cannot withdraw.', icon: 'code' },
];

export function KindPicker({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return (
    <fieldset className="account-types two-kinds">
      <legend>Account type</legend>
      <div>
        {KINDS.map((k) => (
          <label key={k.value}>
            <input type="radio" name="kind" checked={value === k.value} onChange={() => onChange(k.value)} />
            <span><Ico name={k.icon} />{k.label}</span>
          </label>
        ))}
      </div>
      <p>{KINDS.find((k) => k.value === value)!.note}</p>
    </fieldset>
  );
}

/** Creates a BlinqOn account space of this kind and switches Pay on for it. */
export async function createPayAccount(name: string, kind: Kind) {
  const tenant = await api<{ id: string }>('/tenants', 'POST',
    { name, account_type: kind === 'BUSINESS' ? 'ORGANISATION' : kind });
  await api(`/tenants/${tenant.id}/pay/activate`, 'POST', { kind, display_name: name.slice(0, 80) });
  return tenant.id;
}

interface Pending {
  signup_id: string; channel: 'EMAIL' | 'PHONE'; destination: string; resend_in: number;
  /** development only: no email or SMS is sent, so the code is shown instead */
  sandbox_code?: string;
}

interface ResetPending {
  reset_id: string; channel: 'EMAIL' | 'PHONE'; destination: string; resend_in: number; sandbox_code?: string;
}

export function AuthModal({ mode, onMode, onClose, onDone }: {
  mode: AuthMode; onMode: (m: AuthMode) => void; onClose: () => void; onDone: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const policy = usePolicy();
  const [by, setBy] = useState<'email' | 'phone'>('email');
  const [form, setForm] = useState({ login: '', email: '', phone: '', password: '', code: '', newPassword: '' });
  const [pending, setPending] = useState<Pending>();
  // forgotten password: asking for a code, then choosing the new password
  const [forgot, setForgot] = useState(false);
  const [reset, setReset] = useState<ResetPending>();
  const [notice, setNotice] = useState('');
  // set when the email or number already has an account: the person is offered to sign in
  const [existing, setExisting] = useState('');
  const [wait, setWait] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const creating = mode === 'register';
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((old) => ({ ...old, [name]: e.target.value }));
    setExisting('');
  };

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    // someone already signed in (here or in Gate) does not need the form
    api<Me>('/me').then((me) => { if (me.status === 'SIGNED_IN') onDone(); }).catch(() => undefined);
  }, [onDone]);

  // counts down until a new code may be asked for
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  /** Runs one request, keeping the button busy and showing what went wrong. */
  async function attempt(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ACCOUNT_EXISTS') {
        setExisting(pending?.destination ?? (by === 'email' ? form.email.trim() : form.phone.trim()));
      }
      setError(e instanceof TypeError ? 'The server is not responding. Please try again.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function signIn(login: string) {
    const result = await api<{ status: string; csrf_token: string }>('/auth/sessions', 'POST', { email: login, password: form.password });
    setCsrfToken(result.csrf_token);
    if (result.status !== 'SIGNED_IN') {
      // two-step sign-in is finished in Gate, which shares this session
      throw new Error('This account uses two-step sign-in. Sign in at BlinqOn Gate first, then open Pay.');
    }
    onDone();
  }

  const show = (got: Pending) => {
    setPending(got);
    setWait(got.resend_in);
    setForm((old) => ({ ...old, code: '' }));
  };

  const showReset = (got: ResetPending) => {
    setReset(got);
    setWait(got.resend_in);
    setForm((old) => ({ ...old, code: '', newPassword: '' }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      if (forgot) {
        if (!reset) return showReset(await api<ResetPending>('/auth/password-reset', 'POST', { login: form.login.trim() }));
        const missing = lacking(policy, form.newPassword);
        if (missing) throw new Error(missing);
        await api('/auth/password-reset/confirm', 'POST', { reset_id: reset.reset_id, code: form.code, password: form.newPassword });
        // the new password is never kept: the person signs in with it
        setForgot(false);
        setReset(undefined);
        setForm((old) => ({ ...old, password: '', newPassword: '', code: '' }));
        setNotice('Your password was changed, and you were signed out everywhere. Sign in with the new password.');
        return;
      }
      if (!creating) return signIn(form.login.trim());
      if (!pending) {
        const missing = lacking(policy, form.password);
        if (missing) throw new Error(missing);
        const to = by === 'email' ? { email: form.email.trim() } : { phone: form.phone.trim() };
        return show(await api<Pending>('/auth/signup', 'POST', { ...to, password: form.password }));
      }
      await api('/auth/signup/verify', 'POST', { signup_id: pending.signup_id, code: form.code });
      await signIn(pending.destination);
    });
  };

  const resend = () => void attempt(async () => {
    if (forgot) showReset(await api<ResetPending>('/auth/password-reset/resend', 'POST', { reset_id: reset!.reset_id }));
    else show(await api<Pending>('/auth/signup/resend', 'POST', { signup_id: pending!.signup_id }));
  });

  const startAgain = () => { setPending(undefined); setReset(undefined); setError(''); setExisting(''); };
  /** Moves to the sign-in form with the same email or number, so only the password is left to type. */
  const goSignIn = () => {
    const login = existing;
    onMode('signin');
    startAgain();
    setForgot(false);
    setForm((old) => ({ ...old, login, password: '' }));
  };
  const choose = (m: AuthMode) => { onMode(m); startAgain(); setForgot(false); setNotice(''); };
  const confirming = creating && pending;
  const choosing = forgot && reset;

  return (
    <dialog ref={dialog} className="auth" aria-labelledby="auth-title" onClose={onClose}>
      <div className="auth-layout">
        <aside className="auth-side">
          <Lockup size={36} />
          <div>
            <p className="auth-tagline">Get paid at a blink.</p>
            <ul>
              <li>Collect from your own system or with a payment link</li>
              <li>Withdraw to your verified bank or mobile money account</li>
              <li>One BlinqOn account for Gate and Pay</li>
            </ul>
          </div>
          <p className="auth-note">Sandbox only: no real money moves.</p>
        </aside>
        <div className="auth-main">
          <div className="auth-top">
            <Lockup size={28} />
            <button type="button" className="auth-close" aria-label="Close" onClick={() => dialog.current!.close()}>×</button>
          </div>
          <h2 id="auth-title">{forgot ? (choosing ? 'Choose a new password' : 'Reset your password') : confirming ? 'Enter your code' : creating ? 'Create account' : 'Sign in'}</h2>
          {!confirming && !forgot && (
            <div className="auth-tabs" role="group" aria-label="Sign in or create account">
              {(['signin', 'register'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => choose(m)}>
                  {m === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit}>
            {forgot ? (
              choosing ? (
                <>
                  <p className="code-note">{reset.sandbox_code ? 'Sandbox: a code is needed for' : 'If an account exists for'} <b>{reset.destination}</b>{reset.sandbox_code ? '.' : ', we sent a 6-digit code.'}{' '}
                    It works for 10 minutes.</p>
                  {reset.sandbox_code && (
                    <p className="code-sandbox" role="status">Sandbox: no {reset.channel === 'EMAIL' ? 'email' : 'SMS'} is sent.
                      Your code is <b>{reset.sandbox_code}</b></p>
                  )}
                  <label>Code
                    <input key="reset-code" className="code-input" required autoFocus inputMode="numeric" autoComplete="one-time-code"
                      pattern="[0-9]{6}" maxLength={6} value={form.code}
                      onChange={(e) => setForm((old) => ({ ...old, code: e.target.value.replace(/\D/g, '') }))} />
                  </label>
                  <label>New password
                    <input key="reset-password" required type="password" minLength={policy.min_length} maxLength={128} autoComplete="new-password"
                      value={form.newPassword} onChange={set('newPassword')} />
                  </label>
                  <PasswordHints policy={policy} value={form.newPassword} />
                </>
              ) : (
                <>
                  <p className="code-note">Enter the email or phone number of your account. We send a 6-digit code to it.</p>
                  <label>Email or phone number
                    <input key="reset-login" required autoFocus maxLength={254} autoComplete="username" value={form.login} onChange={set('login')} />
                  </label>
                </>
              )
            ) : confirming ? (
              <>
                <p className="code-note">{pending.sandbox_code ? 'A 6-digit code is needed for' : 'We sent a 6-digit code to'} <b>{pending.destination}</b>.
                  It works for 10 minutes.</p>
                {pending.sandbox_code && (
                  <p className="code-sandbox" role="status">Sandbox: no {pending.channel === 'EMAIL' ? 'email' : 'SMS'} is sent.
                    Your code is <b>{pending.sandbox_code}</b></p>
                )}
                <label>Verification code
                  <input key="code" className="code-input" required autoFocus inputMode="numeric" autoComplete="one-time-code"
                    pattern="[0-9]{6}" maxLength={6} value={form.code}
                    onChange={(e) => setForm((old) => ({ ...old, code: e.target.value.replace(/\D/g, '') }))} />
                </label>
              </>
            ) : (
              <>
                {creating ? (
                  <>
                    <div className="auth-by" role="group" aria-label="Create the account with">
                      {(['email', 'phone'] as const).map((b) => (
                        <button key={b} type="button" aria-pressed={by === b} onClick={() => { setBy(b); setError(''); setExisting(''); }}>
                          {b === 'email' ? 'With email' : 'With phone'}
                        </button>
                      ))}
                    </div>
                    {by === 'email' ? (
                      <label>Email
                        <input key="email" required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
                      </label>
                    ) : (
                      <label>Phone number
                        <input key="phone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="0712 345 678"
                          value={form.phone} onChange={set('phone')} />
                        <small>For another country, start with + and the country code.</small>
                      </label>
                    )}
                  </>
                ) : (
                  <label>Email or phone number
                    <input key="login" required maxLength={254} autoComplete="username" value={form.login} onChange={set('login')} />
                  </label>
                )}
                <label>Password
                  <input required type="password" minLength={creating ? policy.min_length : 1} maxLength={128}
                    autoComplete={creating ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
                </label>
                {creating && <PasswordHints policy={policy} value={form.password} />}
                {!creating && <small className="hint-wide">Already use BlinqOn Gate? Sign in with the same email and password.</small>}
                {!creating && notice && <p className="ok" role="status">{notice}</p>}
              </>
            )}
            {error && <p className="problem form-error" role="alert">{error}</p>}
            {existing && (
              <button type="button" className="secondary" onClick={goSignIn}>Sign in with {existing}</button>
            )}
            <button className="btn" disabled={busy} aria-busy={busy}>
              {forgot ? (choosing ? 'Change password' : 'Send code') : confirming ? 'Verify and continue' : creating ? 'Send code' : 'Sign in'}
            </button>
            {!creating && !forgot && (
              <div className="auth-links">
                <button type="button" onClick={() => { setForgot(true); setError(''); setNotice(''); }}>Forgot password?</button>
              </div>
            )}
            {forgot && (
              <div className="auth-links">
                <button type="button" onClick={() => { if (reset) startAgain(); else setForgot(false); }}>
                  {reset ? `Change ${reset.channel === 'EMAIL' ? 'email' : 'number'}` : 'Back to sign in'}
                </button>
                {reset && (
                  <button type="button" disabled={busy || wait > 0} onClick={resend}>
                    {wait > 0 ? `New code in ${wait}s` : 'Send a new code'}
                  </button>
                )}
              </div>
            )}
            {confirming && (
              <div className="auth-links">
                <button type="button" onClick={startAgain}>Change {pending.channel === 'EMAIL' ? 'email' : 'number'}</button>
                <button type="button" disabled={busy || wait > 0} onClick={resend}>
                  {wait > 0 ? `New code in ${wait}s` : 'Send a new code'}
                </button>
              </div>
            )}
          </form>
          <SlowHint />
        </div>
      </div>
    </dialog>
  );
}
