// The record of every step of every payment and withdrawal. It cannot be edited.
import { api, type Transaction } from '../api';
import { Loading, PageTitle, Status, Table, dateTime, money, useLoad, words } from '../ui';
import { usePay } from './App';

export function Transactions() {
  const { root, tenant } = usePay();
  const allowed = ['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role);
  const list = useLoad(async () => (allowed ? api<{ items: Transaction[] }>(`${root}/transactions`) : { items: [] }), [root, allowed], 5000);
  return (
    <>
      <PageTitle title="Transactions" />
      <section className="panel">
        {!allowed ? <p className="empty">Your role does not allow this page.</p>
          : !list.data ? <Loading error={list.error} /> : (
            <>
              <p className="empty">Every step of every payment and withdrawal is recorded here, newest first (the latest 300). Records cannot be edited or deleted.</p>
              <Table head={['Time', 'Type', 'For', 'Amount', 'Status', 'Method', 'Receipt', 'Note']} empty="No transactions yet.">
                {list.data.items.map((t) => (
                  <tr key={t.id}>
                    <td>{t.at ? dateTime(t.at) : 'Not recorded'}</td><td>{t.subject === 'PAYMENT' ? 'Money in' : 'Money out'}</td>
                    <td className="clip">{t.detail}{t.reference ? <small>{t.reference}</small> : null}</td>
                    <td>{money(t.amount, t.currency)}</td><td><Status value={t.status} /></td>
                    <td>{t.method ? words(t.method) : '—'}</td><td>{t.receipt_no ?? '—'}</td><td className="wrap-cell">{t.note ?? '—'}</td>
                  </tr>
                ))}
              </Table>
            </>
          )}
      </section>
    </>
  );
}
