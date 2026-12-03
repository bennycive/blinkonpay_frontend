// The frame shared by the account console and the staff console.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import { Ico, Lockup, type IconName } from './Ico';
import { ApiError, api,onConfirmNeeded, setCsrfToken, type Me } from './api';
import { Loading, Problem } from './ui';
import { disablePush } from './push';

export type SignedIn = Extract<Me, { status: 'SIGNED_IN' }>;

/** The signed-in person; `me` is null once we know nobody is. */
export function useMe() {
  const [me, setMe] = useState<SignedIn | null>();
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try {
      const got = await api<Me>('/me');
      setCsrfToken(got.csrf_token);
      setMe(got.status === 'SIGNED_IN' ? got : null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMe(null);
      else setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { me, error, reload };
}

/** Sends a signed-out visitor to the sign-in pop-up, and remembers where they were going. */
export function SignedOut() {
  const { pathname } = useLocation();
  sessionStorage.setItem('pay-after-sign-in', pathname);
  return <Navigate to="/?auth=signin" replace />;
}

export function Waiting({ error }: { error: string }) {
  return <div className="narrow"><Loading error={error} /></div>;
}

/** Asks for the password again before a sensitive action. */
function ConfirmIdentity({ email }: { email: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(ok: boolean) => void>(undefined);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => onConfirmNeeded(() => new Promise<boolean>((resolve) => {
    answer.current = resolve;
    setPassword('');
    setError('');
    dialog.current!.showModal();
  })), []);

  const finish = (ok: boolean) => {
    answer.current?.(ok);
    answer.current = undefined;
    dialog.current!.close();
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const result = await api<{ status: string; csrf_token: string }>('/auth/sessions', 'POST', { email, password });
      setCsrfToken(result.csrf_token);
      finish(result.status === 'SIGNED_IN');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <dialog ref={dialog} className="confirm" onCancel={() => finish(false)}>
      <h2>Confirm it is you</h2>
      <p>Enter your password to continue.</p>
      <form onSubmit={submit}>
        <label>Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <Problem message={error} />
        <button>Confirm</button>
        <button type="button" className="secondary" onClick={() => finish(false)}>Cancel</button>
      </form>
    </dialog>
  );
}

export interface NavItem { to: string; icon: IconName; label: string; end?: boolean; newTab?: boolean }

export function Shell({ me, nav, title, badge, aside, extra, children }: {
  me: SignedIn; nav: NavItem[]; title: ReactNode; badge?: string; aside?: ReactNode; extra?: ReactNode; children: ReactNode;
}) {
  async function signOut() {
    await disablePush().catch(() => undefined);
    await api('/auth/sessions/current', 'DELETE').catch(() => undefined);
    window.location.assign('/');
  }
  return (
    <div className="shell">
      <aside className="rail">
        <Link className="brand-link" to="/"><Lockup size={28} /></Link>
        <nav aria-label="Console">
          <ul>
            {nav.map((n) => (
              <li key={n.to}>{n.newTab
                ? <a href={n.to} target="_blank" rel="noopener noreferrer" title="Opens in a new tab"><Ico name={n.icon} />{n.label}</a>
                : <NavLink to={n.to} end={n.end}><Ico name={n.icon} />{n.label}</NavLink>}</li>
            ))}
          </ul>
        </nav>
        <div className="rail-foot">
          <div className="account">
            <span className="avatar" aria-hidden="true">{(me.full_name || me.email).charAt(0)}</span>
            <span className="who"><b>{me.full_name}</b><span>{me.email}</span></span>
          </div>
          {extra}
          <button type="button" className="link" onClick={() => void signOut()}><Ico name="signOut" />Sign out</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="business">{title}</span>
          {badge && <span className="account-badge">{badge}</span>}
          <p className="mode">Sandbox: no real money moves</p>
          {aside}
        </header>
        <main>{children}</main>
      </div>
      <ConfirmIdentity email={me.email} />
    </div>
  );
}
