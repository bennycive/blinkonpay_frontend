// The shop-till style receipt, with its actions.
import { useState } from 'react';
import { Lockup } from '../Ico';
import { Copy, Problem, useWork } from '../ui';
import { Qr } from './Qr';
import { VerifyDialog } from './VerifyDialog';
import { downloadReceiptPdf } from './pdf';
import { slipOf, type Pair, type SlipData } from './model';

const Lines = ({ rows }: { rows: Pair[] }) => (
  <dl className="slip-lines">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);

export function ReceiptSlip({ data, shareUrl, onClose }: { data: SlipData; shareUrl?: string; onClose?: () => void }) {
  const slip = slipOf(data);
  const { busy, error, work } = useWork();
  const [verifying, setVerifying] = useState(false);
  return (
    <div className="slip-wrap">
      <article className="slip" aria-label={`${slip.title} ${data.receipt_no}`}>
        <div className="slip-logo"><Lockup size={22} /></div>
        <p className="slip-title">{slip.title}</p>
        <p className="slip-small">{slip.subtitle}</p>
        <hr />
        <Lines rows={slip.head} />
        <hr />
        <div className="slip-row strong"><span>ITEM</span><span>AMOUNT</span></div>
        <div className="slip-row"><span>{slip.item[0]}</span><span>{slip.item[1]}</span></div>
        <hr />
        <div className="slip-row total"><span>{slip.total[0]}</span><span>{slip.total[1]}</span></div>
        <Lines rows={slip.details} />
        <hr />
        <Qr value={data.verify_url} label={slip.scan} />
        <p className="slip-small">{slip.scan}</p>
        <hr />
        <p className="slip-title">{slip.thanks}</p>
        <p className="slip-small">{slip.end}</p>
      </article>
      <div className="slip-actions no-print">
        <button type="button" disabled={busy !== ''} aria-busy={busy !== ''}
          onClick={() => void work('pdf', () => downloadReceiptPdf(slip, data.verify_url))}>Download PDF</button>
        {shareUrl && <Copy text={shareUrl} label="Copy link" />}
        <button type="button" className="secondary" aria-haspopup="dialog" onClick={() => setVerifying(true)}>Verify</button>
        {onClose && <button type="button" className="secondary" onClick={onClose}>Close</button>}
      </div>
      <Problem message={error} />
      {verifying && <VerifyDialog link={new URL(data.verify_url).searchParams} onClose={() => setVerifying(false)} />}
    </div>
  );
}
