// For integrating another system: keys, webhooks and a short guide. Only signed-in clients see it.
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { Copy, Loading, PageTitle, Problem, Table, dateTime, useLoad, useWork } from '../ui';
import { usePay } from './App';

interface Application { id: string; name: string }
interface Key { id: string; key_prefix: string; scopes: string[]; created_at: string; revoked_at: string | null }
interface Hook { id: string; url: string; application_name: string; event_types: string[] }
const PAY_SCOPES = ['pay:collect', 'pay:read'];
const EVENTS = ['payment.succeeded', 'payment.failed'];

const Code = ({ children }: { children: string }) => (
  <div className="sample"><pre><code>{children}</code></pre><Copy text={children} /></div>
);

export function Developers() {
  const { tenant } = usePay();
  const allowed = ['OWNER', 'ADMIN', 'DEVELOPER'].includes(tenant.role);
  return (
    <>
      <PageTitle title="Developers" />
      {allowed ? <><Keys base={`/tenants/${tenant.tenant_id}`} /></> : <p className="empty">Your role does not manage keys.</p>}
      <Guide />
    </>
  );
}

function Keys({ base }: { base: string }) {
  const apps = useLoad(() => api<{ items: Application[] }>(`${base}/applications`), [base]);
  const [appId, setAppId] = useState('');
  const [name, setName] = useState('');
  const { busy, error, work } = useWork();
  if (!apps.data) return <Loading error={apps.error} />;
  const chosen = apps.data.items.find((a) => a.id === appId) ?? apps.data.items[0];

  const addApp = (e: FormEvent) => {
    e.preventDefault();
    void work('app', async () => {
      const made = await api<Application>(`${base}/applications`, 'POST', { name: name.trim() });
      setName('');
      await apps.reload();
      setAppId(made.id);
    });
  };

  return (
    <>
      <section className="panel">
        <h2>1. Your system</h2>
        <p className="empty">Add one entry for each website or app that will collect payments.</p>
        <form className="plain inline" onSubmit={addApp}>
          {apps.data.items.length > 0 && (
            <label>Selected system
              <select value={chosen.id} onChange={(e) => setAppId(e.target.value)}>
                {apps.data.items.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          )}
          <label>New system name
            <input required maxLength={100} placeholder="My online shop" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="secondary" disabled={busy !== ''} aria-busy={busy === 'app'}>Add system</button>
        </form>
        <Problem message={error} />
      </section>
      {chosen && <AppKeys key={chosen.id} base={base} app={chosen} />}
      {chosen && <Webhooks base={base} app={chosen} />}
    </>
  );
}

function AppKeys({ base, app }: { base: string; app: Application }) {
  const path = `${base}/applications/${app.id}/keys`;
  const keys = useLoad(() => api<{ items: Key[] }>(path), [path]);
  const [secret, setSecret] = useState('');
  const { busy, error, work } = useWork();
  const mine = keys.data?.items.filter((k) => !k.revoked_at && k.scopes.some((s) => s.startsWith('pay:'))) ?? [];
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>2. API keys of {app.name}</h2>
        <button type="button" disabled={busy !== ''} aria-busy={busy === 'create'}
          onClick={() => void work('create', async () => {
            const made = await api<{ secret: string }>(path, 'POST', { environment: 'TEST', scopes: PAY_SCOPES });
            setSecret(made.secret);
            await keys.reload();
          })}>Create test key</button>
      </div>
      {secret && (
        <div className="secret" role="status">
          <p><b>Copy this key now. It is not shown again.</b> Keep it on your server, never in a web page or phone app.</p>
          <code>{secret}</code><Copy text={secret} label="Copy key" />
        </div>
      )}
      <Problem message={error} />
      {!keys.data ? <Loading error={keys.error} /> : (
        <Table head={['Key', 'May do', 'Created', '']} empty="No payment key yet.">
          {mine.map((k) => (
            <tr key={k.id}>
              <td><code>{k.key_prefix}…</code></td><td>{k.scopes.join(', ')}</td><td>{dateTime(k.created_at)}</td>
              <td className="end"><button type="button" className="link danger" disabled={busy !== ''}
                onClick={() => { if (window.confirm('Revoke this key? Systems using it will stop working.')) void work(k.id, async () => { await api(`${path}/${k.id}`, 'DELETE'); await keys.reload(); }); }}>
                Revoke</button></td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}

function Webhooks({ base, app }: { base: string; app: Application }) {
  const hooks = useLoad(() => api<{ items: Hook[] }>(`${base}/webhook-endpoints`), [base]);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const { busy, error, work } = useWork();
  const mine = hooks.data?.items.filter((h) => h.event_types.some((t) => EVENTS.includes(t))) ?? [];
  const add = (e: FormEvent) => {
    e.preventDefault();
    void work('add', async () => {
      const made = await api<{ signing_secret: string }>(`${base}/webhook-endpoints`, 'POST',
        { application_id: app.id, environment: 'TEST', url: url.trim(), event_types: EVENTS });
      setSecret(made.signing_secret);
      setUrl('');
      await hooks.reload();
    });
  };
  return (
    <section className="panel">
      <h2>3. Webhooks</h2>
      <p className="empty">We call your address when a payment succeeds or fails.</p>
      <form className="plain inline" onSubmit={add}>
        <label className="grow">Your address for {app.name}
          <input required type="url" pattern="https://.+" maxLength={2000} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <button disabled={busy !== ''} aria-busy={busy === 'add'}>Add address</button>
      </form>
      <Problem message={error} />
      {secret && (
        <div className="secret" role="status">
          <p><b>Signing secret. Copy it now: it is not shown again.</b></p><code>{secret}</code><Copy text={secret} />
        </div>
      )}
      <Table head={['Address', 'System', '']} empty="No webhook address yet.">
        {mine.map((h) => (
          <tr key={h.id}>
            <td className="clip">{h.url}</td><td>{h.application_name}</td>
            <td className="end"><button type="button" className="link danger" disabled={busy !== ''}
              onClick={() => { if (window.confirm('Remove this address?')) void work(h.id, async () => { await api(`${base}/webhook-endpoints/${h.id}`, 'PATCH', { status: 'DISABLED' }); await hooks.reload(); }); }}>
              Remove</button></td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

function Guide() {
  const origin = window.location.origin;
  return (
    <section className="panel guide">
      <h2>How to collect a payment</h2>
      <ol>
        <li>Your server asks for a payment.</li>
        <li>Send the customer to the <code>checkout_url</code> in the answer.</li>
        <li>After payment, check the result with a webhook or by reading the payment. Do not trust the return address alone.</li>
      </ol>
      <h3>Create a payment</h3>
      <Code>{`curl -X POST ${origin}/v1/pay/payments \\
  -H "Authorization: Bearer YOUR_TEST_KEY" \\
  -H "Idempotency-Key: order-1001-attempt-1" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":"15000","description":"Order 1001","reference":"1001","return_url":"https://shop.example.com/done"}'`}</Code>
      <h3>Read a payment</h3>
      <Code>{`curl ${origin}/v1/pay/payments/PAYMENT_ID -H "Authorization: Bearer YOUR_TEST_KEY"`}</Code>
      <h3>Read the balance</h3>
      <Code>{`curl ${origin}/v1/pay/balance -H "Authorization: Bearer YOUR_TEST_KEY"`}</Code>
      <h3>Rules</h3>
      <ul>
        <li><b>Idempotency-Key</b>: use the same value when you repeat a request, so that no second payment is made.</li>
        <li>Amounts are in TZS, from 100 to 100,000,000.</li>
        <li><code>return_url</code> must start with https:// (http is allowed for localhost).</li>
        <li>Status: PENDING, PROCESSING, SUCCEEDED, FAILED, EXPIRED (after 24 hours) or CANCELLED.</li>
        <li>Webhooks are signed. The <code>Webhook-Signature</code> header holds <code>t=time,v1=signature</code>; the signature is HMAC-SHA256 of <code>time.body</code> with your signing secret. Check it, and refuse old times.</li>
      </ul>
      <h3>Test results</h3>
      <Table head={['Payer phone ends with', 'Result']} empty="">
        {[['00 or any other', 'Payment succeeds'], ['01', 'The payer declines'], ['02', 'Not enough money']].map(([a, b]) => (
          <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>
        ))}
      </Table>
    </section>
  );
}
