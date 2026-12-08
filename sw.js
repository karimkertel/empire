// يعمل بلا إنترنت: كل ملفات التطبيق محفوظة في الهاتف. لا بيانات شخصية هنا.
const V = 'empire-v1.10.0';
const FILES = ['./', './index.html', './styles.css', './manifest.webmanifest', './js/app.js', './js/model.js', './js/plan.js', './js/draw.js', './js/crypto.js', './js/store.js', './js/prayer.js', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); return res;
  }).catch(() => caches.match('./index.html'))));
});
