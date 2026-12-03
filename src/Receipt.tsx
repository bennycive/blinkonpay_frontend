// A receipt in a pop-up, over the page you are on.
import { useEffect, useRef } from 'react';
import { ReceiptSlip } from './receipt/Slip';
import type { SlipData } from './receipt/model';
import type { Receipt } from './api';

export function SlipDialog({ data, shareUrl, onClose }: { data: SlipData; shareUrl?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal(); }, []);
  return (
    // closing the check that opens over the receipt must not close the receipt too
    <dialog ref={dialog} className="receipt-dialog" onClose={(e) => { if (e.target === e.currentTarget) onClose(); }}
      aria-label={`Receipt ${data.receipt_no}`}>
      <ReceiptSlip data={data} shareUrl={shareUrl} onClose={() => dialog.current!.close()} />
    </dialog>
  );
}

/** The business's own copy, with the fee. */
export function ReceiptDialog({ receipt: r, holder, onClose }: { receipt: Receipt; holder: string; onClose: () => void }) {
  const collection = r.type === 'COLLECTION';
  return (
    <SlipDialog onClose={onClose} data={{
      receipt_no: r.receipt_no, type: r.type, amount: r.amount, currency: r.currency, at: r.at,
      merchant: r.display_name ?? holder, reference: r.reference, verify_url: r.verify_url, fee: r.fee,
      description: collection ? r.detail : null, payer_phone: collection ? r.party : null,
      destination: collection ? null : r.detail, account_holder: collection ? null : r.party,
    }} />
  );
}
