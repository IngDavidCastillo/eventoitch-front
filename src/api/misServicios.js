// Llamadas a los micros de Jashia: ms-constancia, ms-notificaciones, ms-reportes y ms-clima.
// La direccion se toma de Eureka (MS-CONSTANCIA, MS-NOTIFICACIONES, MS-REPORTES, MS-CLIMA); si no estan registrados,
// se usan VITE_CONSTANCIA_URL, VITE_NOTIFICACIONES_URL, VITE_REPORTES_URL y VITE_CLIMA_URL de .env.local.
import { ErrorApi, pedir } from './cliente';
import { urlEnEureka } from './servicios';

const RESPALDO = {
  'MS-CONSTANCIA': import.meta.env.VITE_CONSTANCIA_URL ?? '',
  'MS-NOTIFICACIONES': import.meta.env.VITE_NOTIFICACIONES_URL ?? '',
  'MS-REPORTES': import.meta.env.VITE_REPORTES_URL ?? '',
  'MS-CLIMA': import.meta.env.VITE_CLIMA_URL ?? '',
};
const NOMBRES = { 'MS-CONSTANCIA': 'constancias', 'MS-NOTIFICACIONES': 'notificaciones', 'MS-REPORTES': 'reportes', 'MS-CLIMA': 'clima' };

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
// GET /folio/{folio} es PUBLICO (sin token): sirve para validar una constancia. Si el folio no existe responde 404 -> null.
export const validarFolio = async (folio) => {
  try {
    return await pedir(await constancias(`/folio/${encodeURIComponent(folio)}`));
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
};

// ---------- ms-notificaciones ----------
const notificaciones = (ruta = '') => base('MS-NOTIFICACIONES', `/api/v1/notificaciones${ruta}`);

export const notificacionesDeUsuario = async (usuarioId, token) => pedir(await notificaciones(`/usuario/${usuarioId}`), { token });
export const marcarLeida = async (id, token) => pedir(await notificaciones(`/${id}/leer`), { metodo: 'PATCH', token });
// La pantalla de Notificaciones lanza este aviso (con el numero de no leidas) para que la campanita se actualice al instante.
export const AVISO_NOTIFICACIONES = 'notificaciones-cambiaron';

// ---------- ms-reportes ----------
const reportes = (ruta = '') => base('MS-REPORTES', `/api/v1/reportes${ruta}`);

export const listarReportes = async (token) => pedir(await reportes(), { token });
// POST { tipoReporte, fechaDesde?, fechaHasta?, parametrosFiltro? }: las fechas ("2026-12-01") solo aplican a los reportes de eventos;
// parametrosFiltro es el texto del periodo ("Mes: diciembre de 2026") que sale en el PDF como "Alcance".
export const generarReporte = async (tipoReporte, periodo, token) =>
  pedir(await reportes(), { metodo: 'POST', cuerpo: { tipoReporte, ...(periodo ?? {}) }, token, tiempo: 30000 });
export const descargarReporte = async (id, token) => descargar(await reportes(`/${id}/pdf`), token, `reporte-${id}.pdf`);

// ---------- ms-clima ----------
const clima = (ruta = '') => base('MS-CLIMA', `/api/v1/clima${ruta}`);

// POST /consultar?eventoId&ciudad -> pronostica cada dia del evento que aun no termina (eventos de varios dias
// incluidos) y, si cualquier dia pasa un umbral, marca el evento EN_RIESGO en ms-eventos. Solo ORGANIZADOR / ADMINISTRADOR.
// Responde { alertaRiesgo, mensaje, dias: [registro de clima por dia] }.
export const consultarClima = async (eventoId, ciudad, token) => {
  const q = new URLSearchParams({ eventoId: String(eventoId), ciudad });
  return pedir(await clima(`/consultar?${q}`), { metodo: 'POST', token, tiempo: 30000 });
};
// GET /evento/{id} -> el dia mas importante de la ultima consulta (el primero con alerta, si hay). Si aun no hay ninguno el servicio responde 404: se devuelve null.
export const climaDeEvento = async (eventoId, token) => {
  try {
    return await pedir(await clima(`/evento/${eventoId}`), { token });
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
};
// GET /evento/{id}/dias -> todos los dias de la ultima consulta (ordenados por fecha). Sin consultas: null.
export const diasDeEvento = async (eventoId, token) => {
  try {
    return await pedir(await clima(`/evento/${eventoId}/dias`), { token });
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
};
// GET /evento/{id}/umbrales -> { probabilidadLluviaMax (%), velocidadVientoMax (m/s) } (o los de por defecto)
export const umbralesDeEvento = async (eventoId, token) => pedir(await clima(`/evento/${eventoId}/umbrales`), { token });
// PUT /evento/{id}/umbrales -> cambia el % de lluvia y el viento a partir de los cuales el evento queda en riesgo
export const guardarUmbrales = async (eventoId, { probabilidadLluviaMax, velocidadVientoMax }, token) =>
  pedir(await clima(`/evento/${eventoId}/umbrales`), { metodo: 'PUT', cuerpo: { probabilidadLluviaMax, velocidadVientoMax }, token });
// GET /actual?ciudad&lat&lon -> clima de este momento (temperatura, sensacion termica, humedad, viento, presion...).
// Con lat/lon se pide el punto exacto. ms-clima lo guarda 10 minutos en memoria, asi que se puede pedir en cada visita.
export const climaActual = async (ciudad, token, coordenadas) => {
  const q = new URLSearchParams({ ciudad });
  if (coordenadas) {
    q.set('lat', String(coordenadas.lat));
    q.set('lon', String(coordenadas.lon));
  }
  return pedir(await clima(`/actual?${q}`), { token });
};
