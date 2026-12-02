// Mis inscripciones (ESTUDIANTE, DOCENTE, INVITADO).
// Pestanas: eventos a los que se puede inscribir, las inscripciones propias (con asistencia y pase QR)
// y, para invitados y docentes, sus solicitudes (un ORGANIZADOR o ADMINISTRADOR las acepta o deniega).
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import { cancelarInscripcion, cancelarSolicitud, inscribirme, misInscripciones, misSolicitudes, solicitarInscripcion } from '../api/inscripciones';
import { misAsistencias } from '../api/asistencia';
import { generarQr } from '../api/qr';
import Icono from '../components/Icono';
import { Aviso, AvisoTemporal, Boton, Confirmar, Entrada, Esqueleto, ErrorServicio, Estado, Insignia, Modal, Pestanas, Tarjeta, TituloPagina, Vacio } from '../components/ui';
import { nombreLugar, textoFechas, textoHorario } from '../utils/eventos';
import { INSCRIBE_DIRECTO, SOLICITA, TIENE_QR, eventoAbierto, fechaHora, folioInscripcion, mensajeInscripcion } from '../utils/inscripciones';

// Carga todo lo de la vista. Eventos y asistencia son opcionales: si no responden se muestran ids.
async function cargar(sesion) {
  const { usuarioId, token, rol } = sesion;
  const [inscripciones, solicitudes, eventos, asistencias] = await Promise.all([
    misInscripciones(usuarioId, token),
    SOLICITA.includes(rol) ? misSolicitudes(usuarioId, token).catch(() => null) : Promise.resolve([]),
    listarEventos({}, token).catch(() => null),
    rol === 'INVITADO' ? Promise.resolve([]) : misAsistencias(usuarioId, token).catch(() => null),
  ]);
  return { inscripciones: inscripciones ?? [], solicitudes, eventos, asistencias };
}

