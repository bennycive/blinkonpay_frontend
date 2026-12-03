// The first page of an account: balances in a dark band, then what needs attention and how it is going.
import { Link } from 'react-router-dom';
import { Ico, type IconName } from '../Ico';
import { api, type Payment, type PayoutAccount } from '../api';
import { Copy, Status, dateTime, money, useLoad, useWork } from '../ui';
import { usePay } from './App';

export const STATE_TEXT: Record<string, { title: string; text: string }> = {
  NOT_SUBMITTED: { title: 'Verify your account', text: 'Send your details and documents. You can only withdraw after verification.' },
  PENDING: { title: 'Verification is being reviewed', text: 'Our staff are checking your documents. You will get a notification.' },
  REJECTED: { title: 'Verification was rejected', text: 'Correct the problem below and send it again.' },
  SUSPENDED: { title: 'BlinqOn Pay is suspended', text: 'You cannot collect or withdraw. Contact support.' },
};

const DAY = 86_400_000;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** TZS collected on each of the last seven days, oldest first. */
function lastWeek(payments: Payment[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() - (6 - i) * DAY));
  const sums = new Map(days.map((d) => [dayKey(d), 0]));
  for (const p of payments) {
    if (p.status !== 'SUCCEEDED' || !p.paid_at) continue;
    const key = dayKey(new Date(p.paid_at));
    if (sums.has(key)) sums.set(key, sums.get(key)! + Number(p.amount));
  }
  return days.map((d) => ({ label: d.toLocaleDateString('en', { weekday: 'short' }), value: sums.get(dayKey(d))! }));
}

