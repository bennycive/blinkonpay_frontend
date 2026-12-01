import { Link } from 'react-router-dom';
import { Ico, type IconName } from '../Ico';
import { api, type Payment, type PayoutAccount } from '../api';
import { PageTitle, Status, Table, dateTime, money, useLoad } from '../ui';
import { usePay } from './App';

export const STATE_TEXT: Record<string, { title: string; text: string }> = {
  NOT_SUBMITTED: { title: 'Verify your account', text: 'Send your details and documents. You can only withdraw after verification.' },
  PENDING: { title: 'Verification is being reviewed', text: 'Our staff are checking your documents. You will get a notification.' },
  REJECTED: { title: 'Verification was rejected', text: 'Correct the problem below and send it again.' },
  SUSPENDED: { title: 'BlinqOn Pay is suspended', text: 'You cannot collect or withdraw. Contact support.' },
};

export function Overview() {
  const { summary, root, tenant } = usePay();
  const { profile, balance, totals } = summary;
  const verified = profile.status === 'VERIFIED';
  const payments = useLoad(() => api<{ items: Payment[] }>(`${root}/payments`), [root], 8000);
  const canSeeAccounts = ['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role);
  const accounts = useLoad(async () => (canSeeAccounts
    ? api<{ items: PayoutAccount[] }>(`${root}/payout-accounts`) : { items: [] }), [root, canSeeAccounts]);

  const tiles: { label: string; value: string; note: string; icon: IconName; to: string }[] = [
    { label: 'Available balance', value: money(balance.available), note: 'You can withdraw this', icon: 'wallet', to: '/app/withdraw' },
    { label: 'Being withdrawn', value: money(balance.held), note: 'Waiting for approval', icon: 'payout', to: '/app/withdraw' },
    { label: 'Collected', value: money(totals.collected), note: `${totals.paid_count} paid, fees ${money(totals.fees)}`, icon: 'collect', to: '/app/payments' },
    { label: 'Waiting for payment', value: String(totals.open_count), note: 'Open payment requests', icon: 'link', to: '/app/payments' },
  ];
  const steps = [
    { done: verified, to: '/app/verification', label: profile.kind === 'INDIVIDUAL' ? 'Verify your identity (KYC)' : 'Verify your organisation (KYB)' },
    { done: totals.paid_count > 0, to: '/app/payments', label: 'Receive your first test payment' },
    { done: Boolean(accounts.data?.items.some((a) => a.status === 'VERIFIED')), to: '/app/withdraw', label: 'Add a verified payout account' },
    { done: totals.withdrawal_count > 0, to: '/app/withdraw', label: 'Withdraw money' },
  ];

  return (
    <>
      <PageTitle title="Overview">
        <Link className="action" to="/app/payments"><Ico name="link" />New payment link</Link>
      </PageTitle>
      {!verified && (
        <div className={`banner ${profile.status.toLowerCase()}`}>
          <Ico name="shield" />
          <div>
            <b>{STATE_TEXT[profile.status].title}</b>
            <span>{STATE_TEXT[profile.status].text} {profile.review_note}</span>
          </div>
          {['NOT_SUBMITTED', 'REJECTED'].includes(profile.status) && <Link className="action" to="/app/verification">Start</Link>}
        </div>
      )}
      <ul className="tiles">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link className="tile" to={t.to}>
              <span className="tile-icon"><Ico name={t.icon} /></span>
              <span className="tile-label">{t.label}</span>
              <span className="tile-value">{t.value}</span>
              <small>{t.note}</small>
            </Link>
          </li>
        ))}
      </ul>
      <div className="columns">
        <section className="panel">
          <div className="panel-head"><h2>Latest payments</h2><Link to="/app/payments">See all</Link></div>
          <Table head={['Date', 'For', 'Amount', 'Status']} empty="No payments yet.">
            {(payments.data?.items ?? []).slice(0, 6).map((p) => (
              <tr key={p.id}>
                <td>{dateTime(p.created_at)}</td><td className="clip">{p.description}</td>
                <td>{money(p.amount, p.currency)}</td><td><Status value={p.status} /></td>
              </tr>
            ))}
          </Table>
        </section>
        <section className="panel">
          <h2>Getting started</h2>
          <ul className="steps">
            {steps.map((s) => (
              <li key={s.label} className={s.done ? 'done' : ''}>
                <span className="mark">{s.done && <Ico name="check" />}</span>
                <Link to={s.to}>{s.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
