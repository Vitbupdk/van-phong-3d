const CACHE = 'vp3d-next-m6-v4';
const SHELL = ['./', './index.html', './lite.html', './dashboard.html', './styles.css', './styles.css?v=m6d', './manifest.webmanifest', './assets/icon.svg', './assets/avatars/manifest.json'];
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
  if (u.origin !== self.location.origin || u.pathname.startsWith('/api/') || u.pathname.includes('/public/office') || u.searchParams.has('k')) return;
  const isShellDoc = req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/i.test(u.pathname) || u.pathname === '/';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req, isShellDoc ? { cache: 'no-cache' } : undefined).then((r) => {
      if (r && r.ok && r.type === 'basic') cache.put(req, r.clone()).catch(() => {});
      return r;
    }).catch(() => null);
    if (isShellDoc) {
      const fresh = await net;
      if (fresh) return fresh;
      const cached = await cache.match(req);
      return cached || (req.mode === 'navigate' ? (await cache.match('./index.html')) : null) || Response.error();
    }
    const cached = await cache.match(req);
    if (cached) { e.waitUntil(net); return cached; }
    const fresh = await net;
    return fresh || Response.error();
  })());
});
