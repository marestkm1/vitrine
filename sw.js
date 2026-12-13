// Service worker : application installable + ouverture rapide même en 2G.
// - Pages (index.html, boot.js) : toujours la dernière version depuis le réseau, copie de secours hors ligne.
// - Fichiers de l'application (shop-xxxx.js/.css, noms uniques à chaque version) et
//   bibliothèque Firebase : gardés sur le téléphone (ne se re-téléchargent pas à chaque visite).
// - Photos produits : gardées sur le téléphone (taille limitée), mises à jour en arrière-plan.
const V = 'v3'
const APP = 'app-' + V, IMG = 'img-' + V, PAGES = 'pages-' + V
const MAX_IMG = 250

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![APP, IMG, PAGES].includes(k)) await caches.delete(k)
  await self.clients.claim()
})()))

async function trim(name, max) {
  const c = await caches.open(name); const keys = await c.keys()
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i])
}
async function cacheFirst(req, name) {
  const c = await caches.open(name)
  const hit = await c.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone())
  return res
}
async function staleWhileRevalidate(req, name, max) {
  const c = await caches.open(name)
  const hit = await c.match(req)
  const net = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) { c.put(req, res.clone()); if (max) trim(name, max) } return res }).catch(() => hit)
  return hit || net
}
async function networkFirst(req, name) {
  const c = await caches.open(name)
  try { const res = await fetch(req); if (res && res.ok) c.put(req, res.clone()); return res } catch {
    const hit = await c.match(req, { ignoreSearch: true })
    if (hit) return hit
    return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;text-align:center;padding:40px">Pas de connexion internet. Réessayez dans un instant.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  if (req.destination === 'image' && req.mode === 'cors') return // images lues par les vidéos/affiches : jamais de copie opaque
  const url = new URL(req.url)
  if (req.mode === 'navigate') return e.respondWith(networkFirst(req, PAGES))
  // Firestore / authentification : jamais mis en cache ici (Firebase gère son propre cache)
  if (/firestore\.googleapis\.com|identitytoolkit|securetoken|googleapis\.com\/identity/.test(url.host + url.pathname)) return
  if (url.host === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) return e.respondWith(cacheFirst(req, APP))
  if (url.origin === self.location.origin) {
    if (/\/shop-[\w-]+\.(js|css)$/.test(url.pathname)) return e.respondWith(cacheFirst(req, APP))
    if (/\/(boot\.js|index\.html)$/.test(url.pathname)) return e.respondWith(networkFirst(req, PAGES))
    if (/\.(png|jpg|jpeg|webp|svg)$/.test(url.pathname)) return e.respondWith(staleWhileRevalidate(req, IMG, MAX_IMG))
    return
  }
  if (req.destination === 'image' && /images\.unsplash\.com|wsrv\.nl|i\.ytimg\.com|maxteam\.info/.test(url.host)) return e.respondWith(staleWhileRevalidate(req, IMG, MAX_IMG))
})
