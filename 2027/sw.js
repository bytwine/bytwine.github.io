const CACHE = '2027-v2';
const PLIKI = ['/2027/', '/2027/index.html', '/2027/manifest.webmanifest', '/2027/icon-192.png', '/2027/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PLIKI)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((klucze) => Promise.all(klucze.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Logowanie, Supabase i trener Gemini zawsze idą po sieci, nigdy z cache.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/2027/')) return;
  event.respondWith(
    fetch(event.request)
      .then((odpowiedz) => {
        const kopia = odpowiedz.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, kopia));
        return odpowiedz;
      })
      .catch(() => caches.match(event.request).then((zapisana) => zapisana || caches.match('/2027/index.html')))
  );
});
