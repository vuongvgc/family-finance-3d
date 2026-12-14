/* Push Notification & Click Handler imported by VitePWA Workbox Service Worker */

self.addEventListener('push', (event) => {
  let payload = {
    title: '💸 Nhắc ghi chi tiêu',
    body: 'Hôm nay chưa thấy ghi chi tiêu nào! Chạm để ghi nhanh trong 5 giây.',
    url: '/?quick=1',
    tag: 'daily-expense-reminder',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      tag: payload.tag || 'daily-expense-reminder',
      renotify: true,
      data: { url: payload.url || '/?quick=1' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/?quick=1';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
