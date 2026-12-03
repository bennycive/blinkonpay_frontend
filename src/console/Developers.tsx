// For integrating another system: API keys, and IPN (instant payment notification).
// Only signed-in clients see it.
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { Copy, Loading, PageTitle, Problem, Status, Table, dateTime, useLoad, useWork } from '../ui';
import { usePay } from './App';

interface Application { id: string; name: string }
interface Key { id: string; key_prefix: string; scopes: string[]; created_at: string; revoked_at: string | null }
interface Hook { id: string; url: string; application_id: string; application_name: string; event_types: string[] }
interface Delivery { id: string; event_type: string; endpoint_id: string; url: string; status: string; attempt_count: number; created_at: string }
interface TestResult { delivered: boolean; response_code: number | null; error: string | null }
const PAY_SCOPES = ['pay:collect', 'pay:read'];
const EVENTS = ['payment.succeeded', 'payment.failed'];

/** A secret that is shown only once, with its own copy button. */
const Secret = ({ label, value }: { label: string; value: string }) => (
  <div className="credential"><span>{label}</span><code>{value}</code><Copy text={value} /></div>
);

export function Developers() {
  const { tenant } = usePay();
  const allowed = ['OWNER', 'ADMIN', 'DEVELOPER'].includes(tenant.role);
  return (
    <>
      <PageTitle title="Developers"><a className="action compact" href="/docs/start/overview" target="_blank" rel="noopener noreferrer">API documentation</a></PageTitle>
      {allowed ? <Systems base={`/tenants/${tenant.tenant_id}`} /> : <p className="empty">Your role does not manage keys.</p>}
    </>
  );
}

function Systems({ base }: { base: string }) {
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
      {chosen && <AppKeys key={`keys-${chosen.id}`} base={base} app={chosen} />}
      {chosen && <Ipn key={`ipn-${chosen.id}`} base={base} app={chosen} />}
    </>
  );
}

