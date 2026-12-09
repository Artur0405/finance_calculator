const prefix = 'finance-shell-' + self.registration.scope + '-';
const cacheName = prefix + '1';
const files = ['./','./index.html','./styles.css','./js/app.mjs','./js/finance.mjs','./js/storage.mjs','./manifest.webmanifest','./icons/180.png','./icons/192.png','./icons/512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const hit = await cache.match(event.request.mode === 'navigate' ? './index.html' : event.request);
    return hit || fetch(event.request);
  }));
});
