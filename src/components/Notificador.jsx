// Avisos flotantes (toasts) con la libreria Sileo. Salen arriba a la izquierda, debajo de la barra de arriba,
// para que se vean aunque la pagina este recorrida hacia abajo.
// <Notificador /> va una sola vez en main.jsx; para mostrar uno se llama a avisar({ tipo, texto }).
import { useEffect, useState } from 'react';
import { Toaster, sileo } from 'sileo';
import 'sileo/styles.css';

// tipo de la app → funcion de Sileo y titulo corto
const TIPOS = {
  exito: ['success', 'Listo'],
  error: ['error', 'No se pudo completar'],
  aviso: ['warning', 'Atención'],
  info: ['info', 'Aviso'],
};

// Un mismo mensaje (objeto) se muestra una sola vez, aunque React monte el componente dos veces (StrictMode)
const mostrados = new WeakSet();

export function avisar(mensaje) {
  if (!mensaje || mostrados.has(mensaje)) return;
  mostrados.add(mensaje);
  const [funcion, titulo] = TIPOS[mensaje.tipo] ?? TIPOS.info;
  // Los errores se quedan mas tiempo para que alcancen a leerse
  const duracion = mensaje.tipo === 'error' ? 9000 : 7000;
  sileo[funcion]({
    title: mensaje.titulo ?? titulo,
    description: mensaje.texto,
    duration: duracion,
    // Se abre enseguida y se queda abierto casi todo el tiempo (antes de irse Sileo lo encoge a una pildora)
    autopilot: { expand: 150, collapse: duracion - 1200 },
  });
}

// Sigue el tema de la app (data-tema="oscuro" en <html>), que puede ser distinto al del sistema
function useTemaApp() {
  const leer = () => (document.documentElement.dataset.tema === 'oscuro' ? 'dark' : 'light');
  const [tema, setTema] = useState(leer);
  useEffect(() => {
    const obs = new MutationObserver(() => setTema(leer()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    return () => obs.disconnect();
  }, []);
  return tema;
}

export default function Notificador() {
  const tema = useTemaApp();
  return <Toaster position="top-left" theme={tema} offset={{ top: 64, left: 0 }} />;
}
