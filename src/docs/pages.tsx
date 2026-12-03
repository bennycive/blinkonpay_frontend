// What the documentation says. Each page is a small function, so a new service means a new page.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Code, Endpoint, Example, Fields, Json, Note, ORIGIN, Steps, Table } from './kit';

export interface Page { slug: string; title: string; summary: string; keywords?: string; body: () => ReactNode }
export interface Section { slug: string; title: string; pages: Page[] }

const PAYMENT = `{
  "id": "0198c1a2-4f10-7c3e-9a55-2d6f0b1c8e11",
  "amount": "15000.00",
  "currency": "TZS",
  "fee": "0.00",
  "net": "15000.00",
  "description": "Order 1001",
  "reference": "1001",
  "status": "PENDING",
  "environment": "TEST",
  "checkout_url": "${ORIGIN}/checkout/aAGF4dTHAQx_Ob2K_VAab9WwMkAUcB11",
  "created_at": "2026-12-02T09:00:00Z",
  "expires_at": "2026-12-03T09:00:00Z"
}`;
const PAID = `{
  "id": "0198c1a2-4f10-7c3e-9a55-2d6f0b1c8e11",
  "amount": "15000.00",
  "fee": "0.00",
  "status": "SUCCEEDED",
  "method": "MOBILE_MONEY",
  "payer_phone": "+255712***00",
  "receipt_no": "BQP-2026-000042",
  "paid_at": "2026-12-02T09:03:12Z"
}`;
const EVENT = `{
  "id": "0198c1a3-0b7e-7d21-8c4a-91e2f7a65b30",
  "type": "payment.succeeded",
  "environment": "TEST",
  "created_at": "2026-12-02T09:03:12Z",
  "data": { "payment_id": "0198c1a2-4f10-7c3e-9a55-2d6f0b1c8e11", "status": "SUCCEEDED", "reference": "1001" }
}`;
const ERROR = `{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "amount must be from 100 to 100000000 with at most 2 decimals",
    "request_id": "req_6cbc7331-150e-4411-a5b2-1c27349d1bbd"
  }
}`;

const Next = ({ to, children }: { to: string; children: ReactNode }) => <Link className="dx-link" to={to}>{children}</Link>;

