// The push notification switch, at the foot of the bell's panel.
import { useState } from 'react';
import { api } from './api';
import { disablePush, enablePush, pushState, pushSupported } from './push';
import { Problem, useLoad, useWork } from './ui';

export function PushSwitch() {
  const state = useLoad(pushState, []);
  const { busy, error, work } = useWork();
  const [note, setNote] = useState('');
  const s = state.data;

  const change = (name: string, task: () => Promise<unknown>) => {
    setNote('');
    void work(name, async () => { await task(); await state.reload(); });
  };

  return (
    <div className="push-switch">
      <b>Push notifications on this device</b>
      {!pushSupported() ? <p>This browser does not support them.</p>
        : !s ? <p>{state.error || 'Checking…'}</p>
          : !s.available ? <p>Not set up on the server yet.</p>
            : (
              <>
                <p>{s.on ? 'On. You are told about payments even when this page is closed.' : 'Get told about payments, even when this page is closed.'}</p>
                <div>
                  <button type="button" className={s.on ? 'secondary compact' : 'compact'} disabled={busy !== ''} aria-busy={busy === 'switch'}
                    onClick={() => change('switch', () => (s.on ? disablePush() : enablePush(s.publicKey!)))}>
                    {s.on ? 'Turn off' : 'Turn on'}
                  </button>
                  {s.on && (
                    <button type="button" className="secondary compact" disabled={busy !== ''} aria-busy={busy === 'test'}
                      onClick={() => change('test', async () => {
                        const { sent } = await api<{ sent: number }>('/me/push/test', 'POST', {});
                        setNote(sent ? 'Test sent.' : 'No browser accepted the test. Turn push off and on again.');
                      })}>Send test</button>
                  )}
                </div>
              </>
            )}
      {note && <p role="status">{note}</p>}
      <Problem message={error} />
    </div>
  );
}
