// The public page. Sign-in and registration open as a pop-up here.
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Ico, Lockup, type IconName } from './Ico';
import { AuthModal, type AuthMode } from './auth';
import { GATE_URL } from './api';
import { useScrollEffects } from './motion';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: 'Verify your account', text: 'Individuals send their identity (KYC). Organisations send their registration papers (KYB). Our staff review them.' },
  { icon: 'collect', title: 'Collect payments', text: 'Connect your own system through the API, or send a payment link without writing code.' },
  { icon: 'bank', title: 'Add your payout account', text: 'Add a mobile money number or bank account. It is verified before you can use it.' },
  { icon: 'payout', title: 'Withdraw', text: 'Request a withdrawal. After approval the money goes to your account, with a receipt.' },
];

const SAFETY: [string, string][] = [
  ['Verified payout accounts', 'Money can only be sent to an account that was checked.'],
  ['Roles for staff', 'Each staff role may do only its own work, and staff cannot approve their own business.'],
  ['Protected data', 'ID numbers, documents and account numbers are stored encrypted.'],
  ['Complete records', 'Every movement of money is written to a ledger that cannot be edited, with receipts.'],
];

export function Landing() {
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  useScrollEffects();

  useEffect(() => { document.title = 'BlinqOn Pay: collect payments and withdraw them'; }, []);
  // the console sends a signed-out visitor here with ?auth=signin
  useEffect(() => {
    const asked = new URLSearchParams(search).get('auth');
    if (asked !== 'signin' && asked !== 'register') return;
    setAuth(asked);
    navigate(pathname, { replace: true });
  }, [search, pathname, navigate]);

  const enter = useCallback(() => {
    const asked = sessionStorage.getItem('pay-after-sign-in');
    sessionStorage.removeItem('pay-after-sign-in');
    window.location.assign(asked && /^\/(app|admin)(\/|$)/.test(asked) ? asked : '/app');
  }, []);

  const buttons = (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setAuth('register')}>Create account</button>
      <button type="button" className="secondary" aria-haspopup="dialog" onClick={() => setAuth('signin')}>Sign in</button>
    </>
  );

  return (
    <div className="landing">
      <header className="land-top">
        <div className="wrap">
          <a href="/" aria-label="BlinqOn Pay home"><Lockup /></a>
          <nav aria-label="Main">
            <a href="#how">How it works</a><a href="#accounts">Accounts</a><a href="#integrate">Integrate</a>
            <a href={GATE_URL}>BlinqOn Gate</a>
          </nav>
          <div className="row">{buttons}</div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <div>
              <p className="eyebrow">Part of the BlinqOn ecosystem</p>
              <h1>Collect payments. Withdraw to your own account.</h1>
              <p>For people and organisations. Take payments from your website, app or school system, or just send a link.</p>
              <div className="row">{buttons}</div>
              <p className="sandbox-chip">Early build: sandbox only. No real money moves.</p>
            </div>
            <div className="hero-card" aria-hidden="true">
              <small>Example</small>
              <div><span>Available balance</span><b>TZS 485,000</b></div>
              <ul>
                <li><Ico name="collect" /><span>School fees<small>Payment received</small></span><b>+ 150,000</b></li>
                <li><Ico name="collect" /><span>Order 1001<small>Payment received</small></span><b>+ 35,000</b></li>
                <li><Ico name="payout" /><span>Bank account …4821<small>Withdrawal sent</small></span><b>− 200,000</b></li>
              </ul>
            </div>
          </div>
        </section>

        <section id="how">
          <div className="wrap">
            <h2>How it works</h2>
            <ol className="cards four">
              {STEPS.map((s, i) => (
                <li key={s.title}><span className="tile-icon big"><Ico name={s.icon} /></span><b>{i + 1}. {s.title}</b><p>{s.text}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section id="accounts" className="tinted">
          <div className="wrap">
            <h2>Two kinds of account</h2>
            <div className="cards two-cards">
              <article>
                <span className="tile-icon big"><Ico name="person" /></span>
                <h3>Individual (KYC)</h3>
                <ul><li>Legal name and date of birth (18 or older)</li><li>NIDA, passport, driving licence or voter ID</li><li>Photo of the ID and a photo of you holding it</li></ul>
              </article>
              <article>
                <span className="tile-icon big"><Ico name="building" /></span>
                <h3>Organisation (KYB)</h3>
                <ul><li>Registered name, type, registration number and TIN</li><li>A director or owner and their ID</li><li>Registration and TIN certificates</li></ul>
              </article>
            </div>
          </div>
        </section>

        <section id="integrate">
          <div className="wrap integrate">
            <div>
              <h2>Connect your own system</h2>
              <p>Ask for a payment, send your customer to the checkout page, and receive a signed webhook with the result. The full guide is inside your account.</p>
              <button type="button" onClick={() => setAuth('register')}>Get a test key</button>
            </div>
            <pre><code>{`POST /v1/pay/payments
Authorization: Bearer sk_test_…
Idempotency-Key: order-1001

{ "amount": "35000",
  "description": "Order 1001" }

→ { "status": "PENDING",
    "checkout_url": "https://…/checkout/…" }`}</code></pre>
          </div>
        </section>

        <section id="safety" className="tinted">
          <div className="wrap">
            <h2>Built to protect money and data</h2>
            <ul className="cards four">
              {SAFETY.map(([title, text]) => <li key={title}><b>{title}</b><p>{text}</p></li>)}
            </ul>
          </div>
        </section>
      </main>
      <footer className="land-foot">
        <div className="wrap">
          <Lockup />
          <p>One BlinqOn account for <a href={GATE_URL}>Gate</a> (messaging) and Pay (payments).</p>
          <p>© {new Date().getFullYear()} BlinqOn. Sandbox only: BlinqOn Pay does not handle real money.</p>
        </div>
      </footer>
      {auth && <AuthModal mode={auth} onMode={setAuth} onClose={() => setAuth(null)} onDone={enter} />}
    </div>
  );
}
