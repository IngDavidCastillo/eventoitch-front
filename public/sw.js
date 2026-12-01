// Service worker minimo para que el front se pueda instalar como app (PWA).
// No guarda en cache las peticiones a los microservicios: todo va siempre a la red,
// asi nunca se ven datos viejos. Solo si no hay internet al abrir una pagina muestra un aviso.
const AVISO = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EventoITCH</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;font-family:system-ui;background:#1b396a;color:#fff;text-align:center;padding:24px">
<div><h1 style="font-size:22px">Sin conexión</h1><p>EventoITCH necesita internet. Revisa tu conexión y vuelve a intentar.</p>
<button onclick="location.reload()" style="margin-top:12px;padding:10px 20px;border:0;border-radius:10px;background:#d4af37;color:#1b396a;font-weight:700">Reintentar</button></div></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return; // lo demas (APIs, imagenes, JS) lo maneja el navegador normal
  e.respondWith(
    fetch(e.request).catch(() => new Response(AVISO, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })),
  );
});
