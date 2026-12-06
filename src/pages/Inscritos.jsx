// Inscritos (ORGANIZADOR, ADMINISTRADOR).
// Pestana "Por evento": quien esta inscrito a un evento, su asistencia (ms-asistencia) y descarga en CSV.
// Pestana "Solicitudes": las de invitados y docentes que esperan respuesta (aceptar crea la inscripcion).
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import { usuariosPorIds } from '../api/usuarios';
import { eliminarInscripcion, inscritosDelEvento, resolverSolicitud, solicitudesPendientes } from '../api/inscripciones';
import { asistenciasDelEvento } from '../api/asistencia';
import Icono from '../components/Icono';
import {
  AreaTexto,
  AvisoTemporal,
  Boton,
  Campo,
  Confirmar,
  Entrada,
  ErrorServicio,
  Estado,
  EsqueletoTabla,
  Modal,
  Pestanas,
  Segmentado,
  Selector,
  Tarjeta,
  TituloPagina,
  Vacio,
} from '../components/ui';
import { documento, nombreCompleto, nombreTipo } from '../utils/formato';
import { textoFechas, textoHorario } from '../utils/eventos';
import { hoyIso } from '../utils/fechas';
import { fechaHora, folioInscripcion, mensajeInscripcion } from '../utils/inscripciones';

// Perfiles de ms-usuarios por id; si no responde, la tabla muestra "Usuario #id"
async function perfiles(ids, token) {
  const unicos = [...new Set(ids)].filter(Boolean);
  if (!unicos.length) return new Map();
  try {
    const lista = await usuariosPorIds(unicos, token);
    return new Map((lista ?? []).map((u) => [u.id, u]));
  } catch {
    return new Map();
  }
}

async function cargarEvento(eventoId, token) {
  const [inscripciones, asistencias] = await Promise.all([inscritosDelEvento(eventoId, token), asistenciasDelEvento(eventoId, token).catch(() => null)]);
  const usuarios = await perfiles((inscripciones ?? []).map((i) => i.estudianteId), token);
  return { inscripciones: inscripciones ?? [], asistencias, usuarios };
}

async function cargarSolicitudes(token) {
  const lista = (await solicitudesPendientes(token)) ?? [];
  return { lista, usuarios: await perfiles(lista.map((s) => s.usuarioId), token) };
}

function Persona({ usuario, id }) {
  if (!usuario) return <span className="text-sm text-texto">Usuario #{id}</span>;
  const doc = documento(usuario);
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-texto truncate">{nombreCompleto(usuario)}</p>
      <p className="text-xs text-texto-2 truncate">
        {nombreTipo(usuario.tipoUsuario)} · <span className="font-mono">{doc.valor}</span>
      </p>
    </div>
  );
}

function Indicador({ icono, titulo, valor, tono = 'marino' }) {
  const tonos = { marino: 'bg-marino-tinte text-marino', exito: 'bg-exito-tinte text-exito-texto', aviso: 'bg-aviso-tinte text-aviso-texto', oro: 'bg-oro-tinte text-oro-texto' };
  return (
    <Tarjeta className="elevar p-4 flex items-center gap-3">
      <span className={`size-11 rounded-xl grid place-items-center ${tonos[tono]}`}>
        <Icono nombre={icono} className="text-[20px]" />
      </span>
      <div>
        <p className="etiqueta text-texto-2">{titulo}</p>
        <p className="font-titulo text-xl font-semibold text-texto tabular">{valor}</p>
      </div>
    </Tarjeta>
  );
}

