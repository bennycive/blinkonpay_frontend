// Turns push notifications on and off for this browser.
import { api } from './api';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const bytesOf = (base64url: string) => {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

const current = async () => {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return (await registration?.pushManager.getSubscription()) ?? null;
};

export interface PushState { available: boolean; on: boolean; publicKey: string | null }

export async function pushState(): Promise<PushState> {
  const server = await api<{ available: boolean; public_key: string | null }>('/me/push');
  const on = server.available && pushSupported() && Notification.permission === 'granted' && (await current()) !== null;
  return { available: server.available, on, publicKey: server.public_key };
}

export async function enablePush(publicKey: string) {
  // asked only after the person presses the button
  if (await Notification.requestPermission() !== 'granted') {
    throw new Error('Notifications are blocked. Allow them for this site in your browser settings.');
  }
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  // an old subscription made with other keys would not work
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesOf(publicKey) });
  const { endpoint, keys } = subscription.toJSON();
  await api('/me/push', 'POST', { endpoint, p256dh: keys!.p256dh, auth: keys!.auth });
}

/** Also used at sign-out, so the next person at this browser gets nothing of yours. */
export async function disablePush() {
  if (!pushSupported()) return;
  const subscription = await current();
  if (!subscription) return;
  await api('/me/push/remove', 'POST', { endpoint: subscription.endpoint }).catch(() => undefined);
  await subscription.unsubscribe();
}
