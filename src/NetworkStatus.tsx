// A progress bar while requests are waiting, and a plain message when the connection is slow or gone.
import { useNetwork } from './net';
import './loading.css';

const OFFLINE = 'You are offline. Check your connection.';
const SLOW = 'Your connection is slow. Please wait.';

export function NetworkStatus() {
  const { busy, slow, offline } = useNetwork();
  const message = offline ? OFFLINE : slow ? SLOW : '';
  return (
    <>
      {busy && !offline && <div className="net-bar" aria-hidden="true" />}
      {/* always present, so that screen readers hear the message when it appears */}
      <div className="net-note-area" role="status">
        {message && <p className={offline ? 'net-note offline' : 'net-note'}><span className="spinner" aria-hidden="true" />{message}</p>}
      </div>
    </>
  );
}

/** The same message inside a pop-up, which covers the one on the page. */
export function SlowHint() {
  const { slow, offline } = useNetwork();
  return <div role="status">{(offline || slow) && <p className="slow-hint">{offline ? OFFLINE : SLOW}</p>}</div>;
}
