// One receipt, in a pop-up that can be printed or saved as PDF.
import { useEffect, useRef } from 'react';
import { Lockup } from './Ico';
import type { Receipt } from './api';
import { dateTime, money } from './ui';

export function ReceiptDialog({ receipt: r, holder, onClose }: { receipt: Receipt; holder: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal(); }, []);
  const collection = r.type === 'COLLECTION';
  const rows: [string, string | null][] = [
    ['Receipt number', r.receipt_no],
    ['Date', dateTime(r.at)],
    [collection ? 'Paid to' : 'Withdrawn by', r.display_name ?? holder],
    [collection ? 'Payer' : 'Sent to', collection ? r.party : `${r.detail} (${r.party})`],
    ['For', collection ? r.detail : 'Withdrawal'],
    ['Order reference', r.reference],
    ['Fee', collection ? money(r.fee, r.currency) : null],
    ['Received by account', collection ? money(Number(r.amount) - Number(r.fee), r.currency) : null],
  ];
  return (
    <dialog ref={dialog} className="receipt-dialog" onClose={onClose} aria-label={`Receipt ${r.receipt_no}`}>
      <div className="receipt">
        <Lockup size={26} />
        <p className="receipt-kind">{collection ? 'Payment receipt' : 'Withdrawal receipt'}</p>
        <p className="receipt-amount">{money(r.amount, r.currency)}</p>
        <dl className="facts">
          {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p className="sandbox-note">Sandbox receipt. No real money moved.</p>
      </div>
      <div className="row no-print">
        <button type="button" onClick={() => window.print()}>Print or save as PDF</button>
        <button type="button" className="secondary" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}
