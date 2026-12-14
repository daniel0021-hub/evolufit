// Evolufit: deixa o app abrir rápido e funcionar sem internet (as telas).
// Os dados continuam vindo do Supabase; nada de dados do usuário fica neste cache.
const CACHE = 'evolufit-v2';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/favicon.png', '/logo-mark.png', '/logo-word.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase e fontes: sempre pela rede

  // Páginas: tenta a rede, e sem internet abre a última versão guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Arquivos do app (têm nome com hash): cache primeiro.
  if (url.pathname.startsWith('/assets/') || (url.pathname !== '/' && SHELL.includes(url.pathname))) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});
