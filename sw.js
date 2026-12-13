// Service worker minimal : rend la boutique installable comme une application.
// Aucun cache : chaque ouverture charge la dernière version du site depuis le réseau.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).catch(() => new Response('<meta charset="utf-8"><body style="font-family:sans-serif;text-align:center;padding:40px">Pas de connexion internet. Réessayez dans un instant.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
})
