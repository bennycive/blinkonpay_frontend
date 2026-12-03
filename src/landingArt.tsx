// Pictures for the public page, drawn in code. All names and figures are examples.
import type { ReactNode } from 'react';
import { Ico, Lockup, type IconName } from './Ico';

export const Phone = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`art-phone ${className}`}>
    <div className="art-status"><span>9:41</span><i /><span>●●●</span></div>
    {children}
  </div>
);

const Row = ({ icon, title, when, amount }: { icon: IconName; title: string; when: string; amount: string }) => (
  <li><span className="art-icon"><Ico name={icon} /></span><span><b>{title}</b><small>{when}</small></span><em>{amount}</em></li>
);

const ROWS = (
  <ul className="art-rows">
    <Row icon="collect" title="School fees" when="Payment received" amount="+150,000" />
    <Row icon="collect" title="Order 1001" when="Payment received" amount="+35,000" />
    <Row icon="payout" title="Bank …4821" when="Withdrawal sent" amount="−200,000" />
    <Row icon="collect" title="Event ticket" when="Payment received" amount="+20,000" />
    <Row icon="collect" title="Order 1000" when="Payment received" amount="+12,500" />
  </ul>
);

export const Balance = ({ greeting }: { greeting?: boolean }) => (
  <div className="art-body">
    {greeting && <p className="art-hello">Habari, Asha<small>Welcome back</small></p>}
    <div className="art-balance">
      <small>Available balance (example)</small>
      <b>TZS 485,000</b>
      <div><span className="solid">Withdraw</span><span>Payment link</span></div>
    </div>
    <p className="art-label">Transactions</p>
    {ROWS}
  </div>
);

export const Checkout = () => (
  <div className="art-panel">
    <p className="art-label">Duka la Mfano · Order 1001</p>
    <b className="art-figure">TZS 35,000</b>
    <div className="art-methods"><span className="on">Mobile money</span><span>Card</span><span>Bank</span></div>
    <div className="art-input">+255 7•• ••• •00</div>
    <div className="art-button">Pay TZS 35,000</div>
  </div>
);

export const ReceiptCardArt = () => (
  <div className="art-receipt">
    <Lockup size={20} />
    <b>PAYMENT RECEIPT</b>
    <small>EXAMPLE</small>
    <hr />
    <p><span>RECEIPT NO</span><span>BQP-0000</span></p>
    <p><span>ITEM</span><span>Order 1001</span></p>
    <p className="total"><span>TOTAL PAID</span><span>TZS 35,000</span></p>
    <hr />
    {/* a pattern that only looks like a code, so nobody can scan it */}
    <i className="art-code" />
    <small>Scan to verify</small>
  </div>
);

export const WithdrawArt = () => (
  <div className="art-panel">
    <p className="art-label">Withdrawal (example)</p>
    <b className="art-figure">TZS 200,000</b>
    <ol className="art-steps">
      <li><Ico name="check" />Requested<small>Money set aside</small></li>
      <li><Ico name="check" />Approved<small>Checked by staff</small></li>
      <li><Ico name="check" />Paid<small>Bank account …4821</small></li>
    </ol>
  </div>
);

export const IpnFeed = () => (
  <div className="art-body">
    <p className="art-hello">Notifications<small>Sent to your system</small></p>
    {[['payment.succeeded', 'Order 1001 · TZS 35,000'], ['payment.succeeded', 'School fees · TZS 150,000'], ['payment.failed', 'Order 1002 · Payer declined'], ['payment.succeeded', 'Event ticket · TZS 20,000']].map(([event, text]) => (
      <div className={event.endsWith('failed') ? 'art-note bad' : 'art-note'} key={text}><b>{event}</b><small>{text}</small></div>
    ))}
    <div className="art-note mine">200 OK · received</div>
  </div>
);

export const Dashboard = () => (
  <div className="art-dash">
    <aside>
      <Lockup size={18} />
      {([['overview', 'Overview'], ['collect', 'Payments'], ['payout', 'Withdraw'], ['list', 'Transactions'], ['receipt', 'Receipts']] as [IconName, string][]).map(([icon, label], i) => (
        <span className={i === 0 ? 'on' : ''} key={label}><Ico name={icon} />{label}</span>
      ))}
    </aside>
    <div className="art-main">
      <div className="art-balance">
        <small>Available balance (example)</small><b>TZS 485,000</b>
        <div><span className="solid">Withdraw</span><span>Payment link</span></div>
      </div>
      <p className="art-label">Recent transactions</p>
      {ROWS}
    </div>
    <div className="art-side">
      <small>Collected (example)</small><b>TZS 1,240,000</b>
      <svg viewBox="0 0 200 90" preserveAspectRatio="none">
        <path className="fill" d="M0 80 25 70 50 74 75 52 100 58 125 36 150 42 175 20 200 12V90H0Z" />
        <path className="line" d="M0 80 25 70 50 74 75 52 100 58 125 36 150 42 175 20 200 12" />
      </svg>
    </div>
  </div>
);