function WeekChart({ payments }: { payments: Payment[] }) {
  const week = lastWeek(payments);
  const total = week.reduce((s, d) => s + d.value, 0);
  const top = Math.max(...week.map((d) => d.value), 1);
  const W = 420; const H = 150; const L = 8; const R = 8; const T = 10; const B = 26;
  const x = (i: number) => L + (i * (W - L - R)) / 6;
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = week.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  return (
    <div className="chart">
      <p className="chart-total">Collected in 7 days <b>{money(total)}</b></p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Collected each day for the last 7 days: ${week.map((d) => `${d.label} ${d.value}`).join(', ')}`}>
        <defs>
          <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0a84ff" stopOpacity=".28" /><stop offset="1" stopColor="#0a84ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((f) => <line key={f} className="grid" x1={L} x2={W - R} y1={T + f * (H - T - B)} y2={T + f * (H - T - B)} />)}
        <polygon className="area" points={`${x(0)},${H - B} ${line} ${x(6)},${H - B}`} />
        <polyline className="line" points={line} />
        {week.map((d, i) => <circle key={i} className="dot" cx={x(i)} cy={y(d.value)} r={d.value > 0 ? 3.5 : 0} />)}
        {week.map((d, i) => <text key={d.label + i} x={x(i)} y={H - 6} textAnchor="middle">{d.label}</text>)}
      </svg>
    </div>
  );
}

const GROUPS: { label: string; statuses: string[]; color: string }[] = [
  { label: 'Paid', statuses: ['SUCCEEDED'], color: '#16a34a' },
  { label: 'Waiting', statuses: ['PENDING', 'PROCESSING'], color: '#f5a524' },
  { label: 'Not paid', statuses: ['FAILED', 'EXPIRED', 'CANCELLED'], color: '#c9d0dd' },
];

function Donut({ payments }: { payments: Payment[] }) {
  const parts = GROUPS.map((g) => {
    const of = payments.filter((p) => g.statuses.includes(p.status));
    return { ...g, count: of.length, amount: of.reduce((s, p) => s + Number(p.amount), 0) };
  });
  const total = payments.length;
  const R = 58; const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut-row">
      <div className="donut">
        <svg viewBox="0 0 160 160" role="img" aria-label={`${total} payments: ${parts.map((p) => `${p.count} ${p.label.toLowerCase()}`).join(', ')}`}>
          <circle cx="80" cy="80" r={R} fill="none" stroke="#eef0f4" strokeWidth="22" />
          {total > 0 && parts.map((p) => {
            const length = (p.count / total) * C;
            const circle = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.color} strokeWidth="22"
              strokeDasharray={`${length} ${C - length}`} strokeDashoffset={-offset} />;
            offset += length;
            return circle;
          })}
        </svg>
        <div className="donut-mid"><b>{total}</b><small>payments</small></div>
      </div>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.label} style={{ ['--fill' as string]: p.color }}>
            <i /><span>{p.label} ({p.count})</span><em>{money(p.amount)}</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Overview() {
  const { summary, root, tenant } = usePay();
  const { profile, balance, totals } = summary;
  const verified = profile.status === 'VERIFIED';
  const developer = profile.kind === 'DEVELOPER';
  const payments = useLoad(() => api<{ items: Payment[] }>(`${root}/payments`), [root], 8000);
  const canSeeAccounts = ['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role);
  const accounts = useLoad(async () => (canSeeAccounts
    ? api<{ items: PayoutAccount[] }>(`${root}/payout-accounts`) : { items: [] }), [root, canSeeAccounts]);
  const { busy, work } = useWork();
  const items = payments.data?.items ?? [];
  const open = items.filter((p) => p.status === 'PENDING').slice(0, 4);

  const steps = developer ? [
    { done: false, to: '/app/developers', label: 'Generate your API key and secret' },
    { done: totals.paid_count > 0, to: '/app/payments', label: 'Receive your first test payment' },
    { done: false, to: '/docs/start/quickstart', label: 'Follow the quickstart in the documentation' },
  ] : [
    { done: verified, to: '/app/verification', label: profile.kind === 'INDIVIDUAL' ? 'Complete your registration (KYC)' : 'Complete your business registration (KYB)' },
    { done: totals.paid_count > 0, to: '/app/payments', label: 'Receive your first test payment' },
    { done: Boolean(accounts.data?.items.some((a) => a.status === 'VERIFIED')), to: '/app/withdraw', label: 'Add a verified payout account' },
    { done: totals.withdrawal_count > 0, to: '/app/withdraw', label: 'Withdraw money' },
  ];
  const links: { to: string; label: string; icon: IconName; newTab?: boolean }[] = [
    { to: '/app/payments', label: 'New payment link', icon: 'link' },
    { to: '/app/receipts', label: 'Receipts', icon: 'receipt' },
    { to: '/docs/start/overview', label: 'API documentation', icon: 'code', newTab: true },
  ];

  return (
    <>
      <section className="band" aria-label="Balances">
        <div className="band-inner">
          <div className="band-cards">
            <Link className="bal white" to={developer ? '/app/payments' : '/app/withdraw'}>
              <span>Available balance</span><b>{money(balance.available)}</b>
              <small>{developer ? 'Test money' : 'You can withdraw this'}</small>
            </Link>
            <Link className="bal blue" to="/app/payments">
              <span>Collected</span><b>{money(totals.collected)}</b>
              <small>{totals.paid_count} paid · fees {money(totals.fees)}</small>
            </Link>
            <Link className="bal dark" to={developer ? '/app/payments' : '/app/withdraw'}>
              <span>{developer ? 'Waiting for payment' : 'Being withdrawn'}</span>
              <b>{developer ? String(totals.open_count) : money(balance.held)}</b>
              <small>{developer ? 'Open payment requests' : 'Waiting for approval'}</small>
            </Link>
          </div>
          <ul className="band-links">
            {links.map((l) => (
              <li key={l.label}>{l.newTab
                ? <a href={l.to} target="_blank" rel="noopener noreferrer"><Ico name={l.icon} />{l.label}<Ico name="arrow" /></a>
                : <Link to={l.to}><Ico name={l.icon} />{l.label}<Ico name="arrow" /></Link>}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="lift">
        {developer && (
          <div className="banner verified">
            <Ico name="code" />
            <div>
              <b>Developer account</b>
              <span>Free, for testing. Each payment can be at most {money(summary.limits?.max_payment ?? 0, summary.limits?.currency)}. It cannot withdraw.</span>
            </div>
          </div>
        )}
        {!verified && !developer && (
          <div className={`banner ${profile.status.toLowerCase()}`}>
            <Ico name="shield" />
            <div>
              <b>{STATE_TEXT[profile.status].title}</b>
              <span>{STATE_TEXT[profile.status].text} {profile.review_note}</span>
            </div>
            {['NOT_SUBMITTED', 'REJECTED'].includes(profile.status) && <Link className="action" to="/app/verification">Start</Link>}
          </div>
        )}

        <div className="cards-2">
          <section className="card">
            <div className="card-head"><h2>Waiting for payment</h2><Link to="/app/payments">See all</Link></div>
            {open.length === 0 ? <p className="nothing">Nothing is waiting. Make a payment link to get paid.</p> : (
              <ul className="rows waiting">
                {open.map((p) => (
                  <li key={p.id}>
                    <span className="who-row"><b>{p.description}</b><small>{p.reference ?? 'No reference'}</small></span>
                    <span className="amount">{money(p.amount, p.currency)}</span>
                    <Copy text={p.checkout_url} label="Copy link" />
                    {canSeeAccounts ? (
                      <button type="button" className="pill-act stop" disabled={busy !== ''}
                        onClick={() => void work(p.id, async () => { await api(`${root}/payments/${p.id}/cancel`, 'POST', {}); await payments.reload(); })}>
                        Cancel</button>
                    ) : <span />}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <div className="card-head"><h2>Latest payments</h2><Link to="/app/payments">See all</Link></div>
            {items.length === 0 ? <p className="nothing">No payments yet.</p> : (
              <ul className="rows">
                {items.slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <span className="who-row"><b>{p.description}</b><small>{p.reference ?? p.receipt_no ?? ''}</small></span>
                    <time>{dateTime(p.created_at)}</time>
                    <span className="amount">{money(p.amount, p.currency)}<br /><Status value={p.status} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="cards-2">
          <section className="card">
            <div className="card-head"><h2>Payments overview</h2><span className="chart-total">latest {items.length}</span></div>
            <Donut payments={items} />
          </section>
          <section className="card">
            <div className="card-head"><h2>Collected, last 7 days</h2></div>
            <WeekChart payments={items} />
          </section>
        </div>

        {steps.some((s) => !s.done) && (
          <section className="card getting">
            <div className="card-head"><h2>Getting started</h2></div>
            <ul className="steps">
              {steps.map((s) => (
                <li key={s.label} className={s.done ? 'done' : ''}>
                  <span className="mark">{s.done && <Ico name="check" />}</span>
                  {s.to.startsWith('/docs')
                    ? <a href={s.to} target="_blank" rel="noopener noreferrer">{s.label}</a>
                    : <Link to={s.to}>{s.label}</Link>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
