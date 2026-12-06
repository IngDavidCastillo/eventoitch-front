// Panel principal. Administradores y organizadores ven la operacion de la semana;
// estudiantes, docentes e invitados ven su credencial y lo que pasa en el campus.
// Todo sale de ms-agenda (reservas), ms-usuarios (perfil y usuarios) y, si responde, ms-espacios / ms-eventos.
import QrCredencial from '../components/QrCredencial';
import { miCredencialQr } from '../api/auth';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNuevaReserva } from '../components/layout/Shell';
import useReservas from '../hooks/useReservas';
import useDatos from '../hooks/useDatos';
import Contador from '../components/Contador';
import ClimaPanel from '../components/ClimaPanel';
import ClimaActual from '../components/ClimaActual';
import useRecargaAlCrear from '../hooks/useRecargaAlCrear';
import { listarUsuarios } from '../api/usuarios';
import Icono from '../components/Icono';
import { Aviso, Boton, Esqueleto, EsqueletoTabla, Estado, ErrorServicio, EncabezadoTarjeta, Tarjeta, Vacio, Avatar } from '../components/ui';
import { ROLES_QUE_RESERVAN, documento, folio, nombreCompleto, nombreEspacio, nombreEvento, nombreTipo, saludo } from '../utils/formato';
import { estadoVisible, fechaCorta, fechaLarga, haceCuanto, horas, hoyIso, lunesDe, sumarDias, textoHoras } from '../utils/fechas';
import { useEffect, useState } from 'react';
import ImagenEspacio from '../components/ImagenEspacio';
import { servidorEspacios } from '../api/espacios';

const HORAS_HABILES = 40; // 8 h x 5 dias, como en el diseno

function Kpi({ titulo, valor, detalle, chip, cargando }) {
  return (
    <Tarjeta className="p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-texto-2">{titulo}</p>
        {chip}
      </div>
      {cargando ? (
        <Esqueleto className="h-8 w-20 mt-3" />
      ) : (
        <p className="aparecer font-titulo text-[32px] font-semibold text-texto mt-2 tabular leading-tight">
          <Contador valor={valor} />
        </p>
      )}
      <p className="text-xs text-texto-2 mt-1">{detalle}</p>
    </Tarjeta>
  );
}

// Nivel de cada espacio: decide el color de su barra
const NIVELES = [
  { clave: 'alta', min: 70, nombre: 'Alta demanda (70% o más)', degradado: 'linear-gradient(90deg, var(--color-marino) 0%, var(--color-info) 100%)', texto: 'text-marino' },
  { clave: 'media', min: 35, nombre: 'Demanda media', degradado: 'linear-gradient(90deg, var(--color-info) 0%, #67e3f9 100%)', texto: 'text-info-texto' },
  { clave: 'baja', min: 0, nombre: 'Poca demanda', degradado: 'linear-gradient(90deg, var(--color-exito) 0%, #a6f4c5 100%)', texto: 'text-exito-texto' },
];
const nivelDe = (pct) => NIVELES.find((n) => pct >= n.min);

// Se activa un momento despues de montar, para que las barras y el anillo crezcan desde 0
// (setTimeout y no requestAnimationFrame: este se pausa si la pestana no se ve y las barras se quedarian en 0)
function useArranque(dep) {
  const [listo, setListo] = useState(false);
  useEffect(() => {
    setListo(false);
    const t = setTimeout(() => setListo(true), 60);
    return () => clearTimeout(t);
  }, [dep]);
  return listo;
}

// Anillo con el promedio de ocupacion de los espacios disponibles
function Anillo({ pct, listo }) {
  const r = 52;
  const largo = 2 * Math.PI * r;
  return (
    <div className="relative size-[132px] shrink-0">
      <svg viewBox="0 0 132 132" className="size-full -rotate-90">
        <defs>
          <linearGradient id="anillo-ocupacion" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-oro)" />
            <stop offset="100%" stopColor="var(--color-info)" />
          </linearGradient>
        </defs>
        <circle cx="66" cy="66" r={r} fill="none" stroke="var(--color-borde)" strokeOpacity="0.6" strokeWidth="12" />
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="url(#anillo-ocupacion)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={largo}
          strokeDashoffset={listo ? largo * (1 - Math.min(pct, 100) / 100) : largo}
          className="anillo-avance"
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="font-titulo text-[28px] font-semibold text-texto tabular leading-none">
          <Contador valor={`${pct}%`} />
        </p>
        <p className="text-[11px] text-texto-2 mt-1">ocupación</p>
      </div>
    </div>
  );
}

