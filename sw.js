// 69 — service worker: offline app shell, cached map tiles, push notifications
const SHELL = 't69-shell-v8', CDN = 't69-cdn-v1', TILES = 't69-tiles-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![SHELL, CDN, TILES].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

let puts = 0;
async function trim(cache, max) {
  if (++puts % 100) return;
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {            // the app itself: network first, cache when offline
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(SHELL).then(c => c.put(req, cp)); return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (/(^|\.)cdn\.jsdelivr\.net$|^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {   // libraries & fonts
    e.respondWith(caches.open(CDN).then(async c => {
      const hit = await c.match(req, { ignoreVary: true });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (/(^|\.)tiles\.openfreemap\.org$|^tiles\.opensnowmap\.org$/.test(u.hostname)) {
    if (/\.json$|^\/styles\/|^\/planet/.test(u.pathname)) {                                  // map descriptions: fresh when online
      e.respondWith(caches.open(TILES).then(c => fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })
        .catch(() => c.match(req).then(r => r || new Response('', { status: 504 })))));
      return;
    }
    e.respondWith(caches.open(TILES).then(async c => {                                         // tiles, fonts, icons: cache first
      const hit = await c.match(req); if (hit) return hit;
      try { const r = await fetch(req); if (r.ok) { c.put(req, r.clone()); trim(c, 8000); } return r; }
      catch { return new Response('', { status: 504 }); }
    }));
  }
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || '69', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'he', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('navigate' in w) return w.navigate(url).then(x => (x || w).focus());
    return clients.openWindow(url);
  }));
});
