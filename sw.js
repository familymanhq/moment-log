// Caches the app itself so it opens with no signal. Moments are never cached here.
// Bump VERSION on every deploy (deploy.ps1 does it).
const VERSION = 'ml-20261216132422';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/about.js', 'js/ui.js', 'js/format.js', 'js/feelings.js', 'js/store.js', 'js/insights.js', 'js/export.js',
  'js/storage/github.js',
  'js/views/capture.js', 'js/views/reflect.js', 'js/views/editor.js', 'js/views/feeling-picker.js',
  'js/views/setup.js', 'js/views/past.js', 'js/views/moment.js', 'js/views/patterns.js',
  'js/views/settings.js', 'js/views/dig.js', 'js/views/landing.js',
  'fonts/source-sans-3-latin-400-normal.woff2', 'fonts/source-sans-3-latin-600-normal.woff2',
  'fonts/literata-latin-400-normal.woff2', 'fonts/literata-latin-400-italic.woff2',
  'fonts/LICENSE-literata.txt', 'fonts/LICENSE-source-sans-3.txt',
  'LICENSE',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ml-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return; // GitHub calls go straight out
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true })
      .then((hit) => hit || fetch(event.request)),
  );
});