function Ocupacion({ espacios, reservas, servidor }) {
  const filas = espacios
    .map((e) => {
      const hrs = reservas.filter((r) => r.espacioId === e.id && r.estado === 'RESERVADA').reduce((s, r) => s + horas(r.horaInicio, r.horaFin), 0);
      return { e, hrs, pct: Math.min(100, Math.round((hrs / HORAS_HABILES) * 100)), mant: e.estado === 'MANTENIMIENTO' };
    })
    .sort((a, b) => a.mant - b.mant || b.hrs - a.hrs); // los mas pedidos arriba, los de mantenimiento al final
  const listo = useArranque(filas.map((f) => `${f.e.id}:${f.pct}`).join());

  if (filas.length === 0) {
    return <Vacio icono="location_city" titulo="Sin espacios">Cuando haya espacios registrados, aquí verás su ocupación.</Vacio>;
  }

  const activos = filas.filter((f) => !f.mant);
  const total = activos.reduce((s, f) => s + f.hrs, 0);
  const promedio = activos.length ? Math.round((total / (activos.length * HORAS_HABILES)) * 100) : 0;
  const top = activos[0];
  const altos = activos.filter((f) => f.pct >= 70).length;

  return (
    <div className="px-5 pb-5">
      <div className="aparecer relative overflow-hidden flex flex-col sm:flex-row items-center gap-6 rounded-2xl border border-borde bg-gradient-to-br from-marino-tinte via-superficie to-oro-tinte p-5 mb-5">
        <span className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-info/10 blur-2xl" aria-hidden="true" />
        <Anillo pct={promedio} listo={listo} />
        <div className="relative grid grid-cols-2 gap-x-6 gap-y-4 flex-1 w-full">
          <div>
            <p className="etiqueta text-texto-2">Horas apartadas</p>
            <p className="font-titulo text-xl font-semibold text-texto tabular mt-0.5">{textoHoras(total)}</p>
          </div>
          <div>
            <p className="etiqueta text-texto-2">Alta demanda</p>
            <p className="font-titulo text-xl font-semibold text-texto tabular mt-0.5">
              <Contador valor={altos} /> <span className="text-sm font-normal text-texto-2">de {activos.length} espacios</span>
            </p>
          </div>
          <div className="col-span-2">
            <p className="etiqueta text-texto-2">El más solicitado</p>
            {top && top.hrs > 0 ? (
              <p className="flex items-center gap-2 mt-1 text-sm font-semibold text-texto min-w-0">
                <Icono nombre="trending_up" className="text-[18px] text-oro" />
                <span className="truncate">{top.e.nombre}</span>
                <span className="text-xs font-normal text-texto-2 shrink-0">· {textoHoras(top.hrs)}</span>
              </p>
            ) : (
              <p className="text-sm text-texto-2 mt-1">Todavía no hay reservas esta semana</p>
            )}
          </div>
        </div>
      </div>

      <ul className="escalonado space-y-0.5">
        {filas.map(({ e, hrs, pct, mant }, i) => {
          const nivel = nivelDe(pct);
          const retraso = `${200 + i * 110}ms`;
          return (
            <li key={e.id} className="group rounded-xl px-2 py-2.5 -mx-2 transition-colors hover:bg-lienzo">
              <div className="flex items-center gap-3">
                <ImagenEspacio
                  servidor={servidor}
                  espacio={e}
                  className={`size-11 rounded-xl ring-1 ring-borde transition-transform duration-300 group-hover:scale-110 ${mant ? 'grayscale opacity-60' : ''}`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={`text-sm font-semibold truncate ${mant ? 'text-tenue' : 'text-texto'}`}>
                      {e.nombre}
                      {e.capacidad && <span className="text-xs text-texto-2 font-normal"> · {e.capacidad} pers.</span>}
                    </p>
                    {mant ? (
                      <Estado valor="MANTENIMIENTO" punto={false} />
                    ) : (
                      <p className="text-xs tabular text-texto-2 shrink-0 whitespace-nowrap">
                        {textoHoras(hrs)} <span className="text-tenue">de {HORAS_HABILES} h</span>
                        <b className={`ml-2 text-sm ${nivel.texto}`}>
                          <Contador valor={`${pct}%`} />
                        </b>
                      </p>
                    )}
                  </div>
                  <div className={`relative mt-2 h-2.5 rounded-full overflow-hidden transition-[height] duration-300 group-hover:h-3.5 ${mant ? 'rayado bg-borde-suave' : 'bg-borde-suave'}`}>
                    {!mant && (
                      <div
                        className="barra-ocupacion absolute inset-y-0 left-0 rounded-full overflow-hidden"
                        style={{ width: listo ? `${hrs > 0 ? Math.max(pct, 3) : 0}%` : '0%', background: nivel.degradado, transitionDelay: retraso }}
                      >
                        {hrs > 0 && <span className="destello-barra" style={{ animationDelay: `calc(${retraso} + 1.1s)` }} />}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 pt-4 border-t border-borde flex flex-wrap gap-x-5 gap-y-2 text-xs text-texto-2">
        {NIVELES.map((n) => (
          <span key={n.clave} className="flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full" style={{ background: n.degradado }} /> {n.nombre}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded-full rayado bg-borde" /> En mantenimiento
        </span>
      </div>
    </div>
  );
}

function Hoy({ reservas, espacios, eventos }) {
  const hoy = reservas.filter((r) => r.fecha === hoyIso() && r.estado === 'RESERVADA');
  return (
    <Tarjeta className="flex flex-col">
      <EncabezadoTarjeta titulo={`Hoy · ${fechaCorta(hoyIso())}`} subtitulo={`${hoy.length} ${hoy.length === 1 ? 'actividad programada' : 'actividades programadas'}`} />
      {hoy.length === 0 ? (
        <Vacio icono="event_busy" titulo="Sin reservas hoy">Los espacios están libres todo el día.</Vacio>
      ) : (
        <ol className="px-5 pb-2 flex-1">
          {hoy.map((r, i) => (
            <li key={r.id} className="relative pl-6 pb-5">
              {i < hoy.length - 1 && <span className="absolute left-[5px] top-4 bottom-0 w-px bg-borde" />}
              <span className="absolute left-0 top-1 size-[11px] rounded-full border-2 border-marino bg-superficie" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-marino tabular">
                  {r.horaInicio} – {r.horaFin}
                </p>
                <span className="rounded border border-borde px-1.5 py-0.5 text-[11px] text-texto-2">{nombreEspacio(espacios, r.espacioId)}</span>
              </div>
              <p className="font-medium text-texto mt-1">{nombreEvento(eventos, r.eventoId)}</p>
            </li>
          ))}
        </ol>
      )}
      <Link to="/agenda" className="mt-auto border-t border-borde px-5 py-3 text-sm font-semibold text-marino hover:bg-borde-suave text-center">
        Ver agenda completa →
      </Link>
    </Tarjeta>
  );
}

function UltimasReservas({ reservas, espacios, eventos }) {
  const ultimas = [...reservas].sort((a, b) => (b.fechaCreacion ?? '').localeCompare(a.fechaCreacion ?? '')).slice(0, 6);
  return (
    <Tarjeta>
      <EncabezadoTarjeta titulo="Últimas reservas registradas" subtitulo="Las más recientes de esta semana y la siguiente">
        <Link to="/reservas" className="text-sm font-semibold text-marino hover:underline">
          Ver todas ({reservas.length})
        </Link>
      </EncabezadoTarjeta>
      {ultimas.length === 0 ? (
        <Vacio icono="event_note" titulo="Todavía no hay reservas" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-borde bg-lienzo text-left etiqueta text-[11px] text-texto-2">
                <th className="px-5 py-3">Folio</th>
                <th className="px-3 py-3">Fecha</th>
                <th className="px-3 py-3">Horario</th>
                <th className="px-3 py-3">Espacio</th>
                <th className="px-3 py-3">Evento</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-5 py-3 text-right">Creada</th>
              </tr>
            </thead>
            <tbody className="escalonado">
              {ultimas.map((r) => (
                <tr key={r.id} className="border-b border-borde-suave last:border-0 hover:bg-lienzo">
                  <td className="px-5 py-3 font-mono text-xs text-texto-2 whitespace-nowrap">{folio(r)}</td>
                  <td className="px-3 py-3 whitespace-nowrap tabular">{fechaCorta(r.fecha)}</td>
                  <td className="px-3 py-3 whitespace-nowrap tabular">
                    {r.horaInicio} – {r.horaFin}
                  </td>
                  <td className="px-3 py-3">{nombreEspacio(espacios, r.espacioId)}</td>
                  <td className="px-3 py-3">{nombreEvento(eventos, r.eventoId)}</td>
                  <td className="px-3 py-3">
                    <Estado valor={estadoVisible(r)} />
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-texto-2 whitespace-nowrap">{haceCuanto(r.fechaCreacion)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Tarjeta>
  );
}

function Credencial({ perfil, rol }) {
  const { sesion } = useAuth();
  const doc = documento(perfil);
  return (
    <div className="rounded-2xl bg-marca text-white p-6 relative overflow-hidden">
      <div className="absolute -right-16 -top-16 size-48 rounded-full border border-white/10" />
      <p className="etiqueta text-oro-claro flex items-center gap-2">
        <Icono nombre="verified" className="text-[16px]" /> Credencial digital ITCH
      </p>
      <div className="flex items-center gap-4 mt-5">
        <Avatar perfil={perfil} tamano="size-14" className="ring-2 ring-white/25 text-base" />
        <div>
          <p className="font-titulo text-lg font-semibold">{nombreCompleto(perfil)}</p>
          <p className="text-sm text-white/70">{nombreTipo(rol)}</p>
        </div>
      </div>
      <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-white/55 text-xs">{doc.etiqueta}</p>
          <p className="font-mono tabular mt-0.5">{doc.valor}</p>
        </div>
        <div>
          <p className="text-white/55 text-xs">Estado</p>
          <p className="mt-0.5 flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-exito" /> {perfil.estado === 'INACTIVO' ? 'Inactivo' : 'Activo'}
          </p>
        </div>
      </div>
      {/* QR de identidad: quien lo escanea con su celular ve si la credencial es valida (pagina /verificar) */}
      <div className="mt-5 pt-4 border-t border-white/15 flex flex-col items-center">
        <QrCredencial pedirCodigo={() => miCredencialQr(sesion.token)} tamano={150} claro />
        <p className="text-[11px] text-white/55 mt-1 text-center">Muestra este QR para comprobar que eres tú</p>
      </div>
    </div>
  );
}

export default function Panel() {
  const { sesion, perfil } = useAuth();
  const { abrir } = useNuevaReserva();
  const lunes = lunesDe(hoyIso());
  const datos = useReservas(lunes, sumarDias(lunes, 13), { conLiberadas: false });
  const esAdmin = sesion.rol === 'ADMINISTRADOR';
  const gestiona = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const servidor = useDatos(() => servidorEspacios(), []).datos;
  const usuarios = useDatos(() => (esAdmin ? listarUsuarios({ estado: 'ACTIVO' }, sesion.token) : Promise.resolve(null)), [esAdmin, sesion.token]);

  // recargar al crear una reserva desde el panel lateral
  useRecargaAlCrear(datos.recargar);

  const d = datos.datos;
  const semana = d ? d.reservas.filter((r) => r.fecha >= lunes && r.fecha <= sumarDias(lunes, 6)) : [];
  const espaciosOk = d ? d.espacios.filter((e) => e.estado !== 'MANTENIMIENTO') : [];
  const totalHrs = semana.reduce((s, r) => s + horas(r.horaInicio, r.horaFin), 0);
  const ocupacion = espaciosOk.length ? Math.round((totalHrs / (espaciosOk.length * HORAS_HABILES)) * 100) : 0;
  const eventosSemana = new Set(semana.map((r) => r.eventoId)).size;
  const enMantenimiento = d?.espacios.filter((e) => e.estado === 'MANTENIMIENTO') ?? [];
  const proximas = d ? d.reservas.filter((r) => r.fecha >= hoyIso()).slice(0, 5) : [];

  return (
    <>
      {enMantenimiento.length > 0 && (
        <Aviso tipo="aviso" titulo="Alerta de disponibilidad de instalaciones" className="mb-6">
          {enMantenimiento.map((e) => e.nombre).join(', ')} {enMantenimiento.length === 1 ? 'está' : 'están'} en mantenimiento. No se pueden reservar hasta que vuelvan a estar disponibles.
        </Aviso>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-titulo text-2xl md:text-[28px] font-semibold text-texto">
            {saludo()}, {perfil?.nombre ?? ''}
          </h1>
          <p className="text-sm text-texto-2 mt-1 first-letter:uppercase">{fechaLarga(hoyIso())} · Campus Chilpancingo</p>
        </div>
        {gestiona && (
          <Boton icono="add" onClick={() => abrir()}>
            Nueva reserva
          </Boton>
        )}
      </div>

      <ClimaActual className="mb-6" />

      {datos.error && !d ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de agenda" mensaje={datos.error.message} onReintentar={datos.recargar} />
        </Tarjeta>
      ) : gestiona ? (
        <>
          <div className="escalonado grid grid-cols-2 xl:grid-cols-4 gap-4">
            {esAdmin ? (
              <Kpi titulo="Usuarios activos" valor={usuarios.datos?.length ?? '—'} detalle="Cuentas con estado ACTIVO" cargando={usuarios.cargando && !usuarios.datos} />
            ) : (
              <Kpi titulo="Espacios disponibles" valor={espaciosOk.length} detalle={`${enMantenimiento.length} en mantenimiento`} cargando={!d} />
            )}
            <Kpi titulo="Reservas esta semana" valor={semana.length} detalle={`${textoHoras(totalHrs)} apartadas`} cargando={!d} />
            <Kpi
              titulo="Ocupación de espacios"
              valor={`${ocupacion}%`}
              detalle={`Promedio sobre ${HORAS_HABILES} hrs hábiles`}
              cargando={!d}
              chip={ocupacion >= 70 && <span className="rounded-md border border-oro-borde bg-oro-tinte px-2 py-0.5 text-[11px] font-semibold text-oro-texto">Alta</span>}
            />
            <Kpi titulo="Eventos esta semana" valor={eventosSemana} detalle="Con al menos una reserva" cargando={!d} />
          </div>

          <div className="grid xl:grid-cols-3 gap-6 mt-6">
            <Tarjeta className="xl:col-span-2">
              <EncabezadoTarjeta titulo="Ocupación por espacio esta semana" subtitulo={`Horas reservadas frente a ${HORAS_HABILES} hrs hábiles por espacio`} />
              {d ? <Ocupacion espacios={d.espacios} reservas={semana} servidor={servidor} /> : <EsqueletoTabla filas={4} columnas={2} />}
            </Tarjeta>
            {d ? <Hoy reservas={d.reservas} espacios={d.espacios} eventos={d.eventos} /> : <Tarjeta><EsqueletoTabla filas={4} columnas={1} /></Tarjeta>}
          </div>

          <div className="grid xl:grid-cols-3 gap-6 mt-6">
            <div className="xl:col-span-2 min-w-0">{d ? <UltimasReservas reservas={d.reservas} espacios={d.espacios} eventos={d.eventos} /> : <Tarjeta><EsqueletoTabla /></Tarjeta>}</div>
            <ClimaPanel />
          </div>
        </>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            {perfil && <Credencial perfil={perfil} rol={sesion.rol} />}
            <Tarjeta className="p-5">
              <p className="etiqueta text-texto-2">Resumen de la semana</p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-lg bg-lienzo p-3">
                  <p className="font-titulo text-2xl font-semibold tabular">{d ? semana.length : '—'}</p>
                  <p className="text-xs text-texto-2">Reservas en el campus</p>
                </div>
                <div className="rounded-lg bg-lienzo p-3">
                  <p className="font-titulo text-2xl font-semibold tabular">{d ? eventosSemana : '—'}</p>
                  <p className="text-xs text-texto-2">Eventos programados</p>
                </div>
              </div>
            </Tarjeta>
            <ClimaPanel />
          </div>
          <Tarjeta className="lg:col-span-2">
            <EncabezadoTarjeta titulo="Próximas actividades en el campus" subtitulo="Espacios reservados para eventos">
              <Link to="/agenda" className="text-sm font-semibold text-marino hover:underline">
                Ver agenda
              </Link>
            </EncabezadoTarjeta>
            {!d ? (
              <EsqueletoTabla filas={4} columnas={3} />
            ) : proximas.length === 0 ? (
              <Vacio icono="event_busy" titulo="No hay actividades próximas">Cuando se reserve un espacio aparecerá aquí.</Vacio>
            ) : (
              <ul className="escalonado px-5 pb-5 space-y-3">
                {proximas.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 rounded-xl border border-borde p-4">
                    <div className="w-14 text-center rounded-lg border border-borde py-1.5">
                      <p className="font-titulo text-lg font-semibold leading-none tabular">{Number(r.fecha.slice(8))}</p>
                      <p className="etiqueta text-[10px] text-texto-2 mt-1">{fechaCorta(r.fecha).split(' ').pop()}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-texto truncate">{nombreEvento(d.eventos, r.eventoId)}</p>
                      <p className="text-sm text-texto-2 flex flex-wrap gap-x-4">
                        <span className="flex items-center gap-1"><Icono nombre="location_on" className="text-[16px]" />{nombreEspacio(d.espacios, r.espacioId)}</span>
                        <span className="flex items-center gap-1 tabular"><Icono nombre="schedule" className="text-[16px]" />{r.horaInicio} – {r.horaFin}</span>
                      </p>
                    </div>
                    <Estado valor={estadoVisible(r)} />
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      )}

      {d && !d.espaciosEnLinea && (
        <p className="mt-6 text-xs text-texto-2 flex items-center gap-1.5">
          <Icono nombre="info" className="text-[16px]" />
          ms-espacios no respondió: los espacios se muestran por su número.
        </p>
      )}
    </>
  );
}

