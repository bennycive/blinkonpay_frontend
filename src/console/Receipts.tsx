import { useState } from 'react';
import { ReceiptDialog } from '../Receipt';
import { api, type Receipt } from '../api';
import { Loading, PageTitle, Table, dateTime, money, useLoad } from '../ui';
import { usePay } from './App';

export function Receipts() {
  const { root, tenant, summary } = usePay();
  const allowed = ['OWNER', 'ADMIN', 'BILLING'].includes(tenant.role);
  const list = useLoad(async () => (allowed ? api<{ items: Receipt[] }>(`${root}/receipts`) : { items: [] }), [root, allowed]);
  const [shown, setShown] = useState<Receipt>();
  return (
    <>
      <PageTitle title="Receipts" />
      <section className="panel">
        {!allowed ? <p className="empty">Your role does not allow this page.</p>
          : !list.data ? <Loading error={list.error} /> : (
            <Table head={['Receipt', 'Date', 'Type', 'Details', 'Amount', '']} empty="A receipt appears for each successful payment and each paid withdrawal.">
              {list.data.items.map((r) => (
                <tr key={r.receipt_no}>
                  <td><b>{r.receipt_no}</b></td><td>{dateTime(r.at)}</td><td>{r.type === 'COLLECTION' ? 'Money in' : 'Money out'}</td>
                  <td className="clip">{r.detail}</td><td>{money(r.amount, r.currency)}</td>
                  <td className="end"><button type="button" className="secondary compact" onClick={() => setShown(r)}>View</button></td>
                </tr>
              ))}
            </Table>
          )}
      </section>
      {shown && <ReceiptDialog receipt={shown} holder={summary.profile.verified_name ?? summary.profile.display_name} onClose={() => setShown(undefined)} />}
    </>
  );
}
