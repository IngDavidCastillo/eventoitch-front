// Textos compartidos por las vistas de inscripciones, inscritos y pase de lista.
import { hoyIso } from './fechas';

// Quien se inscribe directo y quien tiene que pedirlo (lo decide ms-inscripciones con el tipo de usuario)
export const INSCRIBE_DIRECTO = ['ESTUDIANTE'];
export const SOLICITA = ['DOCENTE', 'INVITADO'];
// Quien ve su pase QR (ms-qr solo deja generar el de una inscripcion propia)
export const TIENE_QR = ['ESTUDIANTE', 'DOCENTE', 'INVITADO'];

// Folio legible de una inscripcion: ITCH-INS-0012
export const folioInscripcion = (id) => `ITCH-INS-${String(id).padStart(4, '0')}`;

// "2026-11-25T10:30:00.123" -> "25 nov 2026, 10:30"
const formato = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function fechaHora(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor : formato.format(d).replace('.', '');
}

// Un evento se puede inscribir si no esta cancelado ni finalizado y su ultimo dia no ha pasado
export function eventoAbierto(e) {
  if (!e || ['CANCELADO', 'FINALIZADO'].includes(e.estado)) return false;
  const ultimo = e.fechaFin ?? e.fecha;
  return !ultimo || ultimo >= hoyIso();
}

// ms-qr reenvia tal cual el error de ms-asistencia ({"message": "..."}) dentro de su propio mensaje
function sacarMensaje(m) {
  const i = m.indexOf('{');
  if (i < 0) return m;
  try {
    return JSON.parse(m.slice(i)).message ?? m;
  } catch {
    return m;
  }
}

// Error del backend -> texto claro para la persona (DISENO.md, "Textos")
export function mensajeInscripcion(err, servicio = 'el servicio') {
  const m = sacarMensaje(err?.message ?? '');
  if (err?.status === 0) return `No se pudo conectar con ${servicio}. Revisa que esté encendido.`;
  if (err?.status === 403 && (err?.codigo === 'DOS_PASOS_REQUERIDO' || /dos pasos/i.test(m)))
    return 'Tu rol necesita la verificación en dos pasos. Actívala en Mi perfil > Seguridad y vuelve a iniciar sesión.';
  if (err?.status === 403 && /rol no tiene acceso/i.test(m)) return 'Tu rol no tiene permiso para esta acción.';
  if (err?.status === 503) return `${m || 'Un servicio no respondió.'} Inténtalo de nuevo en unos segundos.`;
  return m || 'No se pudo completar. Inténtalo de nuevo.';
}
