// Offline play: network first for the page, cache first for hashed assets and map tiles.
const C = 'nodir-raja-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('nodir-raja') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const put = r => { if (r.ok) { const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)); } return r; };
  e.respondWith(u.pathname.includes('/assets/') ? caches.match(e.request).then(h => h || fetch(e.request).then(put)) : fetch(e.request).then(put).catch(() => caches.match(e.request)));
});
