// Sign-in and registration happen only in this pop-up. One BlinqOn account serves Gate and Pay.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Ico, Lockup } from './Ico';
import { SlowHint } from './NetworkStatus';
import { api, setCsrfToken, type Kind, type Me } from './api';

export type AuthMode = 'signin' | 'register';

export const KINDS: { value: Kind; label: string; note: string; icon: 'person' | 'building' }[] = [
  { value: 'INDIVIDUAL', label: 'Individual', note: 'For yourself. Verified with your identity (KYC).', icon: 'person' },
  { value: 'BUSINESS', label: 'Organisation', note: 'A company, school or group. Verified with its papers (KYB).', icon: 'building' },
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
    { name, account_type: kind === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'ORGANISATION' });
  await api(`/tenants/${tenant.id}/pay/activate`, 'POST', { kind, display_name: name.slice(0, 80) });
  return tenant.id;
}

export function AuthModal({ mode, onMode, onClose, onDone }: {
  mode: AuthMode; onMode: (m: AuthMode) => void; onClose: () => void; onDone: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind>('INDIVIDUAL');
  const [form, setForm] = useState({ fullName: '', organisation: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const creating = mode === 'register';
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((old) => ({ ...old, [name]: e.target.value }));

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    // someone already signed in (here or in Gate) does not need the form
    api<Me>('/me').then((me) => { if (me.status === 'SIGNED_IN') onDone(); }).catch(() => undefined);
  }, [onDone]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { email, password, fullName } = form;
      if (creating) await api('/auth/register', 'POST', { email, password, full_name: fullName });
      const result = await api<{ status: string; csrf_token: string }>('/auth/sessions', 'POST', { email, password });
      setCsrfToken(result.csrf_token);
      if (result.status !== 'SIGNED_IN') {
        // two-step sign-in is finished in Gate, which shares this session
        throw new Error('This account uses two-step sign-in. Sign in at BlinqOn Gate first, then open Pay.');
      }
      if (creating) {
        const me = await api<Me>('/me');
        // an address that was already registered may have an account space
        if (me.status === 'SIGNED_IN' && me.memberships.length === 0) {
          setCsrfToken(me.csrf_token);
          // if this fails, the console asks again
          await createPayAccount((kind === 'BUSINESS' ? form.organisation : fullName).trim(), kind).catch(() => undefined);
        }
      }
      onDone();
    } catch (e) {
      setError(e instanceof TypeError ? 'The server is not responding. Please try again.' : (e as Error).message);
      setBusy(false);
    }
  }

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
          <h2 id="auth-title">{creating ? 'Create account' : 'Sign in'}</h2>
          <div className="auth-tabs" role="group" aria-label="Sign in or create account">
            {(['signin', 'register'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => { onMode(m); setError(''); }}>
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className={creating ? 'auth-register' : undefined}>
            {creating && (
              <>
                <KindPicker value={kind} onChange={setKind} />
                <label className={kind === 'BUSINESS' ? undefined : 'wide'}>Your full name
                  <input required maxLength={100} autoComplete="name" value={form.fullName} onChange={set('fullName')} />
                </label>
                {kind === 'BUSINESS' && (
                  <label>Organisation name
                    <input required maxLength={80} autoComplete="organization" value={form.organisation} onChange={set('organisation')} />
                  </label>
                )}
              </>
            )}
            <label>Email
              <input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
            </label>
            <label>Password
              <input required type="password" minLength={creating ? 12 : 1} maxLength={128}
                autoComplete={creating ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
              {creating && <small>At least 12 characters.</small>}
            </label>
            {!creating && <small className="hint-wide">Already use BlinqOn Gate? Sign in with the same email and password.</small>}
            {error && <p className="problem form-error" role="alert">{error}</p>}
            <button className="btn" disabled={busy} aria-busy={busy}>{creating ? 'Create account' : 'Sign in'}</button>
          </form>
          <SlowHint />
        </div>
      </div>
    </dialog>
  );
}
