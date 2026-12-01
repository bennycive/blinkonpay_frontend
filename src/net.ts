// Keeps track of requests in progress, so the page can say when the network is slow.
import { useEffect, useState } from 'react';

/** Shorter waits show nothing, so a fast connection never flashes a loader. */
const BAR_AFTER_MS = 300;
const SLOW_AFTER_MS = 5000;

const started = new Set<{ at: number }>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export async function tracked<T>(work: Promise<T>): Promise<T> {
  const request = { at: Date.now() };
  started.add(request);
  changed();
  try {
    return await work;
  } finally {
    started.delete(request);
    changed();
  }
}

export function useNetwork() {
  const [state, setState] = useState({ busy: false, slow: false, offline: !navigator.onLine });

  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      // the age of the oldest request still waiting; many short ones in a row are not "slow"
      const age = started.size ? Date.now() - Math.min(...[...started].map((r) => r.at)) : -1;
      const next = { busy: age >= BAR_AFTER_MS, slow: age >= SLOW_AFTER_MS, offline: !navigator.onLine };
      setState((old) => (old.busy === next.busy && old.slow === next.slow && old.offline === next.offline ? old : next));
      if (started.size && timer === undefined) timer = window.setInterval(update, 150);
      if (!started.size && timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
    listeners.add(update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      listeners.delete(update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.clearInterval(timer);
    };
  }, []);

  return state;
}
