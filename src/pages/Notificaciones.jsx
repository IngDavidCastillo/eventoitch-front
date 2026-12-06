// Notificaciones del usuario (ms-notificaciones): las mas recientes primero, filtro de no leidas
// y "marcar como leida" (una con clic en el recuadro o en la palomita, o todas).
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { AVISO_NOTIFICACIONES, marcarLeida, notificacionesDeUsuario } from '../api/misServicios';
import { haceCuanto } from '../utils/fechas';
import Icono from '../components/Icono';
import { AvisoTemporal, Boton, ErrorServicio, EsqueletoTabla, Insignia, Pestanas, Tarjeta, TituloPagina, Vacio } from '../components/ui';

const ICONOS = { INSCRIPCION: 'how_to_reg', EMAIL: 'mail', SISTEMA: 'info' };

// Por que medio llego el aviso. ms-notificaciones guarda correoEnviado: true si tambien salio
// por correo; false si solo quedo aqui en el sistema (fallo el envio o el usuario no tenia correo).
function MedioEnvio({ correoEnviado }) {
  const [tono, icono, texto, ayuda] = correoEnviado
    ? ['info', 'mail', 'Correo y sistema', 'Este aviso se envió a tu correo y también aparece aquí.']
    : ['neutro', 'notifications', 'Solo sistema', 'Este aviso solo está aquí en el sistema; no se envió a tu correo.'];
  return (
    <span title={ayuda} className="inline-flex">
      <Insignia tono={tono} className="normal-case">
        <Icono nombre={icono} className="text-[14px]" />
        {texto}
      </Insignia>
    </span>
  );
}

// Algunos avisos (los de seguridad) llegan en HTML: <p>, <br> y acentos como &#243;.
// Se pasan a texto normal; nunca se mete el HTML tal cual a la pagina.
function aTexto(mensaje) {
  if (!mensaje || !/[<&]/.test(mensaje)) return mensaje ?? '';
  const html = mensaje.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*/gi, '\n\n');
  const texto = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
  return texto.replace(/\n{3,}/g, '\n\n').trim();
}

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

  // La campanita de la barra se entera al instante de cuantas quedan sin leer
  useEffect(() => {
    if (datos.datos) window.dispatchEvent(new CustomEvent(AVISO_NOTIFICACIONES, { detail: sinLeer.length }));
  }, [datos.datos, sinLeer.length]);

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
              <li
                key={n.id}
                {...(!n.leido && {
                  role: 'button',
                  tabIndex: 0,
                  title: 'Clic para marcar como leída',
                  onClick: () => !trabajando && leer([n.id]),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!trabajando) leer([n.id]);
                    }
                  },
                })}
                className={`flex gap-4 px-5 py-4 border-l-4 transition-colors ${
                  n.leido ? 'border-transparent' : 'border-marino bg-marino-tinte cursor-pointer hover:bg-marino-tinte/70 focus-visible:outline-2 focus-visible:outline-marino'
                }`}
              >
                <span className={`size-10 shrink-0 rounded-lg grid place-items-center ${n.leido ? 'bg-borde-suave text-texto-2' : 'bg-marino text-white'}`}>
                  <Icono nombre={ICONOS[n.tipoNotificacion] ?? 'notifications'} className="text-[20px]" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className={`text-sm ${n.leido ? 'font-medium text-texto-2' : 'font-bold text-texto'}`}>{n.titulo}</p>
                    <p className={`flex items-center gap-1.5 text-xs whitespace-nowrap ${n.leido ? 'text-tenue' : 'text-texto font-semibold'}`}>
                      {!n.leido && <span className="size-2 rounded-full bg-info" aria-label="Sin leer" />}
                      {haceCuanto(n.fechaEnvio)}
                    </p>
                  </div>
                  <p className={`text-sm mt-1 whitespace-pre-line break-words ${n.leido ? 'text-tenue' : 'text-texto-2'}`}>{aTexto(n.mensaje)}</p>
                  <div className="mt-2">
                    <MedioEnvio correoEnviado={n.correoEnviado} />
                  </div>
                </div>
                {!n.leido && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      leer([n.id]);
                    }}
                    disabled={trabajando}
                    title="Marcar como leída"
                    aria-label="Marcar como leída"
                    className="self-start shrink-0 h-8 px-2 flex items-center gap-1 rounded-md border border-borde bg-superficie text-xs font-semibold text-texto-2 hover:text-marino hover:border-marino"
                  >
                    <Icono nombre="done" className="text-[18px]" />
                    <span className="hidden md:inline">Marcar como leída</span>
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
