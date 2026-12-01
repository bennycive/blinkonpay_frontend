// The account holder's console, under /app.
import { createContext, useContext, useState, type FormEvent } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { KINDS, KindPicker, createPayAccount } from '../auth';
import { Notifications } from '../Notifications';
import { Shell, SignedOut, Waiting, useMe, type NavItem, type SignedIn } from '../Shell';
import { api, type Kind, type Membership, type Summary } from '../api';
import { Loading, Problem, useLoad, useWork } from '../ui';
import { Developers } from './Developers';
import { Overview } from './Overview';
import { Payments } from './Payments';
import { Receipts } from './Receipts';
import { Verification } from './Verification';
import { Withdraw } from './Withdraw';

interface Context {
  tenant: Membership; summary: Summary & { profile: NonNullable<Summary['profile']> }; reload: () => Promise<void>;
  /** The start of every Pay address for this account. */
  root: string;
}
const PayContext = createContext<Context>(null!);
export const usePay = () => useContext(PayContext);

const NAV: NavItem[] = [
  { to: '/app', icon: 'overview', label: 'Overview', end: true },
  { to: '/app/verification', icon: 'shield', label: 'Verification' },
  { to: '/app/payments', icon: 'collect', label: 'Payments' },
  { to: '/app/withdraw', icon: 'payout', label: 'Withdraw' },
  { to: '/app/receipts', icon: 'receipt', label: 'Receipts' },
  { to: '/app/developers', icon: 'code', label: 'Developers' },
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
  const nav = me.staff?.permissions.includes('pay.view')
    ? [...NAV, { to: '/admin', icon: 'people' as const, label: 'Staff console' }] : NAV;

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
            <PayContext.Provider value={{ tenant, summary: { ...summary.data, profile }, reload: summary.reload, root }}>
              <Routes>
                <Route index element={<Overview />} />
                <Route path="verification" element={<Verification />} />
                <Route path="payments" element={<Payments />} />
                <Route path="withdraw" element={<Withdraw />} />
                <Route path="receipts" element={<Receipts />} />
                <Route path="developers" element={<Developers />} />
                <Route path="*" element={<p className="empty">This page does not exist. <Link to="/app">Go to the overview</Link></p>} />
              </Routes>
            </PayContext.Provider>
          )}
    </Shell>
  );
}

/** For an account that exists in BlinqOn but has not used Pay yet. */
function Activate({ tenant, onDone }: { tenant: Membership; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<Kind>(tenant.account_type === 'ORGANISATION' ? 'BUSINESS' : 'INDIVIDUAL');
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

function NewAccount({ me, onDone }: { me: SignedIn; onDone: (id: string) => Promise<void> }) {
  const [kind, setKind] = useState<Kind>('INDIVIDUAL');
  const [name, setName] = useState(me.full_name);
  const { busy, error, work } = useWork();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('create', async () => onDone(await createPayAccount(name.trim(), kind)));
  };
  return (
    <form className="narrow setup" onSubmit={submit}>
      <h2>Create your Pay account</h2>
      <KindPicker value={kind} onChange={(k) => { setKind(k); setName(k === 'INDIVIDUAL' ? me.full_name : ''); }} />
      <label>{kind === 'INDIVIDUAL' ? 'Name that payers will see' : 'Organisation name'}
        <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <Problem message={error} />
      <button disabled={busy !== ''} aria-busy={busy !== ''}>Continue</button>
    </form>
  );
}