function DatosEvento({ evento, id }) {
  if (!evento) return <p className="font-titulo font-semibold text-texto">Evento #{id}</p>;
  const horario = textoHorario(evento);
  return (
    <>
      <p className="font-titulo font-semibold text-texto break-words">{evento.titulo}</p>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-2">
        <span className="flex items-center gap-1 first-letter:uppercase">
          <Icono nombre="calendar_today" className="text-[14px]" />
          {textoFechas(evento)}
        </span>
        {horario && (
          <span className="flex items-center gap-1 tabular">
            <Icono nombre="schedule" className="text-[14px]" />
            {horario}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Icono nombre="location_on" className="text-[14px]" />
          {nombreLugar(evento)}
        </span>
      </div>
    </>
  );
}

// Barra de dias asistidos: 2 de 3
function BarraAsistencia({ asistencia }) {
  if (!asistencia) return <p className="text-xs text-texto-2">Sin asistencias registradas todavía.</p>;
  const { diasAsistidos = 0, totalDiasEvento = 0 } = asistencia;
  const pct = totalDiasEvento ? Math.min(100, Math.round((diasAsistidos / totalDiasEvento) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-texto-2">Asistencia</span>
        <span className="font-semibold text-texto tabular">
          {diasAsistidos} de {totalDiasEvento} {totalDiasEvento === 1 ? 'día' : 'días'}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-borde-suave overflow-hidden">
        <div className="h-full rounded-full bg-exito" style={{ width: `${pct}%` }} />
      </div>
      {asistencia.ultimaFechaEntrada && <p className="text-[11px] text-tenue mt-1">Última entrada: {fechaHora(asistencia.ultimaFechaEntrada)}</p>}
    </div>
  );
}

// Ventana con el pase QR. generarQr regresa el existente o crea uno nuevo.
function VentanaQr({ inscripcion, evento, onCerrar }) {
  const { sesion } = useAuth();
  const qr = useDatos(() => (inscripcion ? generarQr(inscripcion.id, sesion.token) : Promise.resolve(null)), [inscripcion?.id]);
  const vencido = qr.datos && new Date(qr.datos.fechaExpiracion) < new Date();
  const [copiado, setCopiado] = useState(false);

  return (
    <Modal abierto={!!inscripcion} onCerrar={onCerrar} ancho="max-w-sm">
      {inscripcion && (
        <div className="p-6 max-h-[calc(100dvh-2rem)] overflow-y-auto scroll-fino">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <p className="etiqueta text-texto-2">Pase de entrada</p>
              <h2 className="font-titulo text-lg font-semibold text-texto break-words">{evento?.titulo ?? `Evento #${inscripcion.eventoId}`}</h2>
              <p className="font-mono text-xs text-texto-2 mt-0.5">{folioInscripcion(inscripcion.id)}</p>
            </div>
            <button onClick={onCerrar} aria-label="Cerrar" className="size-9 shrink-0 grid place-items-center rounded-lg hover:bg-borde-suave">
              <Icono nombre="close" className="text-[20px] text-texto-2" />
            </button>
          </div>

          {qr.error ? (
            <Aviso tipo="error">{mensajeInscripcion(qr.error, 'el servicio de códigos QR')}</Aviso>
          ) : !qr.datos ? (
            <Esqueleto className="aspect-square w-full rounded-xl" />
          ) : (
            <>
              {/* La imagen que genera ms-qr ya trae fondo blanco, así la cámara lo lee también en modo oscuro */}
              <div className="rounded-xl border border-borde bg-superficie p-3">
                <img src={qr.datos.qrImagenBase64Url} alt="Código QR de tu inscripción" className="w-full max-w-[240px] mx-auto aspect-square rounded-lg [image-rendering:pixelated]" />
              </div>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(qr.datos.codigoHash).then(() => setCopiado(true))}
                title="Copiar código"
                className="mt-2 w-full flex items-center gap-2 rounded-lg bg-lienzo border border-borde-suave px-3 py-2 text-left hover:bg-borde-suave"
              >
                <span className="flex-1 min-w-0 font-mono text-[11px] text-texto-2 break-all">{qr.datos.codigoHash}</span>
                <Icono nombre={copiado ? 'check' : 'content_copy'} className={`text-[16px] ${copiado ? 'text-exito' : 'text-texto-2'}`} />
              </button>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-texto-2">Vigente hasta</span>
                  <span className="font-medium text-texto tabular">{fechaHora(qr.datos.fechaExpiracion)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-texto-2">Último escaneo</span>
                  <span className="font-medium text-texto tabular">{qr.datos.ultimaFechaUso ? fechaHora(qr.datos.ultimaFechaUso) : 'Aún no se usa'}</span>
                </div>
              </div>
              {vencido ? (
                <Aviso tipo="aviso" className="mt-4">
                  Este pase ya venció porque el evento terminó.
                </Aviso>
              ) : (
                <p className="text-xs text-texto-2 mt-4">Muéstralo en la entrada cada día del evento. Se puede escanear una vez por día, desde 30 minutos antes de que empiece.</p>
              )}
              <a
                href={qr.datos.qrImagenBase64Url}
                download={`${folioInscripcion(inscripcion.id)}.png`}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 h-10 rounded-lg border border-borde bg-superficie text-sm font-semibold text-texto hover:bg-borde-suave"
              >
                <Icono nombre="download" className="text-[18px]" />
                Descargar imagen
              </a>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function TarjetaEvento({ evento, estado, onAccion, trabajando }) {
  const directo = INSCRIBE_DIRECTO.includes(estado.rol);
  return (
    <Tarjeta className="p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <DatosEvento evento={evento} id={evento.id} />
        </div>
        {evento.categoriaNombre && <Insignia tono="oro">{evento.categoriaNombre}</Insignia>}
      </div>
      {evento.descripcion && <p className="text-sm text-texto-2 line-clamp-2">{evento.descripcion}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-borde-suave">
        <span className="text-xs text-texto-2 tabular">{evento.cupoMaximo ? `Cupo de ${Number(evento.cupoMaximo).toLocaleString('es-MX')} personas` : ''}</span>
        {estado.inscrito ? (
          <Estado valor={estado.inscrito} />
        ) : estado.pendiente ? (
          <Estado valor="PENDIENTE" />
        ) : (
          <Boton tamano="sm" icono={directo ? 'how_to_reg' : 'send'} cargando={trabajando} onClick={onAccion}>
            {directo ? 'Inscribirme' : 'Solicitar inscripción'}
          </Boton>
        )}
      </div>
    </Tarjeta>
  );
}

function EsqueletoTarjetas() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Tarjeta key={i} className="p-5 space-y-3">
          <Esqueleto className="h-5 w-2/3" />
          <Esqueleto className="h-3 w-1/2" />
          <Esqueleto className="h-8 w-full mt-6" />
        </Tarjeta>
      ))}
    </div>
  );
}

export default function MisInscripciones() {
  const { sesion } = useAuth();
  const solicita = SOLICITA.includes(sesion.rol);
  const conQr = TIENE_QR.includes(sesion.rol);
  const datos = useDatos(() => cargar(sesion), [sesion.usuarioId], `inscripciones-${sesion.usuarioId}`);
  const d = datos.datos;

  const [pestana, setPestana] = useState('mias');
  const [texto, setTexto] = useState('');
  const [mensaje, setMensaje] = useState(null);
  const [trabajando, setTrabajando] = useState(null); // id del evento que se esta inscribiendo
  const [cancelar, setCancelar] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  const [retirar, setRetirar] = useState(null); // solicitud pendiente que se va a cancelar
  const [qr, setQr] = useState(null);

  const eventoDe = (id) => d?.eventos?.find((e) => e.id === id);
  const asistenciaDe = (inscripcionId) => d?.asistencias?.find((a) => a.inscripcionId === inscripcionId);

  const disponibles = useMemo(() => {
    if (!d?.eventos) return [];
    const t = texto.trim().toLowerCase();
    return d.eventos
      .filter(eventoAbierto)
      .filter((e) => !t || e.titulo?.toLowerCase().includes(t) || nombreLugar(e).toLowerCase().includes(t))
      .sort((a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999'));
  }, [d, texto]);

  const avisar = (tipo, t) => setMensaje({ tipo, texto: t, id: Date.now() });

  async function inscribir(evento) {
    setTrabajando(evento.id);
    try {
      if (solicita) {
        await solicitarInscripcion(evento.id, sesion.usuarioId, sesion.token);
        avisar('exito', `Enviaste tu solicitud para ${evento.titulo}. Te avisaremos cuando la revisen.`);
      } else {
        const r = await inscribirme(evento.id, sesion.usuarioId, sesion.token);
        avisar(
          r?.estado === 'EN_LISTA_ESPERA' ? 'aviso' : 'exito',
          r?.estado === 'EN_LISTA_ESPERA' ? `El cupo de ${evento.titulo} está lleno: quedaste en lista de espera.` : `Te inscribiste a ${evento.titulo}.`,
        );
      }
      datos.recargar();
    } catch (err) {
      avisar('error', mensajeInscripcion(err, 'el servicio de inscripciones'));
    } finally {
      setTrabajando(null);
    }
  }

  async function confirmarCancelacion() {
    setCancelando(true);
    try {
      await cancelarInscripcion(cancelar.id, sesion.token);
      avisar('exito', `Cancelaste tu inscripción a ${eventoDe(cancelar.eventoId)?.titulo ?? `evento #${cancelar.eventoId}`}.`);
      datos.recargar();
    } catch (err) {
      avisar('error', mensajeInscripcion(err, 'el servicio de inscripciones'));
    } finally {
      setCancelando(false);
      setCancelar(null);
    }
  }

  async function confirmarRetiro() {
    setCancelando(true);
    try {
      await cancelarSolicitud(retirar.id, sesion.token);
      avisar('exito', `Cancelaste tu solicitud para ${eventoDe(retirar.eventoId)?.titulo ?? `el evento #${retirar.eventoId}`}.`);
      datos.recargar();
    } catch (err) {
      avisar('error', mensajeInscripcion(err, 'el servicio de inscripciones'));
    } finally {
      setCancelando(false);
      setRetirar(null);
    }
  }

  const estadoDe = (eventoId) => ({
    rol: sesion.rol,
    inscrito: d?.inscripciones.find((i) => i.eventoId === eventoId && i.estado !== 'CANCELADO')?.estado,
    pendiente: d?.solicitudes?.some((s) => s.eventoId === eventoId && s.estado === 'PENDIENTE'),
  });

  const vigentes = d?.inscripciones.filter((i) => i.estado !== 'CANCELADO') ?? [];
  const pendientes = d?.solicitudes?.filter((s) => s.estado === 'PENDIENTE').length ?? 0;

  const opciones = [
    { valor: 'mias', texto: 'Mis inscripciones', cuenta: d ? vigentes.length : null },
    { valor: 'disponibles', texto: 'Eventos disponibles', cuenta: d?.eventos ? disponibles.length : null },
    ...(solicita ? [{ valor: 'solicitudes', texto: 'Mis solicitudes', cuenta: d?.solicitudes ? pendientes : null }] : []),
  ];

  return (
    <>
      <TituloPagina
        titulo="Mis inscripciones"
        subtitulo={solicita ? 'Solicita tu lugar en los eventos del instituto y revisa tus inscripciones.' : 'Inscríbete a los eventos del instituto, consulta tu asistencia y tu pase QR.'}
      >
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
        <Boton variante="secundario" icono="refresh" onClick={datos.recargar} cargando={datos.cargando && !!d}>
          Actualizar
        </Boton>
      </TituloPagina>

      {solicita && (
        <Aviso tipo="info" className="mb-4">
          Como {sesion.rol === 'DOCENTE' ? 'docente' : 'invitado'}, tu inscripción la revisa un organizador. Cuando la acepte, aparecerá en Mis inscripciones.
        </Aviso>
      )}

      <div className="mb-4">
        <Pestanas valor={pestana} onChange={setPestana} opciones={opciones} />
      </div>

      {datos.error && !d ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de inscripciones" mensaje={mensajeInscripcion(datos.error, 'el servicio de inscripciones')} onReintentar={datos.recargar} />
        </Tarjeta>
      ) : !d ? (
        <EsqueletoTarjetas />
      ) : pestana === 'disponibles' ? (
        <>
          <Tarjeta className="p-4 mb-4">
            <Entrada icono="search" placeholder="Buscar por nombre del evento o lugar" value={texto} onChange={(e) => setTexto(e.target.value)} className="h-10" />
          </Tarjeta>
          {!d.eventos ? (
            <Tarjeta>
              <ErrorServicio servicio="El servicio de eventos" mensaje="No se pudo cargar la lista de eventos." onReintentar={datos.recargar} />
            </Tarjeta>
          ) : disponibles.length === 0 ? (
            <Tarjeta>
              <Vacio icono="event" titulo={texto ? 'Ningún evento coincide con la búsqueda' : 'No hay eventos abiertos por ahora'}>
                {texto ? 'Prueba con otro nombre.' : 'Cuando se publiquen nuevos eventos aparecerán aquí.'}
              </Vacio>
            </Tarjeta>
          ) : (
            <div className="escalonado grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {disponibles.map((e) => (
                <TarjetaEvento key={e.id} evento={e} estado={estadoDe(e.id)} trabajando={trabajando === e.id} onAccion={() => inscribir(e)} />
              ))}
            </div>
          )}
        </>
      ) : pestana === 'solicitudes' ? (
        !d.solicitudes ? (
          <Tarjeta>
            <ErrorServicio servicio="El servicio de inscripciones" mensaje="No se pudieron cargar tus solicitudes." onReintentar={datos.recargar} />
          </Tarjeta>
        ) : d.solicitudes.length === 0 ? (
          <Tarjeta>
            <Vacio icono="send" titulo="Aún no has enviado solicitudes">
              Ve a Eventos disponibles y elige el evento al que quieres asistir.
            </Vacio>
          </Tarjeta>
        ) : (
          <div className="escalonado space-y-3">
            {d.solicitudes.map((s) => (
              <Tarjeta key={s.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <DatosEvento evento={eventoDe(s.eventoId)} id={s.eventoId} />
                  <p className="text-xs text-texto-2 mt-2">
                    Enviada el {fechaHora(s.fechaSolicitud)}
                    {s.fechaResolucion && ` · Revisada el ${fechaHora(s.fechaResolucion)}`}
                  </p>
                  {s.motivo && s.estado !== 'CANCELADO' && <p className="text-sm text-texto mt-2 rounded-lg bg-lienzo border border-borde-suave px-3 py-2">“{s.motivo}”</p>}
                </div>
                <div className="flex flex-col items-end gap-3">
                  <Estado valor={s.estado} />
                  {s.estado === 'PENDIENTE' && (
                    <Boton variante="peligro" tamano="sm" icono="cancel_schedule_send" onClick={() => setRetirar(s)}>
                      Cancelar solicitud
                    </Boton>
                  )}
                </div>
              </Tarjeta>
            ))}
          </div>
        )
      ) : vigentes.length === 0 ? (
        <Tarjeta>
          <Vacio icono="how_to_reg" titulo="Aún no tienes inscripciones">
            Revisa los eventos disponibles y {solicita ? 'solicita tu lugar' : 'aparta tu lugar'}.
            <div className="mt-4">
              <Boton icono="event" onClick={() => setPestana('disponibles')}>
                Ver eventos disponibles
              </Boton>
            </div>
          </Vacio>
        </Tarjeta>
      ) : (
        <div className="escalonado grid gap-4 lg:grid-cols-2">
          {vigentes.map((i) => {
            const evento = eventoDe(i.eventoId);
            const terminado = evento && !eventoAbierto(evento);
            return (
              <Tarjeta key={i.id} className="p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <DatosEvento evento={evento} id={i.eventoId} />
                  </div>
                  <Estado valor={i.estado} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-texto-2">
                  <span className="font-mono">{folioInscripcion(i.id)}</span>
                  <span>Inscrito el {fechaHora(i.fechaInscripcion)}</span>
                </div>
                {i.estado === 'EN_LISTA_ESPERA' ? (
                  <Aviso tipo="aviso">El cupo está lleno. Si alguien cancela, pasarás a inscrito automáticamente.</Aviso>
                ) : (
                  sesion.rol !== 'INVITADO' && (d.asistencias ? <BarraAsistencia asistencia={asistenciaDe(i.id)} /> : <p className="text-xs text-tenue">No se pudo consultar tu asistencia.</p>)
                )}
                <div className="mt-auto flex flex-wrap justify-end gap-2 pt-3 border-t border-borde-suave">
                  {!terminado && (
                    <Boton variante="peligro" tamano="sm" icono="event_busy" onClick={() => setCancelar(i)}>
                      Cancelar inscripción
                    </Boton>
                  )}
                  {conQr && i.estado === 'INSCRITO' && (
                    <Boton tamano="sm" icono="qr_code_2" onClick={() => setQr(i)}>
                      Ver mi pase QR
                    </Boton>
                  )}
                </div>
              </Tarjeta>
            );
          })}
        </div>
      )}

      <VentanaQr inscripcion={qr} evento={qr && eventoDe(qr.eventoId)} onCerrar={() => setQr(null)} />

      <Confirmar
        abierto={!!cancelar}
        onCerrar={() => setCancelar(null)}
        onConfirmar={confirmarCancelacion}
        cargando={cancelando}
        icono="event_busy"
        titulo={`¿Cancelar tu inscripción a ${cancelar ? (eventoDe(cancelar.eventoId)?.titulo ?? `evento #${cancelar.eventoId}`) : ''}?`}
        textoConfirmar="Cancelar inscripción"
        textoCancelar="Conservarla"
      >
        Tu lugar pasa a la siguiente persona de la lista de espera. Puedes volver a inscribirte si todavía hay cupo.
      </Confirmar>

      <Confirmar
        abierto={!!retirar}
        onCerrar={() => setRetirar(null)}
        onConfirmar={confirmarRetiro}
        cargando={cancelando}
        icono="cancel_schedule_send"
        titulo={`¿Cancelar tu solicitud para ${retirar ? (eventoDe(retirar.eventoId)?.titulo ?? `el evento #${retirar.eventoId}`) : ''}?`}
        textoConfirmar="Cancelar solicitud"
        textoCancelar="Conservarla"
      >
        El organizador ya no la verá. Si cambias de opinión, puedes volver a enviarla mientras el evento siga abierto.
      </Confirmar>
    </>
  );
}
