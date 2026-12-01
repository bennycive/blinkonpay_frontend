// What the payer sees. No account is needed. The sandbox asks only for a phone number:
// never for a card number or a PIN.
import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Lockup } from './Ico';
import { publicCall, type CheckoutInfo } from './api';
import { Loading, Problem, dateTime, money, useLoad, useWork } from './ui';

const METHODS = [['MOBILE_MONEY', 'Mobile money'], ['CARD', 'Card'], ['BANK', 'Bank']];

export function Checkout() {
  const { token } = useParams();
  const path = `/checkout/${encodeURIComponent(token!)}`;
  const info = useLoad(() => publicCall<CheckoutInfo>(path), [path]);
  const [method, setMethod] = useState('MOBILE_MONEY');
  const [phone, setPhone] = useState('+255712345600');
  const { busy, error, work } = useWork();
  const p = info.data;
  const { reload } = info;

  useEffect(() => { document.title = p ? `Pay ${p.merchant} | BlinqOn Pay` : 'Checkout | BlinqOn Pay'; }, [p]);
  // ask again until the payment has an answer
  useEffect(() => {
    if (p?.status !== 'PROCESSING') return;
    const timer = setInterval(() => void reload(), 1500);
    return () => clearInterval(timer);
  }, [p?.status, reload]);

  const pay = (e: FormEvent) => {
    e.preventDefault();
    void work('pay', async () => {
      await publicCall(`${path}/pay`, { method, phone: phone.replace(/\s/g, '') });
      await reload();
    });
  };

  return (
    <main className="checkout">
      <div className="checkout-card">
        <header><Lockup size={24} /><span className="sandbox-chip">Sandbox</span></header>
        {!p ? <Loading error={info.error && 'This payment link is not valid.'} /> : (
          <>
            <p className="checkout-to">Pay <b>{p.merchant}</b>
              <span className={p.merchant_verified ? 'verified-tag' : 'unverified-tag'}>
                {p.merchant_verified ? 'Verified' : 'Not yet verified'}</span></p>
            <p className="checkout-amount">{money(p.amount, p.currency)}</p>
            <p className="checkout-for">{p.description}{p.reference ? ` (${p.reference})` : ''}</p>

            {p.status === 'PENDING' && (
              <form className="plain" onSubmit={pay}>
                <fieldset className="methods"><legend>How do you want to pay?</legend>
                  {METHODS.map(([value, label]) => (
                    <label key={value}><input type="radio" name="method" checked={method === value} onChange={() => setMethod(value)} /><span>{label}</span></label>
                  ))}
                </fieldset>
                <label>Phone number
                  <input required type="tel" inputMode="tel" pattern="\+255[67][0-9 ]{8,11}" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </label>
                <Problem message={error} />
                <button className="wide-button" disabled={busy !== ''} aria-busy={busy !== ''}>Pay {money(p.amount, p.currency)}</button>
                <p className="notice-sandbox">This is a test. No money moves, and you are never asked for a PIN or card number.
                  A number ending 01 is declined; 02 has not enough money; any other number succeeds.</p>
              </form>
            )}
            {p.status === 'PROCESSING' && <div className="result" role="status"><span className="spinner big" aria-hidden="true" /><b>Waiting for the payment…</b></div>}
            {p.status === 'SUCCEEDED' && (
              <div className="result good" role="status">
                <span className="result-mark" aria-hidden="true">✓</span><b>Payment successful</b>
                <dl className="facts">
                  <div><dt>Receipt number</dt><dd>{p.receipt_no}</dd></div>
                  <div><dt>Date</dt><dd>{dateTime(p.paid_at!)}</dd></div>
                  <div><dt>Paid from</dt><dd>{p.payer_phone}</dd></div>
                </dl>
                <button type="button" className="secondary no-print" onClick={() => window.print()}>Print receipt</button>
              </div>
            )}
            {['FAILED', 'EXPIRED', 'CANCELLED'].includes(p.status) && (
              <div className="result bad" role="status">
                <span className="result-mark" aria-hidden="true">✕</span>
                <b>{p.status === 'FAILED' ? 'Payment failed' : p.status === 'EXPIRED' ? 'This payment link has expired' : 'This payment was cancelled'}</b>
                <p>{p.failure_reason ?? 'Ask the seller for a new payment link.'}</p>
              </div>
            )}
            {p.return_url && <a className="action wide-button no-print" href={p.return_url} rel="noreferrer">Return to {p.merchant}</a>}
          </>
        )}
      </div>
    </main>
  );
}
