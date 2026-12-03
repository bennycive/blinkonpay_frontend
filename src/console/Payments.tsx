// Payment requests: from the account's own systems, or links made here without code.
import { useState, type FormEvent } from 'react';
import { api, type Payment } from '../api';
import { Copy, Loading, PageTitle, Problem, Status, Table, dateTime, money, useLoad, useWork } from '../ui';
import { usePay } from './App';

export function Payments() {
  const { root, tenant, reload, summary } = usePay();
  const cap = summary.limits?.max_payment ?? null;
  const list = useLoad(() => api<{ items: Payment[] }>(`${root}/payments`), [root], 5000);
  const [form, setForm] = useState({ amount: '', description: '', reference: '' });
  const [made, setMade] = useState<Payment>();
  const { busy, error, work } = useWork();
  const mayCreate = ['OWNER', 'ADMIN', 'BILLING', 'DEVELOPER'].includes(tenant.role);
  const mayCancel = ['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role);

  const create = (e: FormEvent) => {
    e.preventDefault();
    void work('create', async () => {
      setMade(await api<Payment>(`${root}/payments`, 'POST',
        { amount: form.amount, description: form.description.trim(), reference: form.reference.trim() || null }));
      setForm({ amount: '', description: '', reference: '' });
      await list.reload();
      await reload();
    });
  };

  return (
    <>
      <PageTitle title="Payments" />
      {mayCreate && (
        <section className="panel">
          <h2>New payment link</h2>
          <p className="empty">Send the link to the person who should pay. No code is needed.</p>
          <form className="plain inline" onSubmit={create}>
            <label>Amount (TZS)
              <input required type="number" min={100} max={cap ?? 100000000} step="0.01" value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              {cap !== null && <small>Developer account: from 100 to {cap.toLocaleString('en')}.</small>}
            </label>
            <label>What it is for
              <input required maxLength={140} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <label>Your reference (optional)
              <input maxLength={60} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
            </label>
            <button disabled={busy !== ''} aria-busy={busy === 'create'}>Create link</button>
          </form>
          <Problem message={error} />
          {made && (
            <div className="secret link-made" role="status">
              <p><b>Payment link for {money(made.amount, made.currency)}</b></p>
              <code>{made.checkout_url}</code>
              <div className="row">
                <Copy text={made.checkout_url} label="Copy link" />
                <a className="action compact" href={made.checkout_url} target="_blank" rel="noreferrer">Open as payer</a>
              </div>
            </div>
          )}
        </section>
      )}
      <section className="panel">
        <h2>All payments</h2>
        {!list.data ? <Loading error={list.error} /> : (
          <Table head={['Date', 'For', 'Reference', 'Amount', 'Fee', 'Status', 'Receipt', '']} empty="No payments yet.">
            {list.data.items.map((p) => (
              <tr key={p.id}>
                <td>{dateTime(p.created_at)}</td><td className="clip">{p.description}</td><td>{p.reference ?? '—'}</td>
                <td>{money(p.amount, p.currency)}</td><td>{p.status === 'SUCCEEDED' ? money(p.fee, p.currency) : '—'}</td>
                <td><Status value={p.status} /></td><td>{p.receipt_no ?? '—'}</td>
                <td className="end">
                  {p.status === 'PENDING' && (
                    <div className="row tight">
                      <Copy text={p.checkout_url} label="Copy link" />
                      {mayCancel && <button type="button" className="link danger" disabled={busy !== ''}
                        onClick={() => void work(p.id, async () => { await api(`${root}/payments/${p.id}/cancel`, 'POST', {}); await list.reload(); })}>
                        Cancel</button>}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}