export const NAV: Section[] = [
  {
    slug: 'start', title: 'Getting started', pages: [
      {
        slug: 'overview', title: 'Overview', summary: 'What BlinqOn Pay does and how the pieces fit.', keywords: 'introduction sandbox collect withdraw',
        body: () => (
          <>
            <p className="dx-lead">Collect payments with a link or an API, get told the moment they succeed, and give every payer a receipt that anyone can check.</p>
            <Note tone="warn" title="Sandbox only">BlinqOn Pay is an early build. No payment network or bank is connected and no money moves. Use it to build and test your integration.</Note>
            <h2>What you can do</h2>
            <ul>
              <li><b>Collect.</b> Create a payment, and send the payer to its hosted checkout page.</li>
              <li><b>Get notified.</b> Receive a signed message (IPN) at your server when a payment succeeds or fails.</li>
              <li><b>Give receipts.</b> Each paid payment gets a receipt number and a printable receipt with a QR code.</li>
              <li><b>Keep records.</b> Every step of every payment is written to a record that cannot be edited.</li>
              <li><b>Withdraw.</b> Move what you collected to a verified bank or mobile money account, from the console.</li>
            </ul>
            <h2>How it works</h2>
            <Steps items={[
              { title: 'Create an account and get your keys', text: <>Sign up, verify your account, then generate an API key and secret on the <Link to="/app/developers">Developers</Link> page.</> },
              { title: 'Create a payment', text: <>Your server calls <code>POST /v1/pay/payments</code> and receives a <code>checkout_url</code>.</> },
              { title: 'The payer pays', text: 'You send the payer to the checkout page. They choose how to pay and confirm with their phone number.' },
              { title: 'You are told the result', text: 'We call your IPN address with a signed message. Check it, then read the payment to confirm before you deliver.' },
            ]} />
            <p><Next to="/docs/start/authentication">Next: Authentication</Next></p>
          </>
        ),
      },
      {
        slug: 'authentication', title: 'Authentication', summary: 'API key, secret and the Authorization header.', keywords: 'api key secret token bearer scopes',
        body: () => (
          <>
            <p className="dx-lead">Every API call proves who you are with an API key and its secret.</p>
            <h2>Get your key</h2>
            <p>On the <Link to="/app/developers">Developers</Link> page, add your system and press <b>Generate key and secret</b>. You see them <b>once</b>:</p>
            <Table head={['Value', 'What it is']} rows={[
              [<code key="a">API key</code>, 'The public name of the key, such as sk_test_ubgL92Yv5g-n'],
              [<code key="b">API secret</code>, 'The private part. Treat it like a password.'],
              [<code key="c">Full token</code>, <>The two joined with a dot: <code>key.secret</code>. This is what your requests send.</>],
            ]} />
            <h2>Send it</h2>
            <Code title="Header">{'Authorization: Bearer sk_test_ubgL92Yv5g-n.k3p…'}</Code>
            <Note tone="warn" title="Keep it on your server">Never put the token in a web page, a phone app or a code repository. Anyone who has it can create payments for your account. If it leaks, revoke it on the Developers page and make a new one.</Note>
            <h2>Scopes</h2>
            <Table head={['Scope', 'Allows']} rows={[
              [<code key="1">pay:collect</code>, 'Create payments.'],
              [<code key="2">pay:read</code>, 'Read payments and the balance.'],
            ]} />
            <p>Keys made on the Developers page have both. Only test keys work: live keys need a licence and a payment provider.</p>
            <p><Next to="/docs/start/quickstart">Next: Quickstart</Next></p>
          </>
        ),
      },
      {
        slug: 'quickstart', title: 'Quickstart', summary: 'Take your first test payment in four steps.', keywords: 'first payment tutorial',
        body: () => (
          <>
            <p className="dx-lead">From a new account to a paid test payment, in a few minutes.</p>
            <p>Keep your token and IPN secret in environment variables: <code>BLINQON_PAY_KEY</code> and <code>BLINQON_PAY_IPN_SECRET</code>.</p>
            <Steps items={[
              { title: '1. Create a payment', text: <>Send the amount in TZS, what it is for, and your own order number. The <code>Idempotency-Key</code> makes a repeat safe.</>, code: <Example name="create" /> },
              { title: '2. Send the payer to checkout', text: <>Redirect them to the <code>checkout_url</code> from the answer. In the sandbox, use the buttons under the checkout page to choose the result.</> },
              { title: '3. Receive the IPN', text: <>Add your https address on the Developers page, then check each message’s signature. See <Next to="/docs/ipn/verify">Verify the signature</Next>.</> },
              { title: '4. Read the payment', text: 'Before you deliver goods, read the payment and check its status and amount. Do not trust the return address alone.', code: <Example name="read" /> },
            ]} />
            <Note tone="good" title="Test numbers">A payer phone number ending in <code>01</code> is declined, <code>02</code> has not enough money, and anything else succeeds.</Note>
          </>
        ),
      },
      {
        slug: 'sandbox', title: 'Sandbox', summary: 'What the test environment does and does not do.', keywords: 'test numbers simulator',
        body: () => (
          <>
            <p className="dx-lead">The sandbox behaves like the real product, with a simulator in place of a payment network.</p>
            <ul>
              <li>No money moves. Payments, fees, balances and receipts are all simulated, and each receipt says so.</li>
              <li>The payer’s phone number decides the result. See the table below.</li>
              <li>The checkout page never asks for a card number or a PIN.</li>
              <li>A payment link that is not paid within 24 hours expires.</li>
              <li><b>Developer accounts</b> are free and need no registration. Each payment is limited to a small amount (TZS 500 at first, set by staff), and they cannot withdraw.</li>
            </ul>
            <Table head={['Payer phone number ends with', 'Result']} rows={[
              [<code key="a">01</code>, 'The payer declines. Status FAILED.'],
              [<code key="b">02</code>, 'Not enough money. Status FAILED.'],
              [<>Anything else</>, 'The payment succeeds after a few seconds.'],
            ]} />
            <Note title="Do not upload real documents">Verification accepts test files only. Real identity documents must not be uploaded to the sandbox.</Note>
          </>
        ),
      },
    ],
  },
  {
    slug: 'payments', title: 'Payments API', pages: [
      {
        slug: 'overview', title: 'Payments API overview', summary: 'Collect from a payer with a hosted checkout page.', keywords: 'collect checkout hosted',
        body: () => (
          <>
            <p className="dx-lead">Create a payment and send the payer to its checkout page. We handle the payer’s side.</p>
            <Note>This API collects money <b>from</b> a payer. Sending money out is done as a withdrawal in the console.</Note>
            <p>You can also make a payment link without any code, on the <Link to="/app/payments">Payments</Link> page of the console. It works the same way.</p>
            <h2>Prerequisites</h2>
            <ul>
              <li>A BlinqOn Pay account, with a test key. See <Next to="/docs/start/authentication">Authentication</Next>.</li>
              <li>An https address for IPN, to be told the result. See <Next to="/docs/ipn/overview">IPN</Next>.</li>
            </ul>
            <h2>How it works</h2>
            <Steps items={[
              { title: 'Step 1: Create the payment', text: <>Call <Next to="/docs/payments/create">Create a payment</Next>. The answer holds the <code>checkout_url</code>.</> },
              { title: 'Step 2: The payer pays', text: <>Send the payer to the <Next to="/docs/payments/checkout">checkout page</Next>. They choose a method and confirm.</> },
              { title: 'Step 3: Get the result', text: <>We send an IPN message. The payment’s status becomes <code>SUCCEEDED</code> or <code>FAILED</code>.</> },
              { title: 'Step 4: Confirm', text: <>Call <Next to="/docs/payments/retrieve">Retrieve a payment</Next> to check the status and the amount before you deliver.</> },
              { title: 'Step 5: Reconcile', text: <>Read the <Next to="/docs/payments/balance">balance</Next>, and give the payer their <Next to="/docs/receipts/receipts">receipt</Next>.</> },
            ]} />
          </>
        ),
      },
      {
        slug: 'create', title: 'Create a payment', summary: 'POST /v1/pay/payments', keywords: 'post amount description reference return_url idempotency',
        body: () => (
          <Endpoint method="POST" path="/v1/pay/payments" scope="pay:collect"
            left={(
              <>
                <p className="dx-lead">Creates a payment and its checkout page.</p>
                <h2>Headers</h2>
                <Fields rows={[
                  ['Authorization', 'string', <>Bearer followed by your token.</>, true],
                  ['Idempotency-Key', 'string', <>8 to 128 characters. Repeating a request with the same key and body returns the first answer, so no second payment is made. Use a new key for each new payment. See <Next to="/docs/reference/idempotency">Idempotency</Next>.</>, true],
                  ['Content-Type', 'string', <><code>application/json</code></>, true],
                ]} />
                <h2>Body</h2>
                <Fields rows={[
                  ['amount', 'string', 'In TZS, from 100 to 100,000,000, with at most 2 decimals.', true],
                  ['description', 'string', 'What the payer sees. At most 140 characters.', true],
                  ['reference', 'string', 'Your own order number. At most 60 characters.'],
                  ['return_url', 'string', 'Where the payer can go afterwards. Must start with https:// (http is allowed for localhost).'],
                ]} />
                <h2>Answer</h2>
                <p>HTTP <code>202</code>, with the payment. Send the payer to <code>checkout_url</code>.</p>
                <p>A developer account can create payments of at most TZS 500 each. A larger one answers <code>422</code> with the code <code>DEVELOPER_LIMIT</code>.</p>
                <Note tone="warn" title="Check before you deliver">A payer who reaches your return address has not necessarily paid. Confirm with the IPN message and by reading the payment.</Note>
              </>
            )}
            right={<><Example name="create" title="Request" /><Json title="Response 202">{PAYMENT}</Json><Json title="Error 400">{ERROR}</Json></>} />
        ),
      },
      {
        slug: 'retrieve', title: 'Retrieve a payment', summary: 'GET /v1/pay/payments/{id}', keywords: 'get status read check',
        body: () => (
          <Endpoint method="GET" path="/v1/pay/payments/{id}" scope="pay:read"
            left={(
              <>
                <p className="dx-lead">Reads one payment. A key sees only the payments of its own system.</p>
                <h2>Path</h2>
                <Fields rows={[['id', 'string', <>The payment’s <code>id</code> from the create answer or the IPN message.</>, true]]} />
                <h2>Answer</h2>
                <p>HTTP <code>200</code>, with the payment. Once paid, it also holds <code>receipt_no</code>, <code>paid_at</code>, the <code>method</code> and a masked <code>payer_phone</code>. See <Next to="/docs/payments/statuses">Payment statuses</Next>.</p>
                <p>A payment that does not exist, or belongs to another system, answers <code>404</code>.</p>
              </>
            )}
            right={<><Example name="read" title="Request" /><Json title="Response 200 (paid)">{PAID}</Json></>} />
        ),
      },
      {
        slug: 'balance', title: 'Retrieve the balance', summary: 'GET /v1/pay/balance', keywords: 'available held money',
        body: () => (
          <Endpoint method="GET" path="/v1/pay/balance" scope="pay:read"
            left={(
              <>
                <p className="dx-lead">Reads what you can withdraw and what is set aside.</p>
                <Fields rows={[
                  ['currency', 'string', <>Always <code>TZS</code>.</>],
                  ['available', 'string', 'Collected, after fees, and not waiting in a withdrawal.'],
                  ['held', 'string', 'Set aside for withdrawals that staff have not decided yet.'],
                ]} />
              </>
            )}
            right={<><Example name="balance" title="Request" /><Json title="Response 200">{'{ "currency": "TZS", "available": "15000.00", "held": "0.00" }'}</Json></>} />
        ),
      },
      {
        slug: 'statuses', title: 'Payment statuses', summary: 'The states a payment moves through.', keywords: 'pending processing succeeded failed expired cancelled',
        body: () => (
          <>
            <p className="dx-lead">A payment starts as <code>PENDING</code> and ends in one of four final states.</p>
            <Table head={['Status', 'Meaning', 'Final']} rows={[
              [<code key="1">PENDING</code>, 'Created. Waiting for the payer.', 'No'],
              [<code key="2">PROCESSING</code>, 'The payer has started. The result comes in a few seconds.', 'No'],
              [<code key="3">SUCCEEDED</code>, 'Paid. receipt_no and paid_at are set, and the money is in your balance after the fee.', 'Yes'],
              [<code key="4">FAILED</code>, 'Not paid. failure_reason says why, for example that the payer declined.', 'Yes'],
              [<code key="5">EXPIRED</code>, 'Not paid within 24 hours.', 'Yes'],
              [<code key="6">CANCELLED</code>, 'You cancelled it while it was still PENDING.', 'Yes'],
            ]} />
            <Note>Every change of status is also written to the payment’s transaction record. See <Next to="/docs/receipts/records">Transaction records</Next>.</Note>
          </>
        ),
      },
      {
        slug: 'checkout', title: 'Checkout page', summary: 'What the payer sees, and what you can set.', keywords: 'hosted checkout payment link qr countdown',
        body: () => (
          <>
            <p className="dx-lead">Each payment has its own page at <code>checkout_url</code>. It needs no account and works on any device.</p>
            <h2>What the payer sees</h2>
            <ul>
              <li>Who they are paying, with a <b>Verified</b> tag once your account is verified.</li>
              <li>The amount, what it is for, your reference and a countdown to expiry.</li>
              <li>Three steps: enter details, processing, paid.</li>
              <li>A QR code of the link, so a payer on a computer can finish on their phone.</li>
              <li>The record of this payment, and a receipt once it is paid.</li>
            </ul>
            <h2>What you can set</h2>
            <Table head={['Setting', 'Where']} rows={[
              ['Name shown to payers', 'Your account’s display name, from setup.'],
              ['Amount, description, reference', 'The create call, or the console form.'],
              ['Where the payer goes afterwards', <><code key="r">return_url</code> in the create call.</>],
            ]} />
            <Note>The checkout page does not yet take your own logo or colours.</Note>
            <Note tone="warn" title="Sandbox">The page shows buttons to choose the result. It never asks for a card number or a PIN.</Note>
          </>
        ),
      },
    ],
  },
  {
    slug: 'ipn', title: 'IPN', pages: [
      {
        slug: 'overview', title: 'IPN overview', summary: 'Instant payment notification: be told when a payment ends.', keywords: 'webhook callback notification',
        body: () => (
          <>
            <p className="dx-lead">IPN is a message we send to your server the moment a payment succeeds or fails.</p>
            <h2>Set it up</h2>
            <Steps items={[
              { title: 'Save your address', text: <>On the <Link to="/app/developers">Developers</Link> page, enter a public <code>https://</code> address, for example <code>https://shop.example.com/ipn</code>.</> },
              { title: 'Copy the IPN secret', text: 'It is shown once. Keep it on your server with your API token.' },
              { title: 'Send a test', text: 'Press Send test to see your server answer, and check the delivery record under it.' },
            ]} />
            <h2>What to do when one arrives</h2>
            <ol>
              <li>Check the signature. See <Next to="/docs/ipn/verify">Verify the signature</Next>.</li>
              <li>Skip it if you already handled its <code>id</code>: the same message can arrive twice.</li>
              <li>Read the payment with the API and check its status and amount.</li>
              <li>Answer with a 2xx status within 10 seconds. Do slow work afterwards.</li>
            </ol>
          </>
        ),
      },
      {
        slug: 'verify', title: 'Verify the signature', summary: 'Prove that a message came from BlinqOn Pay.', keywords: 'hmac sha256 secret signature header',
        body: () => (
          <>
            <p className="dx-lead">Each message carries a signature made with your IPN secret. Anyone can call your address, so check it.</p>
            <h2>The header</h2>
            <Code title="Webhook-Signature">{'t=1796202192,v1=5b2f…e1,v1=9ac0…07'}</Code>
            <ol>
              <li>Take <code>t</code>, the time in seconds, and refuse it if it is more than 5 minutes from your clock.</li>
              <li>Join <code>t</code>, a dot and the <b>exact body</b> you received.</li>
              <li>Make an HMAC-SHA256 of that, in hex, with your whole IPN secret.</li>
              <li>Compare it, in constant time, with each <code>v1</code> value. There are two while a secret is being replaced. One match is enough.</li>
            </ol>
            <Note tone="warn" title="Use the raw body">Check the bytes as they arrived. A body that has been parsed and written out again may differ.</Note>
            <Example name="ipn" title="Receive and verify" />
          </>
        ),
      },
      {
        slug: 'events', title: 'Events and retries', summary: 'The message, its types and how we retry.', keywords: 'payload payment.succeeded payment.failed retry replay',
        body: () => (
          <>
            <p className="dx-lead">The message holds ids and a status only. Read the payment for the rest.</p>
            <Json title="payment.succeeded">{EVENT}</Json>
            <Table head={['Event', 'Sent when']} rows={[
              [<code key="1">payment.succeeded</code>, 'A payment is paid.'],
              [<code key="2">payment.failed</code>, 'A payment is declined or fails.'],
            ]} />
            <p>The message holds no phone number, name or amount, on purpose.</p>
            <h2>Retries</h2>
            <p>If your server does not answer with 2xx, we try again after 1 minute, 5 minutes, 30 minutes, 2, 6, 12 and 24 hours, then give up. Redirects are not followed. You can send a finished delivery again from the Developers page.</p>
            <h2>Tests</h2>
            <p>A test sent from the console has the header <code>Webhook-Test: true</code> and a made-up payment id.</p>
          </>
        ),
      },
    ],
  },
  {
    slug: 'receipts', title: 'Receipts', pages: [
      {
        slug: 'receipts', title: 'Receipts and checking them', summary: 'Receipt numbers, the QR code and the checking page.', keywords: 'qr verify pdf receipt number',
        body: () => (
          <>
            <p className="dx-lead">Each paid payment and each paid withdrawal gets a receipt.</p>
            <ul>
              <li><b>Number.</b> Written <code>BQP-2026-000042</code>: the year and a running number.</li>
              <li><b>Payer’s copy.</b> A till-style slip, with a PDF download and a link that can be shared. It does not show your fee.</li>
              <li><b>Your copy.</b> In the console, with the fee and what you received.</li>
            </ul>
            <h2>Checking a receipt</h2>
            <p>The QR code holds a signed link. Anyone can scan it, or upload the receipt’s picture or PDF, on the checking page. The file is read in the browser and never uploaded.</p>
            <Note tone="warn" title="Compare the details">The signature proves that a receipt with this number exists. It cannot protect what is printed, so compare the receipt with the details the checking page shows. If anything differs, the receipt was altered.</Note>
            <p>The checking page shows the merchant, amount, date and a masked phone number. It never shows your fee or full numbers.</p>
          </>
        ),
      },
      {
        slug: 'records', title: 'Transaction records', summary: 'Every step of every payment, kept for good.', keywords: 'history audit ledger events',
        body: () => (
          <>
            <p className="dx-lead">The database writes a line for each status a payment or withdrawal has been in. Nothing can edit or delete these lines.</p>
            <Table head={['Payment', 'Record']} rows={[
              ['Paid', 'PENDING, PROCESSING, SUCCEEDED'],
              ['Declined', 'PENDING, PROCESSING, FAILED, with the reason'],
              ['Never paid', 'PENDING, EXPIRED or CANCELLED'],
            ]} />
            <p>See them in the console under <Link to="/app/transactions">Transactions</Link>. The payer sees the record of their own payment on the checkout page.</p>
            <p>Records from before this feature have only their start and last state, some without a time.</p>
          </>
        ),
      },
    ],
  },
  {
    slug: 'reference', title: 'Reference', pages: [
      {
        slug: 'errors', title: 'Errors', summary: 'The shape of an error and what the codes mean.', keywords: 'status codes 400 401 403 404 409 422 429',
        body: () => (
          <>
            <p className="dx-lead">Errors use one shape, and a status code that tells you what to do.</p>
            <Json title="Error">{ERROR}</Json>
            <p>Quote the <code>request_id</code> when you ask for help.</p>
            <Table head={['HTTP status', 'Usual cause']} rows={[
              [<code key="1">400</code>, 'A field or the Idempotency-Key is missing or not valid.'],
              [<code key="2">401</code>, 'The token is missing, wrong or revoked.'],
              [<code key="3">403</code>, 'The key lacks the scope, or the account or system is not active, for example suspended.'],
              [<code key="4">404</code>, 'No such address, or no such payment for this system.'],
              [<code key="5">409</code>, 'The Idempotency-Key was already used for a different request.'],
              [<code key="6">422</code>, 'The request cannot be done, for example Pay is not set up for the account.'],
              [<code key="7">429</code>, 'Too many requests. Wait a moment and try again.'],
            ]} />
          </>
        ),
      },
      {
        slug: 'idempotency', title: 'Idempotency', summary: 'Repeat a request without paying twice.', keywords: 'retry duplicate key',
        body: () => (
          <>
            <p className="dx-lead">Networks fail. If you do not know whether a create call worked, send it again with the same <code>Idempotency-Key</code>.</p>
            <ul>
              <li>Same key and same body: you get the first answer back, with the header <code>Idempotent-Replayed: true</code>. No second payment.</li>
              <li>Same key and a different body: <code>409</code>. A key belongs to one request.</li>
              <li>Keys are 8 to 128 characters and are remembered for 24 hours.</li>
            </ul>
            <Note tone="good" title="A good key">Build it from your own order: <code>order-1001-attempt-1</code>. Use a new key only for a new payment.</Note>
          </>
        ),
      },
      {
        slug: 'testing', title: 'Test data', summary: 'Numbers and limits for testing.', keywords: 'test numbers limits amount',
        body: () => (
          <>
            <p className="dx-lead">Everything you need to test each result.</p>
            <Table head={['What', 'Value']} rows={[
              ['Payer phone, succeeds', 'Any +255 6.. or 7.. number not ending 01 or 02'],
              ['Payer phone, declined', <>ending <code key="a">01</code></>],
              ['Payer phone, not enough money', <>ending <code key="b">02</code></>],
              ['Payout account that fails', <>number ending <code key="c">99</code></>],
              ['Mobile money confirmation code', <code key="d">123456</code>],
              ['Amount', '100 to 100,000,000 TZS, at most 2 decimals'],
              ['Amount, developer account', '100 to 500 TZS (staff can change the limit)'],
              ['Link life', '24 hours'],
              ['Requests', 'About 10 a second for each system'],
            ]} />
          </>
        ),
      },
    ],
  },
];

export const FLAT = NAV.flatMap((section) => section.pages.map((page) => ({ section, page, path: `/docs/${section.slug}/${page.slug}` })));
