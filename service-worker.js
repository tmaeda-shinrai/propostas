/* service-worker.js — cache offline do app shell.
 * Importante: só intercepta requisições do MESMO domínio (o app estático).
 * As chamadas ao Supabase (outro domínio) passam direto pela rede, sem cache. */
const CACHE = 'propostas-v1';
const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/config.js',
  './js/supabaseClient.js',
  './js/api.js',
  './js/app.js',
  './js/auth.js',
  './manifest.webmanifest',
  './vendor/supabase.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // Só cuidamos de recursos do próprio app; deixa o Supabase (cross-origin) passar direto.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegações: network-first com fallback ao cache (offline).
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }

  // Demais recursos do app: cache-first, atualizando em segundo plano.
  event.respondWith(
    caches.match(request).then(cached => {
      const fetchPromise = fetch(request).then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(request, copy));
        }
        return resp;
      }).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
