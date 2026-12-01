// Notificaciones del usuario (ms-notificaciones): las mas recientes primero, filtro de no leidas
// y "marcar como leida" (una o todas).
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { marcarLeida, notificacionesDeUsuario } from '../api/misServicios';
import { haceCuanto } from '../utils/fechas';
import Icono from '../components/Icono';
import { AvisoTemporal, Boton, ErrorServicio, EsqueletoTabla, Pestanas, Tarjeta, TituloPagina, Vacio } from '../components/ui';

const ICONOS = { INSCRIPCION: 'how_to_reg', EMAIL: 'mail', SISTEMA: 'info' };

export default function Notificaciones() {
  const { sesion } = useAuth();
  const datos = useDatos(() => notificacionesDeUsuario(sesion.usuarioId, sesion.token), [sesion.usuarioId], `notificaciones-${sesion.usuarioId}`);
  const [filtro, setFiltro] = useState('todas');
  const [leidas, setLeidas] = useState(() => new Set()); // marcadas en esta visita (se ven al instante)
  const [trabajando, setTrabajando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const lista = useMemo(() => (datos.datos ?? []).map((n) => (leidas.has(n.id) ? { ...n, leido: true } : n)), [datos.datos, leidas]);
  const sinLeer = lista.filter((n) => !n.leido);
  const visibles = filtro === 'sinLeer' ? sinLeer : lista;

  async function leer(ids) {
    setTrabajando(true);
    try {
      await Promise.all(ids.map((id) => marcarLeida(id, sesion.token)));
      setLeidas((s) => new Set([...s, ...ids]));
    } catch (err) {
      setMensaje({ id: Date.now(), tipo: 'error', texto: err.message || 'No se pudo marcar como leída.' });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <>
      <TituloPagina titulo="Notificaciones" subtitulo="Avisos de tus inscripciones y del sistema.">
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
        {sinLeer.length > 0 && (
          <Boton variante="secundario" icono="done_all" cargando={trabajando} onClick={() => leer(sinLeer.map((n) => n.id))}>
            Marcar todas como leídas
          </Boton>
        )}
      </TituloPagina>

      <div className="mb-6">
        <Pestanas
          opciones={[
            { valor: 'todas', texto: 'Todas', cuenta: lista.length },
            { valor: 'sinLeer', texto: 'Sin leer', cuenta: sinLeer.length },
          ]}
          valor={filtro}
          onChange={setFiltro}
        />
      </div>

      <Tarjeta className="overflow-hidden">
        {datos.error && !datos.datos ? (
          <ErrorServicio servicio="El servicio de notificaciones" onReintentar={datos.recargar} />
        ) : datos.cargando && !datos.datos ? (
          <EsqueletoTabla filas={4} columnas={3} />
        ) : !visibles.length ? (
          <Vacio icono="notifications_off" titulo={filtro === 'sinLeer' ? 'Estás al día' : 'Aún no tienes notificaciones'}>
            {filtro === 'sinLeer' ? 'No tienes notificaciones sin leer.' : 'Aquí aparecerán los avisos cuando te inscribas a un evento.'}
          </Vacio>
        ) : (
          <ul className="escalonado divide-y divide-borde-suave">
            {visibles.map((n) => (
              <li key={n.id} className={`flex gap-4 px-5 py-4 ${n.leido ? '' : 'bg-marino-tinte/40'}`}>
                <span className={`size-10 shrink-0 rounded-lg grid place-items-center ${n.leido ? 'bg-borde-suave text-texto-2' : 'bg-marino-tinte text-marino'}`}>
                  <Icono nombre={ICONOS[n.tipoNotificacion] ?? 'notifications'} className="text-[20px]" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className={`text-sm text-texto ${n.leido ? 'font-medium' : 'font-semibold'}`}>{n.titulo}</p>
                    <p className="text-xs text-texto-2 whitespace-nowrap">{haceCuanto(n.fechaEnvio)}</p>
                  </div>
                  <p className="text-sm text-texto-2 mt-1 whitespace-pre-line break-words">{n.mensaje}</p>
                </div>
                {!n.leido && (
                  <button
                    onClick={() => leer([n.id])}
                    disabled={trabajando}
                    title="Marcar como leída"
                    className="self-start size-8 grid place-items-center rounded-md text-texto-2 hover:bg-borde-suave hover:text-marino"
                  >
                    <Icono nombre="done" className="text-[18px]" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  );
}
