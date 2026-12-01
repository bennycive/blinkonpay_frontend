// Add a payout account, have it verified, then withdraw to it.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Ico } from '../Ico';
import { api, type PayoutAccount, type Withdrawal } from '../api';
import { Loading, PageTitle, Problem, Status, Table, dateTime, money, useLoad, useWork, words } from '../ui';
import { usePay } from './App';

const ACCOUNT_LABELS: Record<string, string> = {
  NEEDS_CODE: 'Enter the code', PENDING: 'Waiting for review', VERIFIED: 'Verified', REJECTED: 'Rejected',
};
const EMPTY = { kind: 'MOBILE_MONEY', provider_name: '', account_number: '', holder_name: '' };

export function Withdraw() {
  const { root, tenant, summary, reload } = usePay();
  if (!['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role)) {
    return <><PageTitle title="Withdraw" /><p className="empty">Your role does not allow this page.</p></>;
  }
  return <WithdrawPage root={root} owner={['OWNER', 'ADMIN'].includes(tenant.role)} summary={summary} reload={reload} />;
}

function WithdrawPage({ root, owner, summary, reload }: {
  root: string; owner: boolean; summary: ReturnType<typeof usePay>['summary']; reload: () => Promise<void>;
}) {
  const accounts = useLoad(() => api<{ items: PayoutAccount[] }>(`${root}/payout-accounts`), [root], 8000);
  const withdrawals = useLoad(() => api<{ items: Withdrawal[] }>(`${root}/withdrawals`), [root], 8000);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [sandbox, setSandbox] = useState<{ id: string; code: string }>();
  const [chosen, setChosen] = useState('');
  const [amount, setAmount] = useState('');
  const [sent, setSent] = useState(false);
  const add = useWork();
  const withdraw = useWork();
  const verified = summary.profile.status === 'VERIFIED';
  const usable = accounts.data?.items.filter((a) => a.status === 'VERIFIED') ?? [];
  const mobile = form.kind === 'MOBILE_MONEY';

  const submitAccount = (e: FormEvent) => {
    e.preventDefault();
    void add.work('add', async () => {
      const made = await api<PayoutAccount>(`${root}/payout-accounts`, 'POST',
        { ...form, account_number: form.account_number.replace(/\s/g, '') });
      if (made.sandbox_code) setSandbox({ id: made.id, code: made.sandbox_code });
      setForm(EMPTY);
      setAdding(false);
      await accounts.reload();
    });
  };
  const submitWithdrawal = (e: FormEvent) => {
    e.preventDefault();
    setSent(false);
    void withdraw.work('withdraw', async () => {
      await api(`${root}/withdrawals`, 'POST', { account_id: chosen || usable[0].id, amount });
      setAmount('');
      setSent(true);
      await Promise.all([withdrawals.reload(), reload()]);
    });
  };

  return (
    <>
      <PageTitle title="Withdraw" />
      <dl className="figures">
        <div><dt>Available balance</dt><dd>{money(summary.balance.available)}</dd></div>
        <div><dt>Being withdrawn</dt><dd>{money(summary.balance.held)}</dd></div>
      </dl>
      {!verified && (
        <div className="banner pending"><Ico name="shield" /><div><b>Verification comes first</b>
          <span>You can add a payout account and withdraw once your account is verified.</span></div>
          <Link className="action" to="/app/verification">Verification</Link></div>
      )}

      <div className="two">
        <section className="panel">
          <div className="panel-head">
            <h2>1. Payout accounts</h2>
            {owner && verified && !adding && <button type="button" className="secondary compact" onClick={() => setAdding(true)}>Add account</button>}
          </div>
          {adding && (
            <form className="plain boxed" onSubmit={submitAccount}>
              <label>Type
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  <option value="MOBILE_MONEY">Mobile money</option>
                  <option value="BANK">Bank account</option>
                </select>
              </label>
              <label>{mobile ? 'Mobile money company' : 'Bank name'}
                <input required minLength={2} maxLength={60} value={form.provider_name} onChange={(e) => setForm({ ...form, provider_name: e.target.value })} />
              </label>
              <label>{mobile ? 'Phone number' : 'Account number'}
                <input required inputMode="numeric" maxLength={34} placeholder={mobile ? '+2557…' : ''}
                  value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />
              </label>
              <label>Name on the account
                <input required minLength={3} maxLength={160} value={form.holder_name} onChange={(e) => setForm({ ...form, holder_name: e.target.value })} />
                <small>It should match your verified name: {summary.profile.verified_name}</small>
              </label>
              <div className="row">
                <button disabled={add.busy !== ''} aria-busy={add.busy === 'add'}>Add account</button>
                <button type="button" className="secondary" onClick={() => setAdding(false)}>Cancel</button>
              </div>
            </form>
          )}
          <Problem message={add.error} />
          {!accounts.data ? <Loading error={accounts.error} />
            : accounts.data.items.length === 0 ? <p className="empty">No payout account yet.</p> : (
              <ul className="accounts">
                {accounts.data.items.map((a) => (
                  <li key={a.id}>
                    <span className="tile-icon"><Ico name={a.kind === 'BANK' ? 'bank' : 'wallet'} /></span>
                    <div>
                      <b>{a.provider_name} …{a.number_last4}</b>
                      <small>{a.holder_name}{a.review_note ? `. ${a.review_note}` : ''}</small>
                      {a.status === 'NEEDS_CODE' && owner && (
                        <Code root={root} id={a.id} sandbox={sandbox?.id === a.id ? sandbox.code : undefined} onDone={accounts.reload} />
                      )}
                    </div>
                    <Status value={a.status} label={ACCOUNT_LABELS[a.status]} />
                    {owner && <button type="button" className="link danger" disabled={add.busy !== ''}
                      onClick={() => { if (window.confirm(`Remove ${a.provider_name} …${a.number_last4}?`)) void add.work(a.id, async () => { await api(`${root}/payout-accounts/${a.id}`, 'DELETE'); await accounts.reload(); }); }}>
                      Remove</button>}
                  </li>
                ))}
              </ul>
            )}
        </section>

        <section className="panel">
          <h2>2. Withdraw money</h2>
          {!owner ? <p className="empty">Only an owner or administrator can withdraw.</p>
            : usable.length === 0 ? <p className="empty">A verified payout account is needed first.</p> : (
              <form className="plain" onSubmit={submitWithdrawal}>
                <label>To
                  <select value={chosen || usable[0].id} onChange={(e) => setChosen(e.target.value)}>
                    {usable.map((a) => <option key={a.id} value={a.id}>{a.provider_name} …{a.number_last4} ({a.holder_name})</option>)}
                  </select>
                </label>
                <label>Amount (TZS)
                  <input required type="number" min={100} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <button type="button" className="link" onClick={() => setAmount(summary.balance.available)}>Use the whole balance</button>
                </label>
                <Problem message={withdraw.error} />
                {sent && <p className="ok" role="status">Request sent. Staff will check it, and you will get a notification.</p>}
                <button disabled={withdraw.busy !== ''} aria-busy={withdraw.busy !== ''}>Request withdrawal</button>
              </form>
            )}
        </section>
      </div>

      <section className="panel">
        <h2>Withdrawals</h2>
        {!withdrawals.data ? <Loading error={withdrawals.error} /> : (
          <Table head={['Date', 'To', 'Amount', 'Status', 'Receipt', 'Note']} empty="No withdrawals yet.">
            {withdrawals.data.items.map((w) => (
              <tr key={w.id}>
                <td>{dateTime(w.created_at)}</td><td>{w.provider_name} …{w.number_last4}</td><td>{money(w.amount, w.currency)}</td>
                <td><Status value={w.status} label={w.status === 'REQUESTED' ? 'Waiting for approval' : words(w.status)} /></td>
                <td>{w.receipt_no ?? '—'}</td><td className="wrap-cell">{w.note ?? ''}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}

/** A mobile money number proves itself with a code. */
function Code({ root, id, sandbox, onDone }: { root: string; id: string; sandbox?: string; onDone: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const { busy, error, work } = useWork();
  return (
    <form className="plain code-form" onSubmit={(e) => {
      e.preventDefault();
      void work('code', async () => { await api(`${root}/payout-accounts/${id}/confirm`, 'POST', { code }); await onDone(); });
    }}>
      <small>Sandbox: no SMS is sent. The code is {sandbox ?? '123456'}.</small>
      <div className="row tight">
        <input aria-label="6-digit code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="compact" disabled={busy !== ''}>Confirm</button>
      </div>
      <Problem message={error} />
    </form>
  );
}
