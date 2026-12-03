// Shows BlinqOn Pay push notifications, also while the website is closed. It caches nothing.
self.addEventListener('push', (event) => {
  let message = {};
  try { message = event.data?.json() ?? {}; } catch { /* not our format */ }
  event.waitUntil(self.registration.showNotification(String(message.title || 'BlinqOn Pay'), {
    body: String(message.body || ''),
    icon: '/favicon.svg',
    data: { url: String(message.url || '/app') },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // only ever a page of this website
  const wanted = new URL(event.notification.data?.url || '/app', self.location.origin);
  const url = wanted.origin === self.location.origin ? wanted.href : new URL('/app', self.location.origin).href;
  event.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' })).find((c) => c.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  })());
});
