// Service worker d'Apogée : fait fonctionner l'app hors-ligne.
// Pour publier une nouvelle version : changer le numéro ci-dessous (apogee-v2, v3...)
// et republier. Les anciens caches sont supprimés à l'activation.
const CACHE = 'apogee-v13';

// Tous les fichiers de l'app (chemins relatifs à ce fichier, donc valables sous /apogee/).
const FICHIERS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/fonts.css',
  './css/plan3d.css',
  './js/main.js',
  './js/db.js',
  './js/ui.js',
  './js/util.js',
  './js/version.js',
  './js/garde.js',
  './js/estimation.js',
  './js/frise.js',
  './js/prefs.js',
  './js/chiffrement.js',
  './js/restauration.js',
  './js/completion.js',
  './js/scan.js',
  './js/journal.js',
  './js/camera.js',
  './js/prix.js',
  './js/rangements.js',
  './js/modeles-caves.js',
  './js/statuts.js',
  './js/stats.js',
  './js/vue-plan.js',
  './js/vue-plan3d.js',
  './js/vue-rangement.js',
  './js/vue-stats.js',
  './js/vue-vins.js',
  './js/vue-historique.js',
  './js/nav.js',
  './js/vue-formulaire.js',
  './js/vue-fiche.js',
  './js/vue-reglages.js',
  './vendor/dexie.mjs',
  './vendor/three.module.min.js',
  './vendor/three.core.min.js',
  './vendor/OrbitControls.js',
  './vendor/three-LICENSE.txt',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apogee-logo.svg',
  './icons/apogee-logo-fond-sombre.svg',
  './fonts/inter-latin-400-normal.woff2',
  './fonts/inter-latin-500-normal.woff2',
  './fonts/inter-latin-600-normal.woff2',
  './fonts/inter-latin-ext-400-normal.woff2',
  './fonts/inter-latin-ext-500-normal.woff2',
  './fonts/inter-latin-ext-600-normal.woff2',
  './fonts/cormorant-garamond-latin-500-normal.woff2',
  './fonts/cormorant-garamond-latin-600-normal.woff2',
  './fonts/cormorant-garamond-latin-500-italic.woff2',
  './fonts/cormorant-garamond-latin-ext-500-normal.woff2',
  './fonts/cormorant-garamond-latin-ext-600-normal.woff2',
  './fonts/cormorant-garamond-latin-ext-500-italic.woff2'
];

// Installation : on met tous les fichiers en cache.
// On n'active PAS tout de suite la nouvelle version : l'app propose « Recharger ».
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))
    )
  );
});

// Activation : suppression des anciens caches.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Le bouton « Recharger » du bandeau demande l'activation de la nouvelle version.
self.addEventListener('message', (event) => {
  if (event.data === 'ACTIVER') self.skipWaiting();
});

// Cache d'abord, réseau en secours.
self.addEventListener('fetch', (event) => {
  const requete = event.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  // Les appels à l'API Anthropic (scan) ne passent jamais par le cache : on ne les intercepte pas.
  if (url.hostname === 'api.anthropic.com') return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(requete, { ignoreSearch: true }).then((reponse) => {
      if (reponse) return reponse;
      return fetch(requete).catch(() =>
        requete.mode === 'navigate' ? caches.match('./index.html') : Response.error()
      );
    })
  );
});
