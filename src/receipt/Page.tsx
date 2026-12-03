// The payer's receipt at its own address, which can be shared.
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicCall, type CheckoutInfo } from '../api';
import { Loading, useLoad } from '../ui';
import { ReceiptSlip } from './Slip';
import { payerReceipt } from './payer';

export function ReceiptPage() {
  const { token } = useParams();
  const path = `/checkout/${encodeURIComponent(token!)}`;
  const info = useLoad(() => publicCall<CheckoutInfo>(path), [path]);
  const data = info.data && payerReceipt(info.data);

  useEffect(() => { document.title = data ? `Receipt ${data.receipt_no} | BlinqOn Pay` : 'Receipt | BlinqOn Pay'; }, [data]);

  return (
    <main className="pay-page">
      <div className="pay-column">
        <header className="pay-brand"><Link to={`/checkout/${token}`}>← Back to payment</Link><span className="sandbox-chip">Sandbox</span></header>
        {!info.data ? <div className="pay-card pad"><Loading error={info.error && 'This receipt link is not valid.'} /></div>
          : data ? <ReceiptSlip data={data} shareUrl={window.location.href} />
            : <div className="pay-card pad centre"><h1>No receipt yet</h1><p className="muted">A receipt is issued when the payment succeeds.</p></div>}
      </div>
    </main>
  );
}
