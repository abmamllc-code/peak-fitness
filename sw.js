/* PEAK Fitness service worker — caches the app shell for offline use. */
const CACHE = 'peakfit-v34';
const SHELL = [
  './', './index.html', './styles.css?v=peakfit-v34', './app.js?v=peakfit-v34', './manifest.webmanifest',
  './assets/icon.svg', './assets/icon-180.png', './assets/icon-192.png', './assets/icon-256.png', './assets/icon-512.png',
  './assets/icon-maskable-512.png', './assets/fonts/roboto-latin.woff2',
  './assets/meals/chicken-potatoes.jpg', './assets/meals/snack-yogurt.jpg', './assets/meals/bananas-dates.jpg',
  './assets/meals/potatoes.jpg', './assets/meals/dinner-mince.jpg'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => {
    // First install has no active worker, so the home-screen app works immediately.
    // An update stays waiting until the in-app button posts SKIP_WAITING.
    if (!self.registration.active) return self.skipWaiting();
  }));
});
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // sync.json turns cloud sync on after deploy. It must not stick in the app cache.
  if (url.pathname.endsWith('/sync.json')) {
    e.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }
  const shell = req.mode === 'navigate' || /\/(index\.html|app\.js|styles\.css|sw\.js)$/.test(url.pathname);
  // The app shell is network-first so an updated home-screen app cannot keep yesterday's HTML or script.
  // Query strings stay part of the cache key. Other files stay stale-while-revalidate.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const fresh = fetch(req, shell ? { cache: 'reload' } : undefined).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (shell) {
      const res = await fresh;
      return res || (await cache.match(req)) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
    const hit = await cache.match(req);
    if (hit) { e.waitUntil(fresh); return hit; }
    const res = await fresh;
    return res || Response.error();
  }));
});
