// Reservas de un rango: ms-agenda las da en UNA peticion (GET /reservas?desde=&hasta=).
// Si la agenda de la nube todavia no tiene esa ruta (404/405), se usa el metodo viejo:
// 1) por cada espacio y cada dia del rango, GET /reservas/espacio/{id}?fecha= (solo las RESERVADA)
// 2) por cada evento encontrado, GET /reservas/evento/{id} para tener tambien las LIBERADA.
import { useAuth } from '../context/AuthContext';
import { ocupacionDelDia, reservasDelEvento, reservasDelRangoApi } from '../api/agenda';
import { listarEspacios, listarEventos } from '../api/catalogos';
import { diasEntre } from '../utils/fechas';
import useDatos from './useDatos';

export async function cargarCatalogos(token) {
  const [{ espacios, enLinea }, { eventos, enLinea: eventosEnLinea }] = await Promise.all([listarEspacios(token), listarEventos(token)]);
  return { espacios, espaciosEnLinea: enLinea, eventos, eventosEnLinea };
}

export async function reservasDelRango(espacios, desde, hasta, token) {
  const dias = diasEntre(desde, hasta);
  const llamadas = espacios.flatMap((e) => dias.map((f) => ocupacionDelDia(e.id, f, token)));
  const listas = await Promise.all(llamadas);
  const vistas = new Map();
  listas.flat().forEach((r) => vistas.set(r.id, r));
  return [...vistas.values()].sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio));
}

// Todas las reservas (RESERVADA y LIBERADA) de los eventos que aparecen en el rango
export async function reservasPorEvento(eventoIds, token) {
  const listas = await Promise.all(eventoIds.map((id) => reservasDelEvento(id, token).catch(() => [])));
  return listas.flat();
}

const ordenar = (lista) => lista.sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio));

export default function useReservas(desde, hasta, { conLiberadas = false } = {}) {
  const { sesion } = useAuth();
  return useDatos(async () => {
    // Catalogos y reservas al mismo tiempo (antes uno esperaba al otro)
    const [cat, rapido] = await Promise.all([
      cargarCatalogos(sesion.token),
      reservasDelRangoApi(desde, hasta, conLiberadas, sesion.token).catch((e) => {
        if (e?.status === 401 || e?.status === 0) throw e; // sesion vencida o agenda apagada: no tiene caso reintentar
        return null; // agenda sin la ruta nueva (404/405) u otro error: metodo de respaldo
      }),
    ]);
    if (rapido) return { ...cat, reservas: ordenar(rapido) };
    let reservas = await reservasDelRango(cat.espacios, desde, hasta, sesion.token);
    if (conLiberadas) {
      const ids = new Set([...reservas.map((r) => r.eventoId), ...cat.eventos.map((e) => e.id)]);
      const todas = await reservasPorEvento([...ids], sesion.token);
      const m = new Map(reservas.map((r) => [r.id, r]));
      todas.filter((r) => r.fecha >= desde && r.fecha <= hasta).forEach((r) => m.set(r.id, r));
      reservas = [...m.values()].sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio));
    }
    return { ...cat, reservas };
  }, [desde, hasta, conLiberadas, sesion.token], `reservas|${sesion.usuarioId}|${desde}|${hasta}|${conLiberadas}`);
}
