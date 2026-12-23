// service worker: offline app shell, cached map tiles, push notifications
const SHELL = 't69-shell-v11', LIB = 't69-lib-v1', TILES = 't69-tiles-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png'];
const LIBS = ['heebo.css', 'heebo-hebrew.woff2', 'heebo-latin.woff2', 'preact-htm-3.1.1.js', 'supabase-2.120.0.js', 'maplibre-5.24.2.js', 'maplibre-5.24.2.css', 'rtl-text-0.3.0.js'].map(f => './lib/' + f);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL); await shell.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
    const lib = await caches.open(LIB); for (const f of LIBS) if (!await lib.match(f)) await lib.add(f);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, LIB, TILES].includes(k)) await caches.delete(k);
    const lib = await caches.open(LIB), keep = LIBS.map(f => new URL(f, self.registration.scope).href);   // drop libraries of older versions
    for (const r of await lib.keys()) if (/-\d+\.\d+\.\d+\.(js|css)$/.test(r.url) && !keep.includes(r.url)) await lib.delete(r);
    await self.clients.claim();
  })());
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
  if (u.origin === location.origin && u.pathname.startsWith(new URL('lib/', self.registration.scope).pathname)) {   // libraries: the version is in the file name
    e.respondWith(caches.open(LIB).then(async c => { const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }));
    return;
  }
  if (u.origin === location.origin) {            // the app itself: network first, cache when offline. Addresses are stored without ?k= / ?join=
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(SHELL).then(c => c.put(u.origin + u.pathname, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (/(^|\.)tiles\.openfreemap\.org$|^tiles\.opensnowmap\.org$/.test(u.hostname)) {
    if (/\.json$|^\/styles\/|^\/planet/.test(u.pathname)) {   // map descriptions: fresh when online
      e.respondWith(caches.open(TILES).then(c => fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })
        .catch(() => c.match(req).then(r => r || new Response('', { status: 504 })))));
      return;
    }
    e.respondWith(caches.open(TILES).then(async c => {   // tiles, fonts, icons: cache first
      const hit = await c.match(req); if (hit) return hit;
      try { const r = await fetch(req); if (r.ok) { c.put(req, r.clone()); trim(c, 8000); } return r; }
      catch { return new Response('', { status: 504 }); }
    }));
  }
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'פטיש בשלג', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'he', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = new URL(e.notification.data?.url || './', self.registration.scope);
  if (!url.href.startsWith(self.registration.scope)) url = new URL(self.registration.scope);   // a notification can only open this app
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('navigate' in w) return w.navigate(url.href).then(x => (x || w).focus());
    return clients.openWindow(url.href);
  }));
});
