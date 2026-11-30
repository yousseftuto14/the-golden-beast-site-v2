/* Service worker de The Golden Beast : installation iPhone/Android et mode hors ligne. */
importScripts('./sw-icons.js');
/* Toutes les ressources sont relatives à la base du site dédié : aucun
   chemin absolu de l'ancien dossier, quel que soit le préfixe d'hébergement. */
const CACHE = 'goldenbeast-v2.3.9-b120';
const BASE = self.location.pathname.replace(/[^/]*$/, '');
const SHELL = [
  './',
  'index.html',
  'css/app.css',
  'js/app.js',
  'js/data.js',
  'js/engine.js',
  'js/french.js',
  'js/icons.js',
  'js/annotate.js',
  'js/sounds.js',
  'sw-icons.js',
  'assets/youssef_avatar.png',
  'travail.html',
  'travail_live.json',
  'manifest.webmanifest',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'version.json'
].concat(ICON_SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Les états serveur (maintenance, version, santé) ne doivent jamais être
  // servis depuis le cache : ils changent sans changement d'asset.
  if (url.pathname.startsWith('/api/') || url.pathname === '/health') return;
  // Images de cartes : cache d'abord (économie de forfait 4G). Une fois
  // téléchargées, elles sont intégrées à l'application et ne se rechargent plus.
  if (url.pathname.indexOf(BASE + 'assets/cards/') === 0) {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const hit = await cache.match(event.request);
        if (hit) return hit;
        const response = await fetch(event.request);
        if (response && response.status === 200) cache.put(event.request, response.clone());
        return response;
      }).catch(() => caches.match(event.request))
    );
    return;
  }
  // Réseau prioritaire pour TOUT le reste : aucun écran ni fichier périmé ne doit
  // rester affiché sur le téléphone ou le PC. Le cache sert uniquement hors ligne.
  event.respondWith(
    fetch(event.request).then(response => {
      if (response && response.status === 200) {
        const copy = response.clone();
        caches.open(CACHE).then(c => c.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request))
  );
});
