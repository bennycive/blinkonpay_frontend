// The payment link, as the payer sees it. No account is needed. The sandbox asks only for
// a phone number: never for a card number or a PIN.
import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Ico, Lockup } from './Ico';
import { SlipDialog } from './Receipt';
import { publicCall, type CheckoutInfo, type PaymentStep } from './api';
import { Qr } from './receipt/Qr';
import { payerReceipt } from './receipt/payer';
import { Copy, Loading, Problem, dateTime, money, useLoad, useWork, words } from './ui';

const METHODS = [['MOBILE_MONEY', 'Mobile money'], ['CARD', 'Card'], ['BANK', 'Bank']];
const STEPS = ['Enter details', 'Processing', 'Paid'];
const TESTS = [['+255712345600', 'Pay successfully'], ['+255712345601', 'Payer declines'], ['+255712345602', 'Not enough money']];
const STEP_NAMES: Record<string, string> = {
  PENDING: 'Payment link created', PROCESSING: 'Payment started', SUCCEEDED: 'Payment received',
  FAILED: 'Payment failed', EXPIRED: 'Link expired', CANCELLED: 'Cancelled by the seller',
};
const ENDED: Record<string, string> = {
  FAILED: 'Payment failed', EXPIRED: 'This payment link has expired', CANCELLED: 'This payment was cancelled',
};

