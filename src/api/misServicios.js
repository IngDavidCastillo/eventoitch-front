// Llamadas a los micros de Jashia: ms-constancia, ms-notificaciones y ms-reportes.
// La direccion se toma de Eureka (MS-CONSTANCIA, MS-NOTIFICACIONES, MS-REPORTES); si no estan registrados,
// se usan VITE_CONSTANCIA_URL, VITE_NOTIFICACIONES_URL y VITE_REPORTES_URL de .env.local.
import { ErrorApi, pedir } from './cliente';
import { urlEnEureka } from './servicios';

const RESPALDO = {
  'MS-CONSTANCIA': import.meta.env.VITE_CONSTANCIA_URL ?? '',
  'MS-NOTIFICACIONES': import.meta.env.VITE_NOTIFICACIONES_URL ?? '',
  'MS-REPORTES': import.meta.env.VITE_REPORTES_URL ?? '',
};
const NOMBRES = { 'MS-CONSTANCIA': 'constancias', 'MS-NOTIFICACIONES': 'notificaciones', 'MS-REPORTES': 'reportes' };

async function base(id, ruta) {
  const url = (await urlEnEureka(id)) || RESPALDO[id];
  if (!url) throw new ErrorApi(0, `No se encontró el servicio de ${NOMBRES[id]}.`);
  return `${url.replace(/\/$/, '')}${ruta}`;
}

// Descarga un PDF (con token) y lo guarda con el nombre que manda el servidor
async function descargar(url, token, nombre) {
  let r;
  try {
    r = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor. Revisa que los microservicios estén encendidos.');
  }
  if (!r.ok) {
    let datos = null;
    try {
      datos = await r.json();
    } catch {
      datos = null;
    }
    throw new ErrorApi(r.status, datos?.message ?? `Error ${r.status}`, datos?.detalles ?? [], datos?.error ?? null);
  }
  const archivo = await r.blob();
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

// ---------- ms-constancia ----------
const constancias = (ruta = '') => base('MS-CONSTANCIA', `/api/v1/constancias${ruta}`);

export const constanciasDeEstudiante = async (estudianteId, token) => pedir(await constancias(`/estudiante/${estudianteId}`), { token });
export const constanciasDeEvento = async (eventoId, token) => pedir(await constancias(`/evento/${eventoId}`), { token });
export const disponiblesDeEvento = async (eventoId, token) => pedir(await constancias(`/evento/${eventoId}/disponibles`), { token });
export const emitirEnLote = async (eventoId, token) => pedir(await constancias(`/evento/${eventoId}/lote`), { metodo: 'POST', token, tiempo: 60000 });
export const configurarPorcentaje = async (eventoId, porcentajeMinimo, token) =>
  pedir(await constancias(`/evento/${eventoId}/porcentaje`), { metodo: 'PUT', cuerpo: { porcentajeMinimo }, token });
export const descargarConstancia = async (folio, token) => descargar(await constancias(`/folio/${folio}/pdf`), token, `${folio}.pdf`);

// ---------- ms-notificaciones ----------
const notificaciones = (ruta = '') => base('MS-NOTIFICACIONES', `/api/v1/notificaciones${ruta}`);

export const notificacionesDeUsuario = async (usuarioId, token) => pedir(await notificaciones(`/usuario/${usuarioId}`), { token });
export const marcarLeida = async (id, token) => pedir(await notificaciones(`/${id}/leer`), { metodo: 'PATCH', token });
// La pantalla de Notificaciones lanza este aviso (con el numero de no leidas) para que la campanita se actualice al instante.
export const AVISO_NOTIFICACIONES = 'notificaciones-cambiaron';

// ---------- ms-reportes ----------
const reportes = (ruta = '') => base('MS-REPORTES', `/api/v1/reportes${ruta}`);

export const listarReportes = async (token) => pedir(await reportes(), { token });
export const generarReporte = async (tipoReporte, token) => pedir(await reportes(), { metodo: 'POST', cuerpo: { tipoReporte }, token, tiempo: 30000 });
export const descargarReporte = async (id, token) => descargar(await reportes(`/${id}/pdf`), token, `reporte-${id}.pdf`);
