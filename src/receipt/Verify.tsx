// Anyone can check a receipt, by scanning its QR code or uploading the file. On the website
// this happens in a pop-up; a scanned QR code opens the page.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ico, Lockup } from '../Ico';
import { publicCall, type VerifyAnswer } from '../api';
import { dateTime, money } from '../ui';
import { readReceiptCode } from './reader';

type Outcome = VerifyAnswer | { valid: false; why: string };
const NOT_GENUINE = 'This code does not match our records. The receipt is not genuine, or it was altered.';

/** The check itself. `link` is a receipt's checking address, to check at once. */
function VerifyPanel({ link: given }: { link?: URLSearchParams }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Outcome>();
  const [fileName, setFileName] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  async function check(r: string, s: string) {
    setBusy(true);
    setOut(undefined);
    try {
      setOut(await publicCall<VerifyAnswer>(`/receipt-verify?${new URLSearchParams({ r, s })}`));
    } catch (e) {
      setOut({ valid: false, why: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  // opened from a receipt's QR code or its Verify button: check it at once
  const number = given?.get('r');
  const sign = given?.get('s');
  useEffect(() => { if (number && sign) void check(number, sign); }, [number, sign]);

  async function fromFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setOut(undefined);
    const read = await readReceiptCode(file);
    let link: URL | undefined;
    if ('code' in read) {
      try { link = new URL(read.code); } catch { /* not a link */ }
    }
    const r = link?.searchParams.get('r');
    const s = link?.searchParams.get('s');
    // only the two parts of the code go to the server, never the file
    if (r && s) return check(r, s);
    setBusy(false);
    setOut({ valid: false, why: 'error' in read ? read.error : 'The code in this file is not a BlinqOn Pay receipt code.' });
  }

  const receipt = out?.valid ? out.receipt : undefined;
  const rows: [string, string | null | undefined][] = receipt ? [
    ['Receipt number', receipt.receipt_no],
    ['Type', receipt.type === 'COLLECTION' ? 'Payment received' : 'Withdrawal sent'],
    [receipt.type === 'COLLECTION' ? 'Paid to' : 'Account', receipt.merchant],
    ['Amount', money(receipt.amount, receipt.currency)],
    ['Date', dateTime(receipt.at)],
    ['For', receipt.description],
    ['Order reference', receipt.reference],
    ['Paid from', receipt.payer_phone],
    ['Sent to', receipt.destination],
  ] : [];

  return (
    <>
      <p className="muted">Upload a BlinqOn Pay receipt (a picture of it, or the PDF), or scan its QR code with your phone.</p>
      <div className="upload">
        <button type="button" disabled={busy} aria-busy={busy} onClick={() => picker.current!.click()}>
          <Ico name="payout" />{busy ? 'Checking…' : 'Upload file'}
        </button>
        {/* the browser's own file field is never shown: the button above opens it */}
        <input ref={picker} type="file" hidden accept="image/*,application/pdf,.pdf"
          onChange={(e) => { setFileName(e.target.files?.[0]?.name ?? ''); void fromFile(e.target.files?.[0]); e.target.value = ''; }} />
        <p>{fileName || 'PNG, JPG, WEBP or a BlinqOn Pay PDF, up to 15 MB'}</p>
      </div>

      {receipt && (
        <div className="verdict good" role="status">
          <b>✓ This receipt number is genuine</b>
          <p>These are the details in our records. Compare them with the receipt you were given: if anything differs, the receipt was altered.</p>
          <dl className="facts">
            {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <p className="sandbox-note">Sandbox receipt. No real money moved.</p>
        </div>
      )}
      {out && !out.valid && (
        <div className="verdict bad" role="alert"><b>✕ Not a valid receipt</b><p>{'why' in out ? out.why : NOT_GENUINE}</p></div>
      )}
    </>
  );
}

/** The check in a pop-up, over the page you are on. */
export function VerifyModal({ link, onClose }: { link?: URLSearchParams; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal(); }, []);
  return (
    <dialog ref={dialog} className="verify-dialog" aria-labelledby="verify-title" onClose={onClose}
      // a press on the dimmed page around the box closes it
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="verify-box">
        <header>
          <h2 id="verify-title">Verify a receipt</h2>
          <button type="button" className="verify-close" aria-label="Close" onClick={() => dialog.current!.close()}>×</button>
        </header>
        <VerifyPanel link={link} />
      </div>
    </dialog>
  );
}

export function VerifyReceipt() {
  const [params] = useSearchParams();
  useEffect(() => { document.title = 'Verify a receipt | BlinqOn Pay'; }, []);
  return (
    <main className="pay-page">
      <div className="pay-column wide">
        <header className="pay-brand"><Link to="/" aria-label="BlinqOn Pay home"><Lockup size={26} /></Link><span className="sandbox-chip">Sandbox</span></header>
        <div className="pay-card pad">
          <h1>Verify a receipt</h1>
          <VerifyPanel link={params} />
        </div>
      </div>
    </main>
  );
}
