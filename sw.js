// Aethelgard Service Worker — Network-First for instant update testing on Google Pixel 10 Pro
const CACHE_NAME = 'aethelgard-v5.5';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './src/main.js',
  './src/engine/renderer.js',
  './src/engine/audio.js',
  './src/engine/gltfManager.js',
  './src/world/terrain.js',
  './src/world/structures.js',
  './src/combat/viewmodel.js',
  './src/combat/magic.js',
  './src/entities/enemies.js',
  './src/entities/interactables.js',
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first strategy: always fetches newest updates when online, falls back to cache offline
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
