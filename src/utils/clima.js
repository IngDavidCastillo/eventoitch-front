// Textos e iconos del clima (ms-clima). Los usan la vista de Clima y la tarjeta del panel.
import { hoyIso } from './fechas';

// Ciudad por defecto para pedir el pronostico (formato de OpenWeather: "Ciudad,PAIS")
export const CIUDAD_CAMPUS = 'Chilpancingo,MX';
// Punto exacto del campus (ITCH, Chilpancingo, Gro.) para el clima actual: mas preciso que buscar por nombre
export const COORDENADAS_CAMPUS = { lat: 17.5373, lon: -99.5223 };

// Estados con los que ya no tiene caso pedir pronostico
const CERRADOS = ['CANCELADO', 'FINALIZADO'];

/** Eventos de hoy en adelante, con fecha, ordenados por fecha y hora. */
export function eventosProximos(eventos = []) {
  const hoy = hoyIso();
  return eventos
    .filter((e) => e.fecha && (e.fechaFin ?? e.fecha) >= hoy && !CERRADOS.includes(e.estado))
    .sort((a, b) => `${a.fecha} ${a.horaInicio ?? ''}`.localeCompare(`${b.fecha} ${b.horaInicio ?? ''}`));
}

/** El registro trae pronostico de verdad (si no, condicionClimatica es el motivo: "aun no disponible", etc.). */
export const tienePronostico = (c) => c != null && c.temperatura != null;

/** Icono de Material Symbols segun la descripcion en espanol de OpenWeather. */
export function iconoClima(c) {
  if (!tienePronostico(c)) return 'cloud_off';
  const d = (c.condicionClimatica ?? '').toLowerCase();
  if (/tormenta/.test(d)) return 'thunderstorm';
  if (/nieve|aguanieve/.test(d)) return 'weather_snowy';
  if (/lluvia|llovizna|chubasco/.test(d)) return 'rainy';
  if (/niebla|bruma|neblina|humo|calima/.test(d)) return 'foggy';
  if (/nubes dispersas|algo de nubes|pocas nubes/.test(d)) return 'partly_cloudy_day';
  if (/nub/.test(d)) return 'cloud';
  return 'sunny';
}

export const grados = (v) => (v == null ? '—' : `${Math.round(v)}°C`);
export const pct = (v) => (v == null ? '—' : `${Math.round(v * 10) / 10}%`);
export const ms = (v) => (v == null ? '—' : `${Math.round(v * 10) / 10} m/s`);
export const kmh = (v) => (v == null ? '' : `${Math.round(v * 3.6)} km/h`);
export const primeraMayuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

// Las fechas de ms-clima llegan sin zona ("2026-12-05T10:00:00") y ya estan en hora de la CDMX
export function fechaHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Mensaje claro segun lo que responda el servicio de clima. */
export function mensajeClima(err, accion = 'consultar el clima') {
  if (err?.status === 0) return 'El servicio de clima no responde. Revisa que ms-clima esté encendido.';
  if (err?.status === 403) return 'Tu rol no puede hacer esta acción.';
  if (/weather\.api\.key|WEATHER_API_KEY/.test(err?.message ?? '')) return 'Falta configurar la llave de OpenWeather en ms-clima.';
  if (/city not found|404 Not Found/i.test(err?.message ?? '')) return 'OpenWeather no encontró esa ciudad. Prueba con el formato "Ciudad,MX".';
  return err?.message && !/^Error \d+$/.test(err.message) ? err.message : `No se pudo ${accion}. Inténtalo de nuevo.`;
}
