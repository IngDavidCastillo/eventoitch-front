// Service worker de EventoITCH (PWA). Sirve para dos cosas: que la web se pueda INSTALAR en el cel
// y que cargue aunque el wifi de la escuela ande lento o se caiga un momento.
//
// Estrategia: "red primero, cache de respaldo". Si hay internet se usa SIEMPRE la version fresca
// (y se guarda una copia); si no hay, se devuelve lo ultimo que se guardo. Asi nunca queda pegado
// en una version vieja cuando si hay conexion (ese es el error clasico de cachear a lo bruto).
// No toca las llamadas a las APIs de los micros (son de otro origen) ni los POST/PATCH: esos van directo a la red.
const CACHE = 'eventoitch-v1';

self.addEventListener('install', () => {
  self.skipWaiting(); // la version nueva entra en cuanto se instala
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n))); // limpia versiones viejas
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // Solo GET del mismo origen (los archivos de la web). Las APIs (otro origen) y POST/PATCH pasan directo.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith(
    (async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia)); // guarda una copia para cuando no haya red
        }
        return res;
      } catch {
        const cache = await caches.open(CACHE);
        const guardado = await cache.match(req);
        if (guardado) return guardado;
        if (req.mode === 'navigate') {
          const raiz = await cache.match('/'); // SPA: cualquier ruta cae en index.html
          if (raiz) return raiz;
        }
        throw new Error('sin conexion y sin copia guardada');
      }
    })(),
  );
});
