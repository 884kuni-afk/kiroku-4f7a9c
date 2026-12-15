// Change VERSION whenever any file changes, so phones pick up the new copy.
const VERSION = 'kiroku-v2';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/db.js', 'js/store.js', 'js/lock.js',
  ...['dates', 'money', 'stats', 'reminders', 'validate', 'backup', 'ics'].map((n) => `js/logic/${n}.js`),
  ...['app', 'dom', 'share', 'lockscreen', 'home', 'calendar', 'record', 'customers', 'customer', 'summary', 'settings'].map((n) => `js/ui/${n}.js`)];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(e.request)));
});
