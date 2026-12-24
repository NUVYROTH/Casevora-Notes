/* 有網路時先抓最新版，沒網路才用存起來的版本。只處理自己的快取，不碰同網域其他網站 */
const PRE = 'casevora-notes-', V = PRE + 'v75';
const CORE = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', ...['look', 'util', 'schema', 'db', 'files', 'editor', 'export', 'backup', 'ai', 'cloud', 'record', 'trade', 'market', 'guide', 'pages', 'stats', 'docexp', 'quick', 'app'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V);
    try { const res = await fetch(r, { cache: 'no-cache' }); if (res.ok) c.put(r, res.clone()); return res; }
    catch (err) { return await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  })());
});
