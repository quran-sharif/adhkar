/* Adhkar web app: shell offline, audio cached the first time it is played. */
const SHELL = 'adhkar-shell-v1';
const MEDIA = 'adhkar-audio-v1';
const SHELL_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'netstate.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL && k !== MEDIA && k.startsWith('adhkar-')).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return;

  /* audio: keep it forever once fetched, never pull it up front.
     A media element asks with a Range header, the server answers 206, and the
     Cache API refuses to store a partial response - so ask for the whole file
     once under a plain GET key and keep that. */
  if (url.pathname.indexOf('/audio/') >= 0) {
    var key = new Request(url.origin + url.pathname);
    e.respondWith(
      caches.open(MEDIA).then((c) =>
        c.match(key).then((hit) => hit || fetch(key).then((res) => {
          if (res.ok && res.status === 200) c.put(key, res.clone()).catch(() => {});
          return res;
        }))
      )
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(SHELL).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('index.html'))
    )
  );
});
