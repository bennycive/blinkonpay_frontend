// The account holder's console, under /app.
import { createContext, useContext, useState, type FormEvent } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { KINDS, KindPicker, createPayAccount } from '../auth';
import { Notifications } from '../Notifications';
import { Shell, SignedOut, Waiting, useMe, type NavItem, type SignedIn } from '../Shell';
import { api, type Kind, type Membership, type Summary } from '../api';
import { Loading, Problem, useLoad, useWork } from '../ui';
import { Developers } from './Developers';
import { Overview } from './Overview';
import { Payments } from './Payments';
import { Receipts } from './Receipts';
import { Security } from './Security';
import { Transactions } from './Transactions';
import { Verification } from './Verification';
import { Withdraw } from './Withdraw';

interface Context {
  me: SignedIn;
  tenant: Membership; summary: Summary & { profile: NonNullable<Summary['profile']> }; reload: () => Promise<void>;
  /** The start of every Pay address for this account. */
  root: string;
}
const PayContext = createContext<Context>(null!);
export const usePay = () => useContext(PayContext);

const NAV: (NavItem & { hideForDeveloper?: boolean })[] = [
  { to: '/app', icon: 'overview', label: 'Overview', end: true },
  { to: '/app/verification', icon: 'shield', label: 'Registration', hideForDeveloper: true },
  { to: '/app/payments', icon: 'collect', label: 'Payments' },
  { to: '/app/withdraw', icon: 'payout', label: 'Withdraw', hideForDeveloper: true },
  { to: '/app/transactions', icon: 'list', label: 'Transactions' },
  { to: '/app/receipts', icon: 'receipt', label: 'Receipts' },
  { to: '/app/developers', icon: 'code', label: 'Developers' },
  { to: '/docs/start/overview', icon: 'book', label: 'API docs', newTab: true },
  { to: '/app/security', icon: 'person', label: 'Security' },
];

export function ConsoleApp() {
  const { me, error, reload } = useMe();
  const [chosen, setChosen] = useState(() => localStorage.getItem('pay-account') ?? '');
  if (me === undefined) return <Waiting error={error} />;
  if (me === null) return <SignedOut />;
  const tenant = me.memberships.find((m) => m.tenant_id === chosen) ?? me.memberships[0];
  const choose = (id: string) => { localStorage.setItem('pay-account', id); setChosen(id); };
  if (!tenant) {
    // staff who hold no money of their own work in the staff console
    if (me.staff?.permissions.includes('pay.view')) return <Navigate to="/admin" replace />;
    return <NewAccount me={me} onDone={async (id) => { await reload(); choose(id); }} />;
  }
  return <Account key={tenant.tenant_id} me={me} tenant={tenant} choose={choose} />;
}