/** Seconds left, counted by the server's clock rather than the payer's. */
function useCountdown(until?: string, serverTime?: string) {
  const [left, setLeft] = useState<number>();
  useEffect(() => {
    if (!until || !serverTime) return;
    const offset = Date.parse(serverTime) - Date.now();
    const tick = () => setLeft(Math.max(0, Math.floor((Date.parse(until) - Date.now() - offset) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until, serverTime]);
  return left;
}

const clock = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  .map((n) => String(n).padStart(2, '0')).join(':');

function Steps({ at, stopped }: { at: number; stopped: boolean }) {
  return (
    <ol className="pay-steps" aria-label="Payment progress">
      {STEPS.map((label, i) => {
        const done = i < at || at === 2;
        const current = !done && i === at && !stopped;
        return (
          <li key={label} className={done ? 'done' : current ? 'current' : ''} aria-current={current ? 'step' : undefined}>
            <span className="dot">{done ? <Ico name="check" /> : i + 1}</span><span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

const History = ({ items }: { items: PaymentStep[] }) => (
  <section className="pay-history">
    <h2>Transaction record</h2>
    <ul>
      {items.map((h) => (
        <li key={h.id} className={h.status.toLowerCase()}>
          <span><b>{STEP_NAMES[h.status] ?? words(h.status)}</b>
            <small>{[h.method && h.status === 'PROCESSING' ? words(h.method) : null, h.note].filter(Boolean).join(' · ')}</small></span>
          <time>{h.at ? dateTime(h.at) : 'Time not recorded'}</time>
        </li>
      ))}
    </ul>
  </section>
);

export function Checkout() {
  const { token } = useParams();
  const path = `/checkout/${encodeURIComponent(token!)}`;
  const info = useLoad(() => publicCall<CheckoutInfo>(path), [path]);
  const [method, setMethod] = useState('MOBILE_MONEY');
  const [phone, setPhone] = useState('+255712345600');
  const [receiptOpen, setReceiptOpen] = useState(false);
  const { busy, error, work } = useWork();
  const p = info.data;
  const { reload } = info;
  const left = useCountdown(p?.expires_at, p?.server_time);
  const status = p?.status;

  useEffect(() => { document.title = p ? `Pay ${p.merchant} | BlinqOn Pay` : 'Checkout | BlinqOn Pay'; }, [p]);
  // keep asking while the answer can still change, for example when paid on another device
  useEffect(() => {
    if (status !== 'PENDING' && status !== 'PROCESSING') return;
    const timer = setInterval(() => void reload(), status === 'PROCESSING' ? 1500 : 5000);
    return () => clearInterval(timer);
  }, [status, reload]);

  const pay = (number: string) => void work('pay', async () => {
    await publicCall(`${path}/pay`, { method, phone: number.replace(/\s/g, '') });
    await reload();
  });
  const submit = (e: FormEvent) => { e.preventDefault(); pay(phone); };

  const receipt = p && payerReceipt(p);
  const amount = p ? money(p.amount, p.currency) : '';
  const ended = !!p && p.status in ENDED;

  return (
    <main className="pay-page">
      <div className="pay-column">
        <header className="pay-brand"><Lockup size={26} /><span className="sandbox-chip">Sandbox</span></header>

        {!p ? <div className="pay-card pad"><Loading error={info.error && 'This payment link is not valid.'} /></div> : (
          <div className="pay-card">
            <div className="pay-head">
              <div>
                <p className="seller">{p.merchant}
                  <span className={p.merchant_verified ? 'verified-tag' : 'unverified-tag'}>
                    {p.merchant_verified ? 'Verified' : 'Not yet verified'}</span></p>
                <p className="muted">{p.description}{p.reference ? ` (${p.reference})` : ''}</p>
              </div>
              {p.status === 'PENDING' && left !== undefined && (
                <span className={left < 600 ? 'timer low' : 'timer'} title="Time left to pay">{clock(left)}</span>
              )}
            </div>
            <Steps at={p.status === 'SUCCEEDED' ? 2 : p.status === 'PROCESSING' ? 1 : 0} stopped={ended} />

            <div className="pad">
              {p.status === 'SUCCEEDED' && (
                <div className="pay-result good" role="status">
                  <span className="result-mark" aria-hidden="true">✓</span>
                  <h1>Payment complete</h1>
                  <p className="muted">{p.merchant} received {amount}.</p>
                  <button type="button" className="secondary wide-button" onClick={() => setReceiptOpen(true)}>View receipt</button>
                </div>
              )}

              {ended && (
                <div className="pay-result bad" role="status">
                  <span className="result-mark" aria-hidden="true">✕</span>
                  <h1>{ENDED[p.status]}</h1>
                  <p className="muted">{p.failure_reason ?? 'Ask the seller for a new payment link.'}</p>
                </div>
              )}

              {p.status === 'PROCESSING' && (
                <div className="pay-result" role="status">
                  <span className="spinner big" aria-hidden="true" />
                  <h1>Processing your payment</h1>
                  <p className="muted">Keep this page open. This takes a few seconds.</p>
                </div>
              )}

              {p.status === 'PENDING' && (
                <>
                  <div className="pay-amount">
                    <p className="muted">Amount to pay</p>
                    <p className="figure">{amount}</p>
                    <Copy text={String(Number(p.amount))} label="Copy amount" />
                  </div>
                  <form className="plain" onSubmit={submit}>
                    <fieldset className="methods"><legend>Pay with</legend>
                      {METHODS.map(([value, label]) => (
                        <label key={value}><input type="radio" name="method" checked={method === value} onChange={() => setMethod(value)} /><span>{label}</span></label>
                      ))}
                    </fieldset>
                    <label>Phone number
                      <input required type="tel" inputMode="tel" pattern="\+255[67][0-9 ]{8,11}" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </label>
                    <Problem message={error} />
                    <button className="wide-button" disabled={busy !== ''} aria-busy={busy !== ''}>Pay {amount}</button>
                  </form>

                  <div className="pay-scan">
                    <Qr value={window.location.href} label="QR code of this payment link" />
                    <p className="muted">Scan to open this payment on another device</p>
                  </div>
                  <div className="pay-address">
                    <p className="muted">Payment link</p>
                    <div><code>{window.location.href}</code><Copy text={window.location.href} /></div>
                  </div>
                  <p className="pay-warning">This is a test. No money moves, and you are never asked for a PIN or card number.</p>
                  <ol className="pay-how">
                    <li>Choose how to pay and enter your phone number.</li>
                    <li>Press Pay and keep this page open.</li>
                    <li>View and download your receipt.</li>
                  </ol>
                </>
              )}

              {p.return_url && <a className="action wide-button" href={p.return_url} rel="noreferrer">Return to {p.merchant}</a>}
              <History items={p.history} />
            </div>
          </div>
        )}

        {p?.status === 'PENDING' && (
          <div className="pay-sandbox">
            <b>Sandbox simulator</b>
            <p>Try each result without typing a number.</p>
            <div>
              {TESTS.map(([number, label]) => (
                <button key={number} type="button" className="secondary compact" disabled={busy !== ''} onClick={() => pay(number)}>{label}</button>
              ))}
            </div>
          </div>
        )}
        <p className="pay-secure"><Ico name="shield" />BlinqOn Pay sandbox checkout</p>
      </div>
      {receiptOpen && receipt && (
        <SlipDialog data={receipt} shareUrl={`${window.location.origin}/receipt/${token}`} onClose={() => setReceiptOpen(false)} />
      )}
    </main>
  );
}
