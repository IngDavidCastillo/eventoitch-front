// Llamadas a ms-inscripciones (puerto 8087): inscripciones directas (ESTUDIANTE) y solicitudes
// de invitados y docentes que un ORGANIZADOR o ADMINISTRADOR acepta o deniega.
// La direccion sale de VITE_INSCRIPCIONES_URL; si esta vacia, de Eureka (MS-INSCRIPCIONES).
import { INSCRIPCIONES_URL, pedir } from './cliente';
import { urlEnEureka } from './servicios';

async function base() {
  const url = INSCRIPCIONES_URL || (await urlEnEureka('MS-INSCRIPCIONES'));
  if (!url) throw new Error('No se encontró el servicio de inscripciones');
  return `${url.replace(/\/$/, '')}/api/v1/inscripciones`;
}

// POST /inscripciones -> 201 { id, eventoId, estudianteId, fechaInscripcion, estado: INSCRITO | EN_LISTA_ESPERA }
export async function inscribirme(eventoId, estudianteId, token) {
  return pedir(await base(), { metodo: 'POST', cuerpo: { eventoId, estudianteId }, token });
}

// GET /inscripciones/estudiante/{id} -> las inscripciones vigentes del usuario
export async function misInscripciones(estudianteId, token) {
  return pedir(`${await base()}/estudiante/${estudianteId}`, { token });
}

// GET /inscripciones/{id}
export async function obtenerInscripcion(id, token) {
  return pedir(`${await base()}/${id}`, { token });
}

// GET /inscripciones/evento/{id} (ORGANIZADOR, ADMINISTRADOR)
export async function inscritosDelEvento(eventoId, token) {
  return pedir(`${await base()}/evento/${eventoId}`, { token });
}

// PATCH /inscripciones/{id}/cancelar -> si habia lista de espera, el primero pasa a INSCRITO
export async function cancelarInscripcion(id, token) {
  return pedir(`${await base()}/${id}/cancelar`, { metodo: 'PATCH', token });
}

// DELETE /inscripciones/{id} (solo ADMINISTRADOR)
export async function eliminarInscripcion(id, token) {
  return pedir(`${await base()}/${id}`, { metodo: 'DELETE', token });
}

// ---------- Solicitudes (INVITADO y DOCENTE) ----------

// POST /inscripciones/solicitudes -> 201 { id, usuarioId, eventoId, estado: PENDIENTE, ... }
export async function solicitarInscripcion(eventoId, usuarioId, token) {
  return pedir(`${await base()}/solicitudes`, { metodo: 'POST', cuerpo: { eventoId, usuarioId }, token });
}

// GET /inscripciones/solicitudes/usuario/{id} -> todas las del usuario (pendientes y resueltas)
export async function misSolicitudes(usuarioId, token) {
  return pedir(`${await base()}/solicitudes/usuario/${usuarioId}`, { token });
}

// PATCH /inscripciones/solicitudes/{id}/cancelar -> el invitado o docente retira la suya mientras esta PENDIENTE
export async function cancelarSolicitud(id, token) {
  return pedir(`${await base()}/solicitudes/${id}/cancelar`, { metodo: 'PATCH', token });
}

// GET /inscripciones/solicitudes/pendientes (ORGANIZADOR, ADMINISTRADOR)
export async function solicitudesPendientes(token) {
  return pedir(`${await base()}/solicitudes/pendientes`, { token });
}

// PATCH /inscripciones/solicitudes/{id}/resolver { aceptar, motivo } -> al aceptar se crea la inscripcion
export async function resolverSolicitud(id, aceptar, motivo, token) {
  return pedir(`${await base()}/solicitudes/${id}/resolver`, { metodo: 'PATCH', cuerpo: { aceptar, motivo: motivo || null }, token });
}
