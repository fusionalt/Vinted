/* Hors ligne et notifications. Réseau d'abord : une mise à jour arrive dès la prochaine ouverture. */
const prefix = 'fusiona-' + self.registration.scope + '-', cacheName = prefix + 'juga-10.1';
const files = ['./', 'index.html', 'manifest.json', 'css/base.css', 'css/pages.css', 'js/main.js',
  ...['actions', 'config', 'disk', 'look', 'model', 'router', 'store', 'util'].map(f => 'js/core/' + f + '.js'),
  ...['charts', 'icons', 'motion', 'rail', 'ui'].map(f => 'js/ui/' + f + '.js'),
  ...['article', 'auth', 'buy', 'home', 'money', 'parcels', 'planning', 'settings', 'stock', 'team'].map(f => 'js/pages/' + f + '.js'),
  ...['chat', 'demo', 'jugia', 'labels', 'moments', 'palette', 'push', 'retro', 'scan', 'studio', 'tools'].map(f => 'js/features/' + f + '.js'),
  'assets/juga-wordmark.png', 'assets/juga-wordmark-white.png', 'assets/favicon-32.png', 'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/studio-oak.webp', 'assets/studio-carpet.webp', 'vitrine.html'];
const shell = new Set(files.map(f => new URL(f, self.registration.scope).href));
const outside = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(f => new Request(new URL(f, self.registration.scope), { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const { request } = e; if (request.method !== 'GET') return;
  /* Bibliothèques et polices : leur adresse contient la version, la copie locale suffit. */
  if (outside.test(request.url)) return e.respondWith((async () => {
    const cache = await caches.open(cacheName), saved = await cache.match(request.url); if (saved) return saved;
    const res = await fetch(request); if (res.ok || res.type === 'opaque') cache.put(request.url, res.clone()); return res;
  })());
  const url = request.url.split(/[?#]/)[0]; if (!shell.has(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(cacheName), saved = await cache.match(url);
    const live = fetch(url, { cache: 'no-cache' }).then(async res => { if (res.ok) await cache.put(url, res.clone()); return res; });
    if (!saved) return live;
    /* Réseau trop lent : on affiche la copie au bout de 3 secondes, la mise à jour continue derrière. */
    e.waitUntil(live.catch(() => {}));
    return Promise.race([live.then(r => r.ok ? r : saved), new Promise(ok => setTimeout(() => ok(saved), 3000))]).catch(() => saved);
  })());
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Juga', { body: d.body || '', icon: 'assets/icon-192.png', tag: d.tag || 'juga', renotify: true, data: { url: d.url || './#colis' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const to = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.url.startsWith(self.registration.scope) && !c.url.includes('vitrine')) { await c.focus(); c.postMessage({ juga: 'go', page: /#colis/.test(to) ? 'colis' : 'accueil' }); return; }
    await self.clients.openWindow(to);
  })());
});