// Descarga la lista como CSV (se abre en Excel)
function descargarCsv(evento, filas) {
  const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const encabezado = ['Folio', 'Nombre', 'Tipo', 'Documento', 'Fecha de inscripción', 'Estado', 'Días asistidos', 'Total de días', 'Última entrada'];
  const lineas = filas.map(({ i, u, a }) => [
    folioInscripcion(i.id),
    u ? nombreCompleto(u) : `Usuario #${i.estudianteId}`,
    u ? nombreTipo(u.tipoUsuario) : '',
    u ? documento(u).valor : '',
    fechaHora(i.fechaInscripcion),
    i.estado,
    a?.diasAsistidos ?? 0,
    a?.totalDiasEvento ?? '',
    a?.ultimaFechaEntrada ? fechaHora(a.ultimaFechaEntrada) : '',
  ]);
  const csv = '﻿' + [encabezado, ...lineas].map((l) => l.map(celda).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `inscritos-${(evento?.titulo ?? 'evento').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function PorEvento({ eventos, avisar }) {
  const { sesion } = useAuth();
  const esOrganizador = sesion.rol === 'ORGANIZADOR';
  const [alcance, setAlcance] = useState(esOrganizador ? 'mios' : 'todos');
  const [elegido, setEventoId] = useState('');
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const [borrar, setBorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  // Primero los de hoy y los proximos (del mas cercano al mas lejano), despues los que ya pasaron (el mas reciente primero)
  const lista = useMemo(() => {
    const hoy = hoyIso();
    const propios = (eventos ?? []).filter((e) => alcance === 'todos' || e.organizador === sesion.usuarioId);
    const vienen = propios.filter((e) => (e.fechaFin ?? e.fecha ?? '9999') >= hoy).sort((a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999'));
    const pasados = propios.filter((e) => !vienen.includes(e)).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));
    return [...vienen, ...pasados];
  }, [eventos, alcance, sesion.usuarioId]);
  // Si el evento elegido no esta en la lista (al cambiar el alcance), se usa el primero
  const eventoId = lista.some((e) => String(e.id) === elegido) ? elegido : lista[0] ? String(lista[0].id) : '';

  const evento = lista.find((e) => String(e.id) === eventoId);
  const datos = useDatos(() => (eventoId ? cargarEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId]);
  const d = datos.datos;

  const filas = useMemo(() => {
    if (!d) return [];
    const t = texto.trim().toLowerCase();
    return d.inscripciones
      .map((i) => ({ i, u: d.usuarios.get(i.estudianteId), a: d.asistencias?.find((x) => x.inscripcionId === i.id) }))
      .filter(({ i, u }) => (!estado || i.estado === estado) && (!t || (u ? `${nombreCompleto(u)} ${documento(u).valor}` : `${i.estudianteId}`).toLowerCase().includes(t) || folioInscripcion(i.id).toLowerCase().includes(t)));
  }, [d, texto, estado]);

  const cuenta = (e) => d?.inscripciones.filter((i) => i.estado === e).length ?? 0;
  const conAsistencia = d?.asistencias?.filter((a) => a.diasAsistidos > 0).length ?? 0;

  async function confirmarBorrado() {
    setBorrando(true);
    try {
      await eliminarInscripcion(borrar.id, sesion.token);
      avisar('exito', `Se eliminó la inscripción ${folioInscripcion(borrar.id)}.`);
      datos.recargar();
    } catch (err) {
      avisar('error', mensajeInscripcion(err, 'el servicio de inscripciones'));
    } finally {
      setBorrando(false);
      setBorrar(null);
    }
  }

  if (!eventos) {
    return (
      <Tarjeta>
        <ErrorServicio servicio="El servicio de eventos" mensaje="Sin la lista de eventos no se puede elegir cuál revisar." />
      </Tarjeta>
    );
  }

  return (
    <>
      <Tarjeta className="p-4 mb-4">
        <div className="grid gap-3 lg:grid-cols-[auto_1fr_auto] items-center">
          {esOrganizador && (
            <Segmentado
              valor={alcance}
              onChange={setAlcance}
              opciones={[
                { valor: 'mios', texto: 'Mis eventos' },
                { valor: 'todos', texto: 'Todos' },
              ]}
            />
          )}
          <Selector value={eventoId} onChange={(e) => setEventoId(e.target.value)} aria-label="Evento" className={esOrganizador ? '' : 'lg:col-span-2'}>
            {lista.length === 0 && <option value="">No hay eventos</option>}
            {lista.map((e) => (
              <option key={e.id} value={e.id}>
                {e.titulo} · {textoFechas(e)}
              </option>
            ))}
          </Selector>
          <Boton variante="secundario" icono="download" disabled={!filas.length} onClick={() => descargarCsv(evento, filas)}>
            Descargar lista
          </Boton>
        </div>
      </Tarjeta>

      {!eventoId ? (
        <Tarjeta>
          <Vacio icono="event" titulo={alcance === 'mios' ? 'No tienes eventos registrados' : 'No hay eventos registrados'}>
            {alcance === 'mios' ? 'Cambia a "Todos" para ver los eventos de otros organizadores.' : 'Crea un evento en la sección Eventos.'}
          </Vacio>
        </Tarjeta>
      ) : datos.error && !d ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de inscripciones" mensaje={mensajeInscripcion(datos.error, 'el servicio de inscripciones')} onReintentar={datos.recargar} />
        </Tarjeta>
      ) : !d ? (
        <Tarjeta>
          <EsqueletoTabla filas={5} columnas={5} />
        </Tarjeta>
      ) : (
        <>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-4">
            <Indicador icono="how_to_reg" titulo="Inscritos" valor={`${cuenta('INSCRITO')}${evento?.cupoMaximo ? ` / ${evento.cupoMaximo}` : ''}`} />
            <Indicador icono="hourglass_top" titulo="En espera" valor={cuenta('EN_LISTA_ESPERA')} tono="aviso" />
            <Indicador icono="fact_check" titulo="Con asistencia" valor={d.asistencias ? conAsistencia : '—'} tono="exito" />
            <Indicador icono="schedule" titulo="Horario" valor={textoHorario(evento ?? {}) || '—'} tono="oro" />
          </div>

          <Tarjeta className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 p-4 border-b border-borde-suave">
              <Entrada icono="search" placeholder="Buscar por nombre, documento o folio" value={texto} onChange={(e) => setTexto(e.target.value)} className="h-10 flex-1 min-w-[220px]" />
              <Selector value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado" className="w-full sm:w-52">
                <option value="">Todos los estados</option>
                <option value="INSCRITO">Inscrito</option>
                <option value="EN_LISTA_ESPERA">En lista de espera</option>
              </Selector>
            </div>
            {!d.asistencias && (
              <p className="px-5 py-2 text-xs text-texto-2 flex items-center gap-1.5 bg-aviso-tinte border-b border-aviso-borde">
                <Icono nombre="info" className="text-[16px] text-aviso-texto" />
                ms-asistencia no respondió: no se muestran los días asistidos.
              </p>
            )}
            {filas.length === 0 ? (
              <Vacio icono="groups" titulo={d.inscripciones.length ? 'Nadie coincide con los filtros' : 'Aún no hay inscritos en este evento'}>
                {d.inscripciones.length ? 'Prueba con otro nombre o estado.' : 'Cuando alguien se inscriba aparecerá aquí.'}
              </Vacio>
            ) : (
              <div className="overflow-x-auto scroll-fino">
                <table className="w-full min-w-[760px] text-left">
                  <thead>
                    <tr className="etiqueta text-texto-2 bg-borde-suave/40">
                      <th className="px-5 py-2.5 font-semibold">Folio</th>
                      <th className="px-3 py-2.5 font-semibold">Persona</th>
                      <th className="px-3 py-2.5 font-semibold">Inscripción</th>
                      <th className="px-3 py-2.5 font-semibold">Estado</th>
                      <th className="px-3 py-2.5 font-semibold">Asistencia</th>
                      {sesion.rol === 'ADMINISTRADOR' && <th className="px-5 py-2.5" />}
                    </tr>
                  </thead>
                  <tbody className="escalonado">
                    {filas.map(({ i, u, a }) => (
                      <tr key={i.id} className="border-t border-borde-suave hover:bg-superficie/50">
                        <td className="px-5 py-3 font-mono text-xs text-texto-2 whitespace-nowrap">{folioInscripcion(i.id)}</td>
                        <td className="px-3 py-3 max-w-[280px]">
                          <Persona usuario={u} id={i.estudianteId} />
                        </td>
                        <td className="px-3 py-3 text-sm text-texto-2 tabular whitespace-nowrap">{fechaHora(i.fechaInscripcion)}</td>
                        <td className="px-3 py-3">
                          <Estado valor={i.estado} />
                        </td>
                        <td className="px-3 py-3 text-sm whitespace-nowrap">
                          {a ? (
                            <>
                              <span className="font-semibold text-texto tabular">
                                {a.diasAsistidos} / {a.totalDiasEvento}
                              </span>
                              <span className="block text-xs text-texto-2">{a.ultimaFechaEntrada ? `Última: ${fechaHora(a.ultimaFechaEntrada)}` : ''}</span>
                            </>
                          ) : (
                            <span className="text-texto-2">{d.asistencias ? 'Sin entradas' : '—'}</span>
                          )}
                        </td>
                        {sesion.rol === 'ADMINISTRADOR' && (
                          <td className="px-5 py-3 text-right">
                            <button onClick={() => setBorrar(i)} title="Eliminar inscripción" className="size-8 grid place-items-center rounded-md text-texto-2 hover:bg-peligro-tinte hover:text-peligro">
                              <Icono nombre="delete" className="text-[18px]" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tarjeta>
        </>
      )}

      <Confirmar
        abierto={!!borrar}
        onCerrar={() => setBorrar(null)}
        onConfirmar={confirmarBorrado}
        cargando={borrando}
        icono="delete"
        titulo={`¿Eliminar la inscripción ${borrar ? folioInscripcion(borrar.id) : ''}?`}
        textoConfirmar="Eliminar"
      >
        La persona deja de estar inscrita al evento. Esto no se puede deshacer.
      </Confirmar>
    </>
  );
}

function Solicitudes({ datos, eventos, avisar }) {
  const { sesion } = useAuth();
  const [resolver, setResolver] = useState(null); // { s, aceptar }
  const [motivo, setMotivo] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const d = datos.datos;
  const eventoDe = (id) => eventos?.find((e) => e.id === id);

  async function enviar() {
    setTrabajando(true);
    const { s, aceptar } = resolver;
    try {
      await resolverSolicitud(s.id, aceptar, motivo.trim(), sesion.token);
      const quien = d.usuarios.get(s.usuarioId);
      avisar('exito', `${aceptar ? 'Aceptaste' : 'Denegaste'} la solicitud de ${quien ? nombreCompleto(quien) : `usuario #${s.usuarioId}`}.`);
      datos.recargar();
    } catch (err) {
      avisar('error', mensajeInscripcion(err, 'el servicio de inscripciones'));
    } finally {
      setTrabajando(false);
      setResolver(null);
    }
  }

  if (datos.error && !d) {
    return (
      <Tarjeta>
        <ErrorServicio servicio="El servicio de inscripciones" mensaje={mensajeInscripcion(datos.error, 'el servicio de inscripciones')} onReintentar={datos.recargar} />
      </Tarjeta>
    );
  }
  if (!d) {
    return (
      <Tarjeta>
        <EsqueletoTabla filas={4} columnas={4} />
      </Tarjeta>
    );
  }
  if (!d.lista.length) {
    return (
      <Tarjeta>
        <Vacio icono="task_alt" titulo="No hay solicitudes pendientes">
          Cuando un invitado o docente pida inscribirse, aparecerá aquí.
        </Vacio>
      </Tarjeta>
    );
  }

  return (
    <>
      <div className="escalonado space-y-3">
        {d.lista.map((s) => {
          const e = eventoDe(s.eventoId);
          return (
            <Tarjeta key={s.id} className="p-5 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[220px]">
                <Persona usuario={d.usuarios.get(s.usuarioId)} id={s.usuarioId} />
              </div>
              <div className="flex-1 min-w-[220px]">
                <p className="text-sm font-medium text-texto">{e?.titulo ?? `Evento #${s.eventoId}`}</p>
                <p className="text-xs text-texto-2">
                  {e ? `${textoFechas(e)} · ` : ''}Pedida el {fechaHora(s.fechaSolicitud)}
                </p>
              </div>
              <div className="flex gap-2">
                <Boton variante="peligro" tamano="sm" icono="close" onClick={() => (setMotivo(''), setResolver({ s, aceptar: false }))}>
                  Denegar
                </Boton>
                <Boton tamano="sm" icono="check" onClick={() => (setMotivo(''), setResolver({ s, aceptar: true }))}>
                  Aceptar
                </Boton>
              </div>
            </Tarjeta>
          );
        })}
      </div>

      <Modal abierto={!!resolver} onCerrar={() => !trabajando && setResolver(null)}>
        {resolver && (
          <div className="p-6">
            <span className={`size-12 rounded-full grid place-items-center mb-4 ${resolver.aceptar ? 'bg-exito-tinte text-exito' : 'bg-peligro-tinte text-peligro'}`}>
              <Icono nombre={resolver.aceptar ? 'how_to_reg' : 'block'} className="text-[24px]" />
            </span>
            <h2 className="font-titulo text-lg font-semibold text-texto">{resolver.aceptar ? '¿Aceptar la solicitud?' : '¿Denegar la solicitud?'}</h2>
            <p className="text-sm text-texto-2 mt-1 mb-4">
              {resolver.aceptar
                ? 'Se crea su inscripción al evento. Si el cupo está lleno, queda en lista de espera.'
                : 'La persona verá tu motivo en sus solicitudes.'}
            </p>
            <Campo etiqueta="Motivo" ayuda="Opcional. Máximo 500 caracteres.">
              <AreaTexto rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={resolver.aceptar ? 'Ej. Bienvenido al evento' : 'Ej. El evento es solo para estudiantes de sistemas'} />
            </Campo>
            <div className="flex justify-end gap-2 mt-6">
              <Boton variante="secundario" onClick={() => setResolver(null)} disabled={trabajando}>
                Cancelar
              </Boton>
              <Boton variante={resolver.aceptar ? 'primario' : 'peligro'} cargando={trabajando} onClick={enviar}>
                {resolver.aceptar ? 'Aceptar solicitud' : 'Denegar solicitud'}
              </Boton>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function Inscritos() {
  const { sesion } = useAuth();
  const [pestana, setPestana] = useState('evento');
  const [mensaje, setMensaje] = useState(null);
  const eventos = useDatos(() => listarEventos({}, sesion.token).catch(() => null), [], 'inscritos-eventos');
  const solicitudes = useDatos(() => cargarSolicitudes(sesion.token), []);
  const avisar = (tipo, texto) => setMensaje({ tipo, texto, id: Date.now() });

  return (
    <>
      <TituloPagina titulo="Inscritos" subtitulo="Quién se inscribió a cada evento, su asistencia y las solicitudes por revisar.">
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
      </TituloPagina>

      <div className="mb-4">
        <Pestanas
          valor={pestana}
          onChange={setPestana}
          opciones={[
            { valor: 'evento', texto: 'Por evento' },
            { valor: 'solicitudes', texto: 'Solicitudes pendientes', cuenta: solicitudes.datos ? solicitudes.datos.lista.length : null },
          ]}
        />
      </div>

      {eventos.cargando && eventos.datos === null ? (
        <Tarjeta>
          <EsqueletoTabla filas={5} columnas={5} />
        </Tarjeta>
      ) : pestana === 'evento' ? (
        <PorEvento eventos={eventos.datos} avisar={avisar} />
      ) : (
        <Solicitudes datos={solicitudes} eventos={eventos.datos} avisar={avisar} />
      )}
    </>
  );
}
