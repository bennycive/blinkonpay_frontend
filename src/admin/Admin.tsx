// The staff console. The server checks every permission; the menu only hides what a role
// could not use.
import { createContext, useContext, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { Ico, type IconName } from '../Ico';
import { noticeDetail, noticeTitle } from '../Notifications';
import { ReceiptDialog } from '../Receipt';
import { Shell, SignedOut, Waiting, useMe, type NavItem } from '../Shell';
import { api, download, type Notice, type Receipt, type Staff } from '../api';
import { DOCUMENT_LABELS, choiceLabel, fieldLabel } from '../console/Verification';
import { waitText, type Policy } from '../passwordPolicy';
import { Loading, PageTitle, Problem, Status, Table, dateTime, money, useLoad, useWork, words } from '../ui';

const StaffContext = createContext<Staff>(null!);
const useCan = () => {
  const staff = useContext(StaffContext);
  return (permission: string) => staff.permissions.includes(permission);
};
const kindName = (k: string) => (k === 'INDIVIDUAL' ? 'Individual' : k === 'DEVELOPER' ? 'Developer' : 'Organisation');

const NAV: (NavItem & { permission: string })[] = [
  { to: '/admin', icon: 'overview', label: 'Overview', end: true, permission: 'pay.view' },
  { to: '/admin/review', icon: 'check', label: 'To review', permission: 'pay.view' },
  { to: '/admin/accounts', icon: 'people', label: 'Accounts', permission: 'pay.view' },
  { to: '/admin/transactions', icon: 'list', label: 'Transactions', permission: 'pay.view' },
  { to: '/admin/receipts', icon: 'receipt', label: 'Receipts', permission: 'pay.view' },
  { to: '/admin/notifications', icon: 'bell', label: 'Notifications', permission: 'pay.view' },
  { to: '/admin/roles', icon: 'shield', label: 'Staff and roles', permission: 'staff.manage' },
  { to: '/admin/fee', icon: 'percent', label: 'Fee and limits', permission: 'pay.manage' },
  { to: '/admin/security', icon: 'shield', label: 'Password policy', permission: 'pay.security' },
];

export function AdminApp() {
  const { me, error } = useMe();
  if (me === undefined) return <Waiting error={error} />;
  if (me === null) return <SignedOut />;
  const staff = me.staff;
  if (!staff?.permissions.includes('pay.view')) {
    return <div className="narrow"><h1>Not available</h1><p>This page is for BlinqOn Pay staff.</p><Link className="action" to="/app">Go to your account</Link></div>;
  }
  const nav: NavItem[] = NAV.filter((n) => staff.permissions.includes(n.permission));
  if (me.memberships.length > 0) nav.push({ to: '/app', icon: 'wallet', label: 'My account' });
  return (
    <StaffContext.Provider value={staff}>
      <Shell me={me} nav={nav} title="Pay staff console" badge={words(staff.role)}>
        <Routes>
          <Route index element={<AdminOverview />} />
          <Route path="review" element={<Review />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="accounts/:id" element={<Account />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="receipts" element={<AdminReceipts />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="roles" element={<Roles />} />
          <Route path="fee" element={<Fee />} />
          <Route path="security" element={<PasswordPolicy />} />
          <Route path="*" element={<p className="empty">This page does not exist.</p>} />
        </Routes>
      </Shell>
    </StaffContext.Provider>
  );
}

function AdminOverview() {
  const data = useLoad(() => api<Record<string, string | number>>('/pay-admin/overview'), [], 8000);
  if (!data.data) return <Loading error={data.error} />;
  const d = data.data;
  const tiles: [string, string, string, IconName, string][] = [
    ['Accounts', String(d.accounts), `${d.verified} verified`, 'people', '/admin/accounts'],
    ['Verifications to review', String(d.pending_verifications), 'KYC and KYB', 'shield', '/admin/review'],
    ['Payout accounts to review', String(d.pending_payout_accounts), 'Bank and mobile money', 'bank', '/admin/review'],
    ['Withdrawals to decide', String(d.pending_withdrawals), 'Waiting for finance', 'payout', '/admin/review'],
    ['Collected', money(d.collected), `${d.paid_count} successful payments`, 'collect', '/admin/transactions'],
    ['Fees earned', money(d.fees), 'From successful payments', 'percent', '/admin/transactions'],
    ['Owed to accounts', money(Number(d.owed_available) + Number(d.owed_held)), `${money(d.owed_held)} being withdrawn`, 'wallet', '/admin/accounts'],
    ['Paid out', money(d.paid_out), 'Completed withdrawals', 'receipt', '/admin/receipts'],
  ];
  return (
    <>
      <PageTitle title="Overview" />
      <ul className="tiles">
        {tiles.map(([label, value, note, icon, to]) => (
          <li key={label}><Link className="tile" to={to}>
            <span className="tile-icon"><Ico name={icon} /></span><span className="tile-label">{label}</span>
            <span className="tile-value">{value}</span><small>{note}</small>
          </Link></li>
        ))}
      </ul>
    </>
  );
}

/** Approve or reject, with the reason that the account holder will read. */
function Decide({ path, extra, onDone, approveLabel = 'Approve' }: {
  path: string; extra?: Record<string, unknown>; onDone: () => Promise<void>; approveLabel?: string;
}) {
  const [note, setNote] = useState('');
  const { busy, error, work } = useWork();
  const send = (decision: 'APPROVE' | 'REJECT') => void work(decision, async () => {
    if (decision === 'REJECT' && !note.trim()) throw new Error('Write the reason for rejecting.');
    await api(path, 'POST', { decision, note: note.trim() || null, ...(decision === 'APPROVE' ? extra : {}) });
    await onDone();
  });
  return (
    <div className="decide">
      <input aria-label="Reason or note" placeholder="Reason (needed to reject)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="button" className="compact" disabled={busy !== ''} aria-busy={busy === 'APPROVE'} onClick={() => send('APPROVE')}>{approveLabel}</button>
      <button type="button" className="secondary compact" disabled={busy !== ''} aria-busy={busy === 'REJECT'} onClick={() => send('REJECT')}>Reject</button>
      <Problem message={error} />
    </div>
  );
}

interface Queue {
  verifications: { business_id: string; display_name: string; kind: string; submitted_at: string }[];
  payout_accounts: QueueAccount[];
  withdrawals: (QueueAccount & { amount: string; currency: string })[];
}
interface QueueAccount {
  id: string; business_id: string; display_name: string; verified_name: string | null; provider_name: string;
  number_last4: string; account_number: string | null; holder_name: string; created_at: string; kind?: string;
}

function Review() {
  const can = useCan();
  const queue = useLoad(() => api<Queue>('/pay-admin/queue'), [], 10000);
  if (!queue.data) return <Loading error={queue.error} />;
  const { verifications, payout_accounts: accounts, withdrawals } = queue.data;
  const money_to = (a: QueueAccount) => (
    <dl className="facts">
      <div><dt>Account</dt><dd><Link to={`/admin/accounts/${a.business_id}`}>{a.display_name}</Link></dd></div>
      <div><dt>Send to</dt><dd>{a.provider_name}, {a.account_number ?? `…${a.number_last4}`}</dd></div>
      <div><dt>Name on the payout account</dt><dd>{a.holder_name}</dd></div>
      <div><dt>Verified name</dt><dd>{a.verified_name ?? '—'}
        {a.verified_name && a.verified_name.trim().toLowerCase() !== a.holder_name.trim().toLowerCase()
          && <span className="status wait">Names differ: check</span>}</dd></div>
    </dl>
  );
  return (
    <>
      <PageTitle title="To review" />
      <section className="panel">
        <h2>Verifications ({verifications.length})</h2>
        <Table head={['Account', 'Type', 'Sent', '']} empty="Nothing is waiting.">
          {verifications.map((v) => (
            <tr key={v.business_id}>
              <td>{v.display_name}</td><td>{kindName(v.kind)} ({v.kind === 'INDIVIDUAL' ? 'KYC' : 'KYB'})</td><td>{dateTime(v.submitted_at)}</td>
              <td className="end"><Link className="action compact" to={`/admin/accounts/${v.business_id}`}>Open</Link></td>
            </tr>
          ))}
        </Table>
      </section>
      <section className="panel">
        <h2>Payout accounts ({accounts.length})</h2>
        {accounts.length === 0 ? <p className="empty">Nothing is waiting.</p> : (
          <ul className="requests">{accounts.map((a) => (
            <li key={a.id}>{money_to(a)}
              {can('pay.verify') ? <Decide path={`/pay-admin/payout-accounts/${a.id}/decision`} onDone={queue.reload} approveLabel="Verify" />
                : <p className="empty">Your role cannot verify accounts.</p>}
            </li>))}</ul>
        )}
      </section>
      <section className="panel">
        <h2>Withdrawals ({withdrawals.length})</h2>
        {withdrawals.length === 0 ? <p className="empty">Nothing is waiting.</p> : (
          <ul className="requests">{withdrawals.map((w) => (
            <li key={w.id}><p className="request-amount">{money(w.amount, w.currency)} <small>asked {dateTime(w.created_at)}</small></p>{money_to(w)}
              {can('pay.payouts') ? <Decide path={`/pay-admin/withdrawals/${w.id}/decision`} onDone={queue.reload} approveLabel="Approve and send" />
                : <p className="empty">Your role cannot decide withdrawals.</p>}
            </li>))}</ul>
        )}
      </section>
    </>
  );
}

interface AccountRow {
  business_id: string; display_name: string; verified_name: string | null; kind: string; status: string;
  owner: string | null; available: string; held: string; created_at: string;
}

function Accounts() {
  const [q, setQ] = useState('');
  const list = useLoad(() => api<{ items: AccountRow[] }>(`/pay-admin/accounts?q=${encodeURIComponent(q)}`), [q]);
  return (
    <>
      <PageTitle title="Accounts"><input className="search" type="search" aria-label="Search accounts" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /></PageTitle>
      <section className="panel">
        {!list.data ? <Loading error={list.error} /> : (
          <Table head={['Account', 'Owner', 'Type', 'Status', 'Available', 'Being withdrawn', '']} empty="No account found.">
            {list.data.items.map((a) => (
              <tr key={a.business_id}>
                <td><b>{a.display_name}</b></td><td>{a.owner}</td><td>{kindName(a.kind)}</td><td><Status value={a.status} /></td>
                <td>{money(a.available)}</td><td>{money(a.held)}</td>
                <td className="end"><Link className="action compact" to={`/admin/accounts/${a.business_id}`}>Open</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}

interface AccountDetail {
  business_id: string; display_name: string; verified_name: string | null; kind: string; status: string;
  review_note: string | null; submitted_at: string | null; balance: { available: string; held: string };
  details: Record<string, string> | null;
  members: { email: string; full_name: string; role: string }[];
  documents: { id: string; doc_type: string; media_type: string; size_bytes: number }[];
  payout_accounts: { id: string; provider_name: string; number_last4: string; holder_name: string; status: string }[];
  payments: { id: string; amount: string; fee: string; currency: string; status: string; description: string; receipt_no: string | null; created_at: string }[];
  withdrawals: { id: string; amount: string; currency: string; status: string; receipt_no: string | null; created_at: string }[];
  notifications: Notice[];
}

function Account() {
  const { id } = useParams();
  const can = useCan();
  const data = useLoad(() => api<AccountDetail>(`/pay-admin/accounts/${id}`), [id]);
  const [verifiedName, setVerifiedName] = useState<string>();
  const [reason, setReason] = useState('');
  const { busy, error, work } = useWork();
  const a = data.data;
  if (!a) return <Loading error={data.error} />;
  const suspended = a.status === 'SUSPENDED';
  const name = verifiedName ?? a.details?.legal_name ?? '';
  return (
    <>
      <PageTitle title={a.display_name}><div className="row"><Status value={a.status} /><Link to="/admin/accounts">All accounts</Link></div></PageTitle>
      <dl className="figures">
        <div><dt>Type</dt><dd>{kindName(a.kind)}</dd></div>
        <div><dt>Available</dt><dd>{money(a.balance.available)}</dd></div>
        <div><dt>Being withdrawn</dt><dd>{money(a.balance.held)}</dd></div>
      </dl>
      <div className="two">
        <section className="panel">
          <h2>{a.kind === 'INDIVIDUAL' ? 'Identity (KYC)' : a.kind === 'DEVELOPER' ? 'Developer account' : 'Organisation (KYB)'}</h2>
          {a.details ? (
            <dl className="facts">{Object.entries(a.details).map(([k, v]) => (
              <div key={k}><dt>{fieldLabel(a.kind, k)}</dt><dd>{/_type$|^industry$/.test(k) ? choiceLabel(v) : v}</dd></div>))}</dl>
          ) : <p className="empty">{a.submitted_at ? 'Your role does not show identity details.' : 'Nothing was sent yet.'}</p>}
          {a.verified_name && <p>Verified name: <b>{a.verified_name}</b></p>}
          {a.review_note && <p>Last note: {a.review_note}</p>}
        </section>
        <section className="panel">
          <h2>Documents</h2>
          {a.documents.length === 0 ? <p className="empty">No document.</p> : (
            <ul className="documents">{a.documents.map((d) => (
              <li key={d.id}><div><b>{DOCUMENT_LABELS[d.doc_type] ?? d.doc_type}</b><small>{Math.ceil(d.size_bytes / 1024)} KB</small></div>
                {can('pay.verify') && <button type="button" className="secondary compact" disabled={busy !== ''}
                  onClick={() => void work(d.id, () => download(`/pay-admin/documents/${d.id}`,
                    `${d.doc_type.toLowerCase()}.${d.media_type === 'application/pdf' ? 'pdf' : d.media_type.split('/')[1]}`))}>Download</button>}
              </li>))}</ul>
          )}
          <p className="empty">Members: {a.members.map((m) => `${m.full_name} (${m.email}, ${words(m.role)})`).join('; ')}</p>
        </section>
      </div>
      <Problem message={error} />

      {a.status === 'PENDING' && can('pay.verify') && (
        <section className="panel">
          <h2>Decide the verification</h2>
          <label>Verified name (as written on the documents)
            <input maxLength={160} value={name} onChange={(e) => setVerifiedName(e.target.value)} />
          </label>
          <Decide path={`/pay-admin/accounts/${a.business_id}/verification`} extra={{ verified_name: name.trim() }} onDone={data.reload} />
        </section>
      )}
      {can('pay.manage') && (
        <section className="panel">
          <h2>{suspended ? 'Restore this account' : 'Suspend this account'}</h2>
          <p className="empty">{suspended ? 'It can collect and withdraw again.' : 'A suspended account cannot collect or withdraw.'}</p>
          <form className="plain inline" onSubmit={(e) => {
            e.preventDefault();
            void work('status', async () => {
              await api(`/pay-admin/accounts/${a.business_id}/status`, 'POST', { action: suspended ? 'RESTORE' : 'SUSPEND', reason: reason.trim() });
              setReason('');
              await data.reload();
            });
          }}>
            <label className="grow">Reason<input required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            <button className={suspended ? undefined : 'danger-button'} disabled={busy !== ''}>{suspended ? 'Restore' : 'Suspend'}</button>
          </form>
        </section>
      )}

      <section className="panel">
        <h2>Payout accounts</h2>
        <Table head={['Account', 'Name', 'Status']} empty="No payout account.">
          {a.payout_accounts.map((p) => <tr key={p.id}><td>{p.provider_name} …{p.number_last4}</td><td>{p.holder_name}</td><td><Status value={p.status} /></td></tr>)}
        </Table>
      </section>
      <section className="panel">
        <h2>Latest payments</h2>
        <Table head={['Date', 'For', 'Amount', 'Fee', 'Status', 'Receipt']} empty="No payments.">
          {a.payments.map((p) => <tr key={p.id}><td>{dateTime(p.created_at)}</td><td className="clip">{p.description}</td><td>{money(p.amount, p.currency)}</td><td>{money(p.fee, p.currency)}</td><td><Status value={p.status} /></td><td>{p.receipt_no ?? '—'}</td></tr>)}
        </Table>
      </section>
      <section className="panel">
          <h2>Latest withdrawals</h2>
          <Table head={['Date', 'Amount', 'Status', 'Receipt']} empty="No withdrawals.">
            {a.withdrawals.map((w) => <tr key={w.id}><td>{dateTime(w.created_at)}</td><td>{money(w.amount, w.currency)}</td><td><Status value={w.status} /></td><td>{w.receipt_no ?? '—'}</td></tr>)}
          </Table>
      </section>
      <section className="panel">
          <h2>Notifications sent</h2>
          <Table head={['Date', 'Notice', 'Read']} empty="No notifications.">
            {a.notifications.map((n) => <tr key={n.id}><td>{dateTime(n.created_at)}</td><td>{noticeTitle(n)} <small>{noticeDetail(n)}</small></td><td>{n.read ? 'Yes' : 'No'}</td></tr>)}
          </Table>
      </section>
    </>
  );
}

interface Transaction {
  id: string; display_name: string; amount: string; fee: string; currency: string; status: string; method: string | null;
  description: string; failure_reason: string | null; receipt_no: string | null; created_at: string;
}

function Transactions() {
  const list = useLoad(() => api<{ items: Transaction[] }>('/pay-admin/transactions'), [], 10000);
  return (
    <>
      <PageTitle title="Transactions" />
      <section className="panel">
        {!list.data ? <Loading error={list.error} /> : (
          <Table head={['Date', 'Account', 'For', 'Method', 'Amount', 'Fee', 'Status', 'Receipt']} empty="No payments yet.">
            {list.data.items.map((p) => (
              <tr key={p.id}>
                <td>{dateTime(p.created_at)}</td><td>{p.display_name}</td><td className="clip">{p.description}</td>
                <td>{p.method ? words(p.method) : '—'}</td><td>{money(p.amount, p.currency)}</td><td>{money(p.fee, p.currency)}</td>
                <td title={p.failure_reason ?? undefined}><Status value={p.status} /></td><td>{p.receipt_no ?? '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}

function AdminReceipts() {
  const [q, setQ] = useState('');
  const [shown, setShown] = useState<Receipt>();
  const list = useLoad(() => api<{ items: Receipt[] }>(`/pay-admin/receipts?q=${encodeURIComponent(q)}`), [q]);
  return (
    <>
      <PageTitle title="Receipts"><input className="search" type="search" aria-label="Search receipts" placeholder="Receipt number or account" value={q} onChange={(e) => setQ(e.target.value)} /></PageTitle>
      <section className="panel">
        {!list.data ? <Loading error={list.error} /> : (
          <Table head={['Receipt', 'Date', 'Account', 'Type', 'Details', 'Amount', '']} empty="No receipt found.">
            {list.data.items.map((r) => (
              <tr key={r.receipt_no}>
                <td><b>{r.receipt_no}</b></td><td>{dateTime(r.at)}</td><td>{r.display_name}</td><td>{r.type === 'COLLECTION' ? 'Money in' : 'Money out'}</td>
                <td className="clip">{r.detail}</td><td>{money(r.amount, r.currency)}</td>
                <td className="end"><button type="button" className="secondary compact" onClick={() => setShown(r)}>View</button></td>
              </tr>
            ))}
          </Table>
        )}
      </section>
      {shown && <ReceiptDialog receipt={shown} holder={shown.display_name ?? ''} onClose={() => setShown(undefined)} />}
    </>
  );
}

function AdminNotifications() {
  const list = useLoad(() => api<{ items: Notice[] }>('/pay-admin/notifications'), [], 10000);
  return (
    <>
      <PageTitle title="Notifications" />
      <section className="panel">
        <p className="empty">The latest notices that BlinqOn Pay sent to accounts.</p>
        {!list.data ? <Loading error={list.error} /> : (
          <Table head={['Date', 'Account', 'Notice', 'Detail', 'Read']} empty="No notifications yet.">
            {list.data.items.map((n) => (
              <tr key={n.id}><td>{dateTime(n.created_at)}</td><td>{n.display_name}</td>
                <td>{noticeTitle(n)}{(n.detail.count ?? 1) > 1 ? ` (${n.detail.count})` : ''}</td><td>{noticeDetail(n)}</td><td>{n.read ? 'Yes' : 'No'}</td></tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}

interface StaffList {
  staff: { id: string; email: string; full_name: string; role: string }[];
  permissions: { code: string; label: string }[];
  roles: Record<string, string[]>;
}

/** The same staff and roles as BlinqOn Gate. This page changes only the Pay permissions. */
function Roles() {
  const list = useLoad(() => api<StaffList>('/admin/staff'), []);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('SUPPORT');
  const { busy, error, work } = useWork();
  const isSuper = useContext(StaffContext).role === 'SUPER_ADMIN';
  if (!list.data) return <Loading error={list.error} />;
  const { staff, permissions, roles } = list.data;
  const mine = permissions.filter((p) => p.code.startsWith('pay.'));
  const names = Object.keys(roles);

  const give = (e: FormEvent) => {
    e.preventDefault();
    void work('staff', async () => { await api('/admin/staff', 'POST', { email: email.trim(), role }); setEmail(''); await list.reload(); });
  };
  const toggle = (r: string, code: string, on: boolean) => void work(`${r}${code}`, async () => {
    // all the role's other permissions are kept as they are
    await api(`/admin/roles/${r}`, 'PUT', { permissions: on ? [...roles[r], code] : roles[r].filter((x) => x !== code) });
    await list.reload();
  });

  return (
    <>
      <PageTitle title="Staff and roles" />
      <Problem message={error} />
      <section className="panel">
        <h2>What each role may do in Pay</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Permission</th>{names.map((r) => <th key={r}>{words(r)}</th>)}</tr></thead>
            <tbody>{mine.map((p) => (
              <tr key={p.code}>
                <td className="wrap-cell">{p.label.replace('BlinqOn Pay: ', '')}</td>
                {names.map((r) => <td key={r}><input type="checkbox" className="tick" aria-label={`${words(r)}: ${p.code}`}
                  checked={roles[r].includes(p.code)} disabled={!isSuper || r === 'SUPER_ADMIN' || busy !== ''}
                  onChange={(e) => toggle(r, p.code, e.target.checked)} /></td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>Staff</h2>
        {isSuper && (
          <form className="plain inline" onSubmit={give}>
            <label>Email of a registered person<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Role<select value={role} onChange={(e) => setRole(e.target.value)}>
              {names.map((r) => <option key={r} value={r}>{words(r)}</option>)}<option value="NONE">Remove from staff</option>
            </select></label>
            <button disabled={busy !== ''} aria-busy={busy === 'staff'}>Save</button>
          </form>
        )}
        <p className="empty">Staff and their roles are shared with BlinqOn Gate.</p>
        <Table head={['Name', 'Email', 'Role']} empty="No staff.">
          {staff.map((s) => <tr key={s.id}><td>{s.full_name}</td><td>{s.email}</td><td>{words(s.role)}</td></tr>)}
        </Table>
      </section>
    </>
  );
}

function Fee() {
  const current = useLoad(() => api<{ fee_percent: string; developer_max_tzs: string }>('/pay-admin/settings'), []);
  const [value, setValue] = useState<string>();
  const [limit, setLimit] = useState<string>();
  const [saved, setSaved] = useState(false);
  const { busy, error, work } = useWork();
  if (!current.data) return <Loading error={current.error} />;
  return (
    <>
      <PageTitle title="Fee and limits" />
      <form className="panel narrow-block setup" onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        void work('fee', async () => { await api('/pay-admin/settings', 'PUT', { fee_percent: value ?? current.data!.fee_percent, developer_max_tzs: limit ?? current.data!.developer_max_tzs }); setSaved(true); await current.reload(); });
      }}>
        <label>Fee on each successful payment (%)
          <input required type="number" min={0} max={20} step="0.01" value={value ?? current.data.fee_percent} onChange={(e) => { setValue(e.target.value); setSaved(false); }} />
          <small>From 0 to 20. It applies to payments made after you save. No fee is preset.</small>
        </label>
        <label>Largest payment of a developer account (TZS)
          <input required type="number" min={100} max={10000} step="1" value={limit ?? current.data.developer_max_tzs} onChange={(e) => { setLimit(e.target.value); setSaved(false); }} />
          <small>From 100 to 10,000. Developer accounts are for testing, so their payments stay small.</small>
        </label>
        <Problem message={error} />
        {saved && <p className="ok" role="status">Saved.</p>}
        <button disabled={busy !== ''} aria-busy={busy !== ''}>Save</button>
      </form>
    </>
  );
}

/** For staff whose role has pay.security: the rules for the passwords people set from now on. */
function PasswordPolicy() {
  const current = useLoad(() => api<Policy & { limits: { min_length: number[]; min_age_hours: number[] } }>('/pay-admin/password-policy'), []);
  const [draft, setDraft] = useState<Policy>();
  const [saved, setSaved] = useState(false);
  const { busy, error, work } = useWork();
  if (!current.data) return <Loading error={current.error} />;
  const { limits, ...stored } = current.data;
  const p = draft ?? stored;
  const edit = (change: Partial<Policy>) => { setDraft({ ...p, ...change }); setSaved(false); };
  const rule = (key: 'require_upper' | 'require_lower' | 'require_digit' | 'require_symbol', label: string) => (
    <label className="check"><input type="checkbox" className="tick" checked={p[key]} onChange={(e) => edit({ [key]: e.target.checked })} />{label}</label>
  );
  return (
    <>
      <PageTitle title="Password policy" />
      <form className="panel narrow-block setup" onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        void work('policy', async () => { await api('/pay-admin/password-policy', 'PUT', p); setSaved(true); setDraft(undefined); await current.reload(); });
      }}>
        <p className="empty">These rules apply to a password when someone creates an account, resets a forgotten password or changes it. Passwords that already exist are not affected.</p>
        <label>Shortest password (characters)
          <input required type="number" min={limits.min_length[0]} max={limits.min_length[1]} step="1" value={p.min_length}
            onChange={(e) => edit({ min_length: Number(e.target.value) })} />
          <small>From {limits.min_length[0]} to {limits.min_length[1]}. A long password is stronger than a complicated short one.</small>
        </label>
        <fieldset className="rules"><legend>A password must include</legend>
          {rule('require_upper', 'An uppercase letter')}
          {rule('require_lower', 'A lowercase letter')}
          {rule('require_digit', 'A number')}
          {rule('require_symbol', 'A symbol such as ! or -')}
        </fieldset>
        <label>Time before a password can be changed again (hours)
          <input required type="number" min={limits.min_age_hours[0]} max={limits.min_age_hours[1]} step="1" value={p.min_age_hours}
            onChange={(e) => edit({ min_age_hours: Number(e.target.value) })} />
          <small>0 means no waiting. {p.min_age_hours > 0 ? `After a password is set, its owner waits ${waitText(p.min_age_hours)} before changing it.` : ''} A forgotten password can always be reset with a code.</small>
        </label>
        <Problem message={error} />
        {saved && <p className="ok" role="status">Saved. The new rules apply from now on.</p>}
        <button disabled={busy !== ''} aria-busy={busy !== ''}>Save policy</button>
      </form>
    </>
  );
}