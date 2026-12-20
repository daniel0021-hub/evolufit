// Evolufit: deixa o app abrir rápido e funcionar sem internet (as telas).
// Os dados vêm do Supabase; a cópia para usar sem internet fica no aparelho (src/offline.js), não neste cache.
const CACHE = 'evolufit-v10';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/favicon.png', '/logo-mark.png', '/logo-word.png'];

// Na instalação, guarda também os arquivos do app (JS e CSS) para abrir sem internet já na próxima vez.
async function precache() {
  const c = await caches.open(CACHE);
  await c.addAll(SHELL);
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    const assets = [...new Set(html.match(/\/assets\/[^"']+/g) || [])];
    await c.addAll(assets);
  } catch { /* sem internet na instalação: guarda depois, conforme usa */ }
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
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
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/exercicios/') || (url.pathname !== '/' && SHELL.includes(url.pathname))) {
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

// Lembrete de treino e fim do descanso: mostra a notificação enviada pelo servidor.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Evolufit', {
      body: d.body || 'Hora de treinar.',
      icon: '/icon-192.png',
      badge: '/favicon.png',
      tag: d.tag || 'evolufit-lembrete',
      renotify: !!d.tag,
      vibrate: d.tag ? [400, 150, 400, 150, 400] : undefined,
      data: { url: d.url },
    })
  );
});

// Tocar na notificação abre o app (ou traz para frente se já estiver aberto).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url;
  const target = new URL(url || '/app', self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && 'focus' in c) {
          if (url) c.navigate?.(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
