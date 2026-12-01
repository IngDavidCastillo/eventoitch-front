// Llamadas a ms-qr (puerto 8088): el pase QR de cada inscripcion y el escaneo en la entrada.
// Al verificar un QR, ms-qr registra la asistencia en ms-asistencia (no hay que llamarlo aparte).
// La direccion sale de VITE_QR_URL; si esta vacia, de Eureka (MS-QR).
import { QR_URL, pedir } from './cliente';
import { urlEnEureka } from './servicios';

async function base() {
  const url = QR_URL || (await urlEnEureka('MS-QR'));
  if (!url) throw new Error('No se encontró el servicio de códigos QR');
  return `${url.replace(/\/$/, '')}/api/v1/qr`;
}

// POST /qr/generar/{inscripcionId} -> si ya existe lo regresa (y alarga su vigencia hasta el ultimo dia del evento).
// horasValidez = 0: dura hasta que termine el evento.
export async function generarQr(inscripcionId, token) {
  return pedir(`${await base()}/generar/${inscripcionId}?horasValidez=0`, { metodo: 'POST', token, tiempo: 20000 });
}

// GET /qr/inscripcion/{id} -> 404 si aun no se genera
export async function qrDeInscripcion(inscripcionId, token) {
  return pedir(`${await base()}/inscripcion/${inscripcionId}`, { token });
}

// POST /qr/verificar?codigoHash= (ORGANIZADOR, ADMINISTRADOR) -> registra la entrada de hoy
export async function verificarQr(codigoHash, token) {
  const q = new URLSearchParams({ codigoHash });
  return pedir(`${await base()}/verificar?${q}`, { metodo: 'POST', token, tiempo: 20000 });
}