function AppKeys({ base, app }: { base: string; app: Application }) {
  const path = `${base}/applications/${app.id}/keys`;
  const keys = useLoad(() => api<{ items: Key[] }>(path), [path]);
  const [made, setMade] = useState<{ key_prefix: string; secret: string }>();
  const { busy, error, work } = useWork();
  const mine = keys.data?.items.filter((k) => !k.revoked_at && k.scopes.some((s) => s.startsWith('pay:'))) ?? [];
  // the server answers with the whole token, which is key.secret
  const parts = made && { key: made.key_prefix, secret: made.secret.slice(made.key_prefix.length + 1), token: made.secret };
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>2. API key and secret of {app.name}</h2>
        <button type="button" disabled={busy !== ''} aria-busy={busy === 'create'}
          onClick={() => void work('create', async () => {
            setMade(await api<{ key_prefix: string; secret: string }>(path, 'POST', { environment: 'TEST', scopes: PAY_SCOPES }));
            await keys.reload();
          })}>Generate key and secret</button>
      </div>
      {parts && (
        <div className="secret" role="status">
          <p><b>Copy these now. The secret is not shown again.</b> Keep them on your server, never in a web page or phone app.</p>
          <Secret label="API key" value={parts.key} />
          <Secret label="API secret" value={parts.secret} />
          <Secret label="Full token (key.secret), which your requests send" value={parts.token} />
        </div>
      )}
      <Problem message={error} />
      {!keys.data ? <Loading error={keys.error} /> : (
        <Table head={['API key', 'May do', 'Created', '']} empty="No payment key yet.">
          {mine.map((k) => (
            <tr key={k.id}>
              <td><code>{k.key_prefix}</code></td><td>{k.scopes.join(', ')}</td><td>{dateTime(k.created_at)}</td>
              <td className="end"><button type="button" className="link danger" disabled={busy !== ''}
                onClick={() => { if (window.confirm('Revoke this key? Systems using it will stop working.')) void work(k.id, async () => { await api(`${path}/${k.id}`, 'DELETE'); setMade(undefined); await keys.reload(); }); }}>
                Revoke</button></td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}

function Ipn({ base, app }: { base: string; app: Application }) {
  const hooks = useLoad(() => api<{ items: Hook[] }>(`${base}/webhook-endpoints`), [base]);
  const deliveries = useLoad(() => api<{ items: Delivery[] }>(`${base}/webhook-deliveries`), [base], 8000);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, work } = useWork();
  const mine = hooks.data?.items.filter((h) => h.application_id === app.id && h.event_types.some((t) => EVENTS.includes(t))) ?? [];
  const sent = deliveries.data?.items.filter((d) => EVENTS.includes(d.event_type) && mine.some((h) => h.id === d.endpoint_id)) ?? [];
  const act = (name: string, task: () => Promise<unknown>) => { setNote(''); void work(name, task); };

  const add = (e: FormEvent) => {
    e.preventDefault();
    act('add', async () => {
      const made = await api<{ signing_secret: string }>(`${base}/webhook-endpoints`, 'POST',
        { application_id: app.id, environment: 'TEST', url: url.trim(), event_types: EVENTS });
      setSecret(made.signing_secret);
      setUrl('');
      await hooks.reload();
    });
  };

  return (
    <section className="panel">
      <h2>3. IPN: instant payment notification</h2>
      <p className="empty">We call your IPN address when a payment succeeds or fails, and sign each call with your IPN secret.
        <a href="/docs/ipn/verify" target="_blank" rel="noopener noreferrer"> How to check the signature</a></p>
      <form className="plain inline" onSubmit={add}>
        <label className="grow">IPN address of {app.name}
          <input required type="url" pattern="https://.+" maxLength={2000} placeholder="https://shop.example.com/ipn" value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <button disabled={busy !== ''} aria-busy={busy === 'add'}>Save and generate IPN secret</button>
      </form>
      <Problem message={error} />
      {note && <p className="ok" role="status">{note}</p>}
      {secret && (
        <div className="secret" role="status">
          <p><b>Copy the IPN secret now. It is not shown again.</b></p>
          <Secret label="IPN secret" value={secret} />
        </div>
      )}
      <Table head={['IPN address', '']} empty="No IPN address yet.">
        {mine.map((h) => (
          <tr key={h.id}>
            <td className="clip">{h.url}</td>
            <td className="end"><div className="row tight">
              <button type="button" className="secondary compact" disabled={busy !== ''}
                onClick={() => act(`test-${h.id}`, async () => {
                  const r = await api<TestResult>(`${base}/webhook-endpoints/${h.id}/test`, 'POST', {});
                  setNote(r.delivered ? `Test delivered: your server answered ${r.response_code}.`
                    : `Test not delivered: ${r.error ?? `your server answered ${r.response_code}`}.`);
                })}>Send test</button>
              <button type="button" className="secondary compact" disabled={busy !== ''}
                onClick={() => { if (window.confirm('Make a new IPN secret? Calls are signed with both the new and the previous secret.')) act(`rotate-${h.id}`, async () => { setSecret((await api<{ signing_secret: string }>(`${base}/webhook-endpoints/${h.id}/rotate-secret`, 'POST', {})).signing_secret); }); }}>
                New secret</button>
              <button type="button" className="link danger" disabled={busy !== ''}
                onClick={() => { if (window.confirm('Remove this IPN address?')) act(h.id, async () => { await api(`${base}/webhook-endpoints/${h.id}`, 'PATCH', { status: 'DISABLED' }); setSecret(''); await hooks.reload(); }); }}>
                Remove</button>
            </div></td>
          </tr>
        ))}
      </Table>

      <h2>IPN delivery record</h2>
      <Table head={['Time', 'Event', 'Address', 'Result', 'Attempts', '']} empty="No notification has been sent yet.">
        {sent.map((d) => (
          <tr key={d.id}>
            <td>{dateTime(d.created_at)}</td><td>{d.event_type}</td><td className="clip">{d.url}</td>
            <td><Status value={d.status} label={d.status === 'DEAD' ? 'Gave up' : d.status === 'PENDING' ? 'Waiting' : 'Delivered'} /></td>
            <td>{d.attempt_count}</td>
            <td className="end">{d.status !== 'PENDING' && (
              <button type="button" className="secondary compact" disabled={busy !== ''}
                onClick={() => act(`replay-${d.id}`, async () => { await api(`${base}/webhook-deliveries/${d.id}/replay`, 'POST', {}); await deliveries.reload(); })}>
                Send again</button>
            )}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
