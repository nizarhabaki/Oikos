/* Oikos 2.1.0 service worker: opens the app offline and makes it installable.
   The page loads from the network first, so updates arrive as soon as you are online;
   when there is no network, the last copy kept here opens instead. Nothing else is fetched,
   and your data never passes through here: it stays in the app's own storage. */
const CACHE = 'oikos-2.1.0';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png?v=2.1.0', './icon-512.png?v=2.1.0', './icon-maskable-512.png?v=2.1.0'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('oikos-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const net = fetch(req, { cache: 'no-cache' }).then(res => {
        if (res.ok) { const copy = res.clone(); cache.put('./index.html', copy); }
        return res;
      });
      const late = new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000));
      try { return await Promise.race([net, late]); }
      catch (err) { return (await cache.match('./index.html')) || (await cache.match('./')) || net; }
    })());
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
