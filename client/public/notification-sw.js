/* global self */
// Service worker for bite notifications only: no fetch handler, no cache.
// Android Chrome shows notifications only through a service worker.

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const client = clients.find((c) => 'focus' in c);
        if (client) return client.focus();
        return self.clients.openWindow('/');
      }),
  );
});