function Account({ me, tenant, choose }: { me: SignedIn; tenant: Membership; choose: (id: string) => void }) {
  const root = `/tenants/${tenant.tenant_id}/pay`;
  // reloaded now and then, so that a payment or a staff decision shows without a refresh
  const summary = useLoad(() => api<Summary>(root), [root], 8000);
  const profile = summary.data?.profile;
  // a developer account has no registration and cannot withdraw
  const own = profile?.kind === 'DEVELOPER' ? NAV.filter((n) => !n.hideForDeveloper) : NAV;
  const nav = me.staff?.permissions.includes('pay.view')
    ? [...own, { to: '/admin', icon: 'people' as const, label: 'Staff console' }] : own;

  const picker = me.memberships.length > 1 && (
    <select aria-label="Account" value={tenant.tenant_id} onChange={(e) => choose(e.target.value)}>
      {me.memberships.map((m) => <option key={m.tenant_id} value={m.tenant_id}>{m.tenant_name}</option>)}
    </select>
  );

  return (
    <Shell me={me} nav={nav} title={picker || tenant.tenant_name}
      badge={profile ? KINDS.find((k) => k.value === profile.kind)!.label : undefined}
      aside={<Notifications tenantId={tenant.tenant_id} />}>
      {!summary.data ? <Loading error={summary.error} />
        : !profile ? <Activate tenant={tenant} onDone={summary.reload} />
          : (
            <PayContext.Provider value={{ me, tenant, summary: { ...summary.data, profile }, reload: summary.reload, root }}>
              <Routes>
                <Route index element={<Overview />} />
                <Route path="verification" element={<Verification />} />
                <Route path="payments" element={<Payments />} />
                <Route path="withdraw" element={<Withdraw />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="receipts" element={<Receipts />} />
                <Route path="developers" element={<Developers />} />
                <Route path="security" element={<Security />} />
                <Route path="docs" element={<Navigate to="/docs/start/overview" replace />} />
                <Route path="*" element={<p className="empty">This page does not exist. <Link to="/app">Go to the overview</Link></p>} />
              </Routes>
            </PayContext.Provider>
          )}
    </Shell>
  );
}

/** For an account that exists in BlinqOn but has not used Pay yet. */
function Activate({ tenant, onDone }: { tenant: Membership; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<Kind>(tenant.account_type === 'ORGANISATION' ? 'BUSINESS' : tenant.account_type === 'DEVELOPER' ? 'DEVELOPER' : 'INDIVIDUAL');
  const [name, setName] = useState(tenant.tenant_name.slice(0, 80));
  const { busy, error, work } = useWork();
  if (!['OWNER', 'ADMIN'].includes(tenant.role)) {
    return <p className="empty">BlinqOn Pay is not set up yet. Ask an owner of this account to set it up.</p>;
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('activate', async () => {
      await api(`/tenants/${tenant.tenant_id}/pay/activate`, 'POST', { kind, display_name: name.trim() });
      await onDone();
    });
  };
  return (
    <form className="narrow-block panel setup" onSubmit={submit}>
      <h2>Set up BlinqOn Pay for {tenant.tenant_name}</h2>
      <KindPicker value={kind} onChange={setKind} />
      <label>Name that payers will see
        <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="empty">The account type cannot be changed later.</p>
      <Problem message={error} />
      <button disabled={busy !== ''} aria-busy={busy !== ''}>Set up Pay</button>
    </form>
  );
}

/** After the first sign-in: who the person is. The rest is filled in on the verification page. */
function NewAccount({ me, onDone }: { me: SignedIn; onDone: (id: string) => Promise<void> }) {
  const [kind, setKind] = useState<Kind>('INDIVIDUAL');
  const [fullName, setFullName] = useState(me.full_name);
  const [organisation, setOrganisation] = useState('');
  const { busy, error, work } = useWork();
  const navigate = useNavigate();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('create', async () => {
      await api('/me/profile', 'PATCH', { full_name: fullName.trim() });
      const id = await createPayAccount((kind === 'BUSINESS' ? organisation : fullName).trim(), kind);
      // read the name again, then go on to the personal details
      navigate(kind === 'DEVELOPER' ? '/app/developers' : '/app/verification', { replace: true });
      await onDone(id);
    });
  };
  return (
    <form className="narrow setup" onSubmit={submit}>
      <p className="step-note">{kind === 'DEVELOPER' ? 'Almost done' : 'Step 1 of 2'} · Signed in as {me.email}</p>
      <h2>Tell us about you</h2>
      <label>Your full name
        <input required maxLength={100} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </label>
      <KindPicker value={kind} onChange={setKind} />
      {kind === 'BUSINESS' && (
        <label>Organisation name
          <input required maxLength={80} autoComplete="organization" value={organisation} onChange={(e) => setOrganisation(e.target.value)} />
        </label>
      )}
      <p className="empty">{kind === 'DEVELOPER'
        ? 'Next, you get your API key to start testing. A developer account is free and each payment is limited to a small amount.'
        : `Next, you fill in the business registration: your business, and the person who acts for it.`} The account type cannot be changed later.</p>
      <Problem message={error} />
      <button disabled={busy !== ''} aria-busy={busy !== ''}>Continue</button>
    </form>
  );
}
