/* MOYENPLUS — fonctionnement hors connexion */
const CACHE = 'moyenplus-v1.1.0';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'logo.png', 'logo-mark.png', 'xlsx.full.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  // réseau d'abord pour l'appli (mises à jour), cache si hors ligne
  e.respondWith(fetch(e.request).then(r => { if (r.ok && (u.origin === location.origin || u.host.includes('cdnjs'))) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
