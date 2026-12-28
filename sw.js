// Dibs notifications. It only shows reminders and opens the app when one is tapped.
// It never stores pages, so updates to the site always come straight through.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// the app tells us this person's own address, so tapping a reminder opens their list
self.addEventListener('message', e => {
  if (e.data && 'unread' in e.data) e.waitUntil(caches.open('dibs').then(c => c.put('unread', new Response(String(e.data.unread)))));
  if (e.data && e.data.url) e.waitUntil(caches.open('dibs').then(c => c.put('my-url', new Response(e.data.url))));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch {}
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'Dibs', {
      body: d.body || '', icon: 'icon.png', tag: d.tag || undefined, data: { go: d.go || {} },
    });
    // a new message adds one to the red number on the Dibs icon
    if (d.go && (d.go.history || d.go.item)) try {
      const c = await caches.open('dibs'), had = await c.match('unread');
      const n = (had ? Number(await had.text()) || 0 : 0) + 1;
      await c.put('unread', new Response(String(n)));
      await self.navigator.setAppBadge?.(n);
    } catch {}
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || {};
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open.length) { await open[0].focus(); open[0].postMessage({ go }); return; }
    const saved = await (await caches.open('dibs')).match('my-url');
    const u = new URL(saved ? await saved.text() : './', self.registration.scope);
    u.searchParams.set('go', JSON.stringify(go));
    await self.clients.openWindow(u.href);
  })());
});
