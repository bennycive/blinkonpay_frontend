// The public page. Sign-in and registration open as a pop-up here.
// The pictures of phones and screens are drawn in code and show example figures.
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { VerifyDialog } from './receipt/VerifyDialog';
import { Ico, Lockup, type IconName } from './Ico';
import { AuthModal, type AuthMode } from './auth';
import { useScrollEffects } from './motion';
import './landing.css';
import { Balance, Checkout, Dashboard, IpnFeed, Phone, ReceiptCardArt, WithdrawArt } from './landingArt';

const SERVICES: { title: string; text: string; art: () => React.ReactNode }[] = [
  { title: 'Collect with a link or the API', text: 'Send a payment link without writing code, or connect your own website, app or school system. Your customer pays on a clear checkout page, and you are told the result.', art: () => <Checkout /> },
  { title: 'Receipts anyone can check', text: 'Each successful payment and paid withdrawal gets a receipt with a QR code. Download it as a PDF, share it, and check it on the verification page.', art: () => <ReceiptCardArt /> },
  { title: 'Withdraw to a verified account', text: 'Add a mobile money number or bank account. After it is checked, request a withdrawal. Each step is written to a record that cannot be edited.', art: () => <WithdrawArt /> },
];

const AUDIENCES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'person', title: 'Individuals', text: 'Verify your identity (KYC) with your legal name, date of birth, ID photo and a photo of you holding it.' },
  { icon: 'building', title: 'Organisations', text: 'Verify your registration (KYB) with your certificates, TIN and a director or owner’s ID.' },
  { icon: 'code', title: 'Developers', text: 'Generate an API key, secret and IPN secret, with examples in PHP, Python, JavaScript, Node.js and Java.' },
];

const REASONS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: 'Protected data', text: 'ID numbers, documents and payout account numbers are stored encrypted. Each business sees only its own records.' },
  { icon: 'list', title: 'A complete record', text: 'Every step of every payment is recorded, and every movement of money is written to a ledger that cannot be edited.' },
  { icon: 'people', title: 'Checks by staff', text: 'Each staff role may do only its own work, and staff cannot approve their own business.' },
];

/** The pill button with a round arrow. */
function Pill({ children, onClick, small }: { children: string; onClick: () => void; small?: boolean }) {
  return (
    <button type="button" className={small ? 'pill small' : 'pill'} aria-haspopup="dialog" onClick={onClick}>
      <span>{children}</span>
      <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9" /></svg></i>
    </button>
  );
}

const Eyebrow = ({ icon, children }: { icon: IconName; children: string }) => (
  <p className="kicker"><Ico name={icon} />{children}</p>
);

