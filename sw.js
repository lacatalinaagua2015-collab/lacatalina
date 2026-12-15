// ── La Catalina · Service Worker ─────────────────────────────────────────────
// Cache offline + notificaciones push.
const CACHE = 'lc-v244';
const ASSETS = [
  'https://unpkg.com/react@18/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@7.26.4/babel.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.all(ASSETS.map(u => c.add(u).catch(() => {})))
    )
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;

  // CRÍTICO: nunca interceptar Firebase/Firestore/Google — son conexiones
  // en vivo (streaming/long-polling), no archivos para cachear. Meterse acá
  // rompía la conexión con la base de datos (por eso Firestore empezó a
  // rechazar pedidos como si hubiera exceso de cuota: en realidad eran
  // pedidos duplicados por el error de más abajo).
  if (
    url.includes('googleapis.com') ||
    url.includes('gstatic.com') ||
    url.includes('firebaseio.com') ||
    url.includes('firebase.com') ||
    url.includes('firestore.googleapis') ||
    url.includes('securetoken.googleapis')
  ) return; // lo maneja el navegador directo, sin pasar por acá

  // El documento HTML (index.html) es el que dice qué versión de cada
  // js/*.js hay que pedir. Si a ESE lo servimos desde caché primero,
  // un cambio recién subido tarda una recarga de más en aparecer —
  // por eso, sólo para la navegación, va SIEMPRE primero a la red.
  const esNavegacion = e.request.mode === 'navigate' || (e.request.headers.get('accept') || '').includes('text/html');
  if (esNavegacion) {
    e.respondWith(
      fetch(e.request).then(res => {
        // Clonar ACÁ, antes de devolver la respuesta — si se clona adentro
        // de un .then() posterior, el body ya puede estar consumido y
        // revienta con "Response body is already used".
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // El código propio del repo (index.html ya lo cubre arriba; acá van los
  // js/*.js) cambia seguido — si se sirve cache-primero como el resto, un
  // cambio recién subido a GitHub tarda DOS recargas en aparecer (la 1ra
  // refresca el caché en segundo plano, recién la 2da lo muestra). Para
  // los archivos propios del sitio (mismo origen) va SIEMPRE primero a la
  // red, igual que la navegación — así un cambio se ve en la primera
  // recarga. Los assets de CDN (React, Babel, etc., en ASSETS arriba) SÍ
  // siguen cache-primero: no cambian nunca y así ahorran datos/son rápidos.
  const esPropio = url.startsWith(self.location.origin);
  if (esPropio) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      const net = fetch(e.request).then(res => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
// ── Notificaciones ──────────────────────────────────────────────────────────
// 2026-12-15: el aviso llegaba mostrando sólo "🚚 La Catalina" y sin texto.
// Causa: el enviador (scripts/enviar-notif.js) manda un mensaje de datos de
// Firebase Cloud Messaging, y FCM NO entrega {title, body} sueltos: los mete
// adentro de un sobre → {"data": {title, body, ...}, "from": "...",
// "fcmMessageId": "..."}. Este handler leía data.title en el nivel de arriba,
// no lo encontraba y caía siempre al título de respaldo. Ahora se desenvuelve
// el sobre (y se acepta también el formato "notification" o el plano viejo).
//
// "abrir" dice a qué pantalla lleva el aviso al tocarlo (ver abrirDesdeAvisoLC
// en js/14-app.js): agenda | transferencias | vehiculo | planilla:<Día>.
function leerAvisoLC(e) {
  let raw = {};
  try {
    raw = e.data ? e.data.json() : {};
  } catch (err) {
    try { raw = { body: e.data ? e.data.text() : '' }; } catch (_) {}
  }
  const d = (raw && typeof raw.data === 'object' && raw.data) || {};
  const n = (raw && typeof raw.notification === 'object' && raw.notification) || {};
  const val = k => d[k] != null && d[k] !== '' ? d[k] : (n[k] != null && n[k] !== '' ? n[k] : raw[k]);
  return {
    title: val('title'),
    body: val('body'),
    tag: val('tag'),
    abrir: val('abrir'),
    requireInteraction: val('requireInteraction'),
  };
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const abrir = (e.notification.data && e.notification.data.abrir) || '';
  const url = new URL('./', self.registration.scope);
  if (abrir) url.searchParams.set('abrir', abrir);
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cls => {
      // App ya abierta: se le avisa a qué pantalla ir y se la trae al frente.
      for (const c of cls) {
        if (c.url && c.url.startsWith(self.registration.scope) && 'focus' in c) {
          if (abrir) c.postMessage({ tipo: 'lc-abrir', abrir });
          return c.focus();
        }
      }
      // App cerrada: se abre directo con ?abrir=… (la app lo lee al arrancar).
      if (clients.openWindow) return clients.openWindow(url.href);
    })
  );
});
self.addEventListener('push', e => {
  // Todo adentro de waitUntil: si el parseo o el showNotification fallan,
  // igual queda una promesa que el navegador puede esperar (nunca se pierde
  // el evento en silencio).
  e.waitUntil((async () => {
    const a = leerAvisoLC(e);
    const title = a.title || '🚚 La Catalina';
    const opts = {
      body: a.body || 'Tocá para ver el aviso.',
      icon: './icons/icon-192.png',
      // Ícono chico de la barra de estado (Android lo pinta de un solo color:
      // tiene que ser una silueta blanca sobre transparente; si falta, Android
      // pone una campanita genérica).
      badge: './icons/badge-96.png',
      tag: a.tag || 'reparto',
      // FCM manda todos los valores como string — por eso se compara también
      // contra la palabra 'false', no solo el booleano.
      requireInteraction: a.requireInteraction !== false && a.requireInteraction !== 'false',
      data: { abrir: a.abrir || '' },
    };
    try {
      await self.registration.showNotification(title, opts);
    } catch (err) {
      try { await self.registration.showNotification(title, { body: opts.body, data: opts.data }); } catch (_) {}
    }
  })());
});
