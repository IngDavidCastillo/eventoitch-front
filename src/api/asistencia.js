// Llamadas a ms-asistencia (puerto 8089): cuantos dias asistio cada inscrito.
// Las entradas con QR las registra ms-qr al escanear; las manuales (sin pase) se mandan desde aqui.
// La direccion sale de VITE_ASISTENCIA_URL; si esta vacia, de Eureka (MS-ASISTENCIA).
import { ASISTENCIA_URL, pedir } from './cliente';
import { urlEnEureka } from './servicios';

async function base() {
  const url = ASISTENCIA_URL || (await urlEnEureka('MS-ASISTENCIA'));
  if (!url) throw new Error('No se encontró el servicio de asistencia');
  return `${url.replace(/\/$/, '')}/api/v1/asistencias`;
}

// GET /asistencias/estudiante/{id} -> [{ inscripcionId, eventoId, diasAsistidos, totalDiasEvento, ultimaFechaEntrada, historialAsistencias }]
export async function misAsistencias(estudianteId, token) {
  return pedir(`${await base()}/estudiante/${estudianteId}`, { token });
}

// GET /asistencias/evento/{id} (ORGANIZADOR, DOCENTE, ADMINISTRADOR)
export async function asistenciasDelEvento(eventoId, token) {
  return pedir(`${await base()}/evento/${eventoId}`, { token });
}

// POST /asistencias (ORGANIZADOR, ADMINISTRADOR) -> registra la entrada de hoy sin pase QR.
// ms-asistencia revisa que la inscripcion exista y no este cancelada, y que no haya entrado ya hoy.
export async function registrarAsistenciaManual(inscripcion, token) {
  return pedir(await base(), {
    metodo: 'POST',
    cuerpo: { inscripcionId: inscripcion.id, eventoId: inscripcion.eventoId, estudianteId: inscripcion.estudianteId, metodoValidacion: 'MANUAL' },
    token,
    tiempo: 20000,
  });
}

// historialAsistencias es un JSON guardado como texto (lista de fechas). Si no se puede leer, lista vacia.
export function fechasDeAsistencia(asistencia) {
  try {
    const h = JSON.parse(asistencia?.historialAsistencias ?? '[]');
    return Array.isArray(h) ? h.map((x) => (typeof x === 'string' ? x : (x?.fecha ?? x?.fechaHora ?? ''))).filter(Boolean) : [];
  } catch {
    return [];
  }
}