export function Landing() {
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const [verifying, setVerifying] = useState(false);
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
  const open = () => setAuth('register');

  return (
    <>
      <div className="landing">
        <header className="lp-top">
          <div className="lp-wrap">
            <a href="/" aria-label="BlinqOn Pay home"><Lockup size={30} /></a>
            <nav aria-label="Main">
              <a href="#features">Features</a><a href="#accounts">Accounts</a><a href="#safety">Why us</a><a href="/docs/start/overview" target="_blank" rel="noopener noreferrer">Docs</a>
              <button type="button" className="lp-link" aria-haspopup="dialog" onClick={() => setVerifying(true)}>Verify receipt</button>
            </nav>
            <button type="button" className="signin" aria-haspopup="dialog" onClick={() => setAuth('signin')}>Sign in</button>
            <Pill small onClick={open}>Open account</Pill>
          </div>
        </header>

        <main>
          <section className="lp-hero">
            <div className="lp-wrap">
              <div className="lp-intro">
                <h1>Collect.<br />Withdraw.<br /><em>Done.</em></h1>
                <p className="lp-tagline">Create and customize payment links instantly for your brand.</p>
                <p>Payments for people and organisations: take them from your own system or with a link, then withdraw to your verified account. Every payment is recorded and receipted.</p>
                <Pill onClick={open}>Open your account</Pill>
              </div>
              <div className="lp-stage" role="img" aria-label="An example of the BlinqOn Pay balance on a phone, beside a payment card design">
                <Phone className="tilt"><Balance /></Phone>
                <div className="art-card"><Lockup size={24} /><Ico name="collect" /><small>Example design</small></div>
              </div>
              <p className="lp-note"><span aria-hidden="true">!</span>Early build: sandbox only. No real money moves.</p>
            </div>
          </section>

          <section id="features">
            <div className="lp-wrap">
              <header className="lp-heading">
                <Eyebrow icon="check">Features</Eyebrow>
                <h2>What you can do</h2>
              </header>
              {/* in its own box, so that the stacked panels let go before the button below */}
              <div>
                {SERVICES.map((s) => (
                  <article className="lp-service" key={s.title}>
                    <div className="lp-art" aria-hidden="true">{s.art()}</div>
                    <div><h3>{s.title}</h3><p>{s.text}</p></div>
                  </article>
                ))}
              </div>
              <div className="lp-center"><Pill onClick={open}>Open your account</Pill></div>
            </div>
          </section>

          <section className="lp-story">
            <div className="lp-wrap lp-split">
              <div className="lp-stage second" aria-hidden="true">
                <Phone className="lean"><Balance greeting /></Phone>
                <div className="art-card low"><Lockup size={22} /><Ico name="payout" /><small>Example design</small></div>
              </div>
              <div>
                <Eyebrow icon="wallet">BlinqOn Pay</Eyebrow>
                <h2>One record for every shilling that moves.</h2>
                <p>See what came in, what is waiting and what went out. Each payment keeps its own history, from the moment the link is made until the money is paid or the link ends.</p>
                <dl className="lp-stats">
                  <div><dt>Ways to pay in the sandbox</dt><dd>3</dd></div>
                  <div><dt>Languages in the API examples</dt><dd>5</dd></div>
                </dl>
                <Pill onClick={open}>Open your account</Pill>
              </div>
            </div>
          </section>

          <section id="accounts">
            <div className="lp-wrap">
              <header className="lp-heading">
                <Eyebrow icon="people">Who it is for</Eyebrow>
                <h2>Built for people and organisations</h2>
                <p>Start with a payment link, and connect your own system when you are ready.</p>
              </header>
              <div className="lp-mosaic">
                {AUDIENCES.map((a, i) => (
                  <div className={i === 1 ? 'lp-column flip' : 'lp-column'} key={a.title}>
                    <div className={`lp-tile t${i + 1}`} aria-hidden="true"><Ico name={a.icon} /></div>
                    <article><h3><Ico name={a.icon} />{a.title}</h3><p>{a.text}</p></article>
                  </div>
                ))}
              </div>
              <div className="lp-center"><Pill onClick={open}>Open your account</Pill></div>
            </div>
          </section>

          <section id="safety">
            <div className="lp-wrap lp-split why">
              <div>
                <Eyebrow icon="shield">Why us</Eyebrow>
                <h2>Built to protect money and data</h2>
                <p>Protection is part of how the system is made, from the first sign-in to the last receipt.</p>
                <ul className="lp-reasons">
                  {REASONS.map((r) => <li key={r.title}><h3><Ico name={r.icon} />{r.title}</h3><p>{r.text}</p></li>)}
                </ul>
              </div>
              <div className="lp-stage notices" aria-hidden="true"><Phone><IpnFeed /></Phone></div>
            </div>
          </section>

          <section className="lp-start">
            <div className="lp-wrap">
              <header className="lp-heading">
                <Eyebrow icon="arrow">Get started</Eyebrow>
                <h2>Put your payments in one place.</h2>
              </header>
              <div className="lp-banner">
                <div>
                  <p className="lp-big">4<small>steps: verify, collect, add an account, withdraw</small></p>
                  <p className="lp-big">24h<small>to pay before a payment link ends</small></p>
                  <p>Create your account, make a payment link and try the whole journey in the sandbox.</p>
                  <Pill onClick={open}>Open your account</Pill>
                </div>
                <div className="lp-screen" aria-hidden="true"><Dashboard /></div>
              </div>
            </div>
          </section>
        </main>

        <footer className="lp-foot">
          <div className="lp-wrap">
            <div>
              <Lockup size={26} />
              <p>© {new Date().getFullYear()} BlinqOn</p>
              <p>Sandbox only: BlinqOn Pay does not handle real money. Figures in the pictures are examples.</p>
            </div>
            <div className="lp-cta">
              <h2>Connecting your own system?</h2>
              <p>Open an account to get a test key and read the API documentation.</p>
              <div>
                <Pill onClick={open}>Get a test key</Pill>
                <button type="button" className="lp-link underlined" aria-haspopup="dialog" onClick={() => setVerifying(true)}>Check a receipt</button>
              </div>
            </div>
          </div>
        </footer>
      </div>
      {auth && <AuthModal mode={auth} onMode={setAuth} onClose={() => setAuth(null)} onDone={enter} />}
      {verifying && <VerifyDialog onClose={() => setVerifying(false)} />}
    </>
  );
}
