const CACHE = 'vp3d-next-m6-v1';
const SHELL = ['./', './index.html', './lite.html', './dashboard.html', './styles.css', './manifest.webmanifest', './assets/icon.svg', './assets/avatars/manifest.json'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || u.pathname.includes('/public/office') || u.searchParams.has('k')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const net = fetch(req).then((r) => {
      if (r && r.ok && r.type === 'basic') cache.put(req, r.clone()).catch(() => {});
      return r;
    }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const fresh = await net;
    return fresh || (req.mode === 'navigate' ? (await cache.match('./index.html')) : null) || Response.error();
  })());
});
