import { useCallback, useEffect, useState, type ReactNode } from 'react';

/** Loads data, optionally again every few seconds. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], everyMs?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(async () => {
    try {
      setData(await run());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [run]);
  useEffect(() => {
    setData(undefined);
    void reload();
    if (!everyMs) return;
    const timer = setInterval(() => void reload(), everyMs);
    return () => clearInterval(timer);
  }, [reload, everyMs]);
  return { data, error, reload };
}

/** Runs one change at a time and keeps its error, for buttons and forms. */
export function useWork() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function work(name: string, task: () => Promise<unknown>) {
    setBusy(name);
    setError('');
    try {
      await task();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  return { busy, error, work };
}

export const Problem = ({ message }: { message: string }) =>
  (message ? <p className="problem" role="alert">{message}</p> : null);

export function Loading({ error }: { error: string }) {
  return error ? <Problem message={error} /> : (
    <div className="skeleton" role="status"><span className="sr-only">Loading…</span><i /><i /><i /></div>
  );
}

const TONES: Record<string, string> = {
  SUCCEEDED: 'good', VERIFIED: 'good', PAID: 'good', FAILED: 'bad', REJECTED: 'bad', SUSPENDED: 'bad',
  PENDING: 'wait', PROCESSING: 'wait', REQUESTED: 'wait', NEEDS_CODE: 'wait', NOT_SUBMITTED: 'wait',
};

/** "NEEDS_CODE" becomes "Needs code". */
export const words = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');

/** Status is always written out; colour only supports it. */
export const Status = ({ value, label }: { value: string; label?: string }) =>
  <span className={`status ${TONES[value] ?? ''}`}>{label ?? words(value)}</span>;

export const dateTime = (iso: string) => new Date(iso).toLocaleString([], { hour12: false });
export const money = (amount: string | number, currency = 'TZS') =>
  `${currency} ${Number(amount).toLocaleString('en', { maximumFractionDigits: 2 })}`;

export function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="secondary compact"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
      {done ? 'Copied' : label}
    </button>
  );
}

export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="page-title"><div><h1>{title}</h1></div>{children}</div>
);

export const Table = ({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) =>
  (children.length === 0 ? <p className="empty">{empty}</p> : (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  ));
