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
import ClimaPanel from '../components/ClimaPanel';
import ClimaActual from '../components/ClimaActual';
import useRecargaAlCrear from '../hooks/useRecargaAlCrear';
import { listarUsuarios } from '../api/usuarios';
import Icono from '../components/Icono';
import Contador from '../components/Contador';
import { Aviso, Boton, Indicador, EsqueletoTabla, Estado, ErrorServicio, EncabezadoTarjeta, Tarjeta, Vacio, Avatar } from '../components/ui';
import { ROLES_QUE_RESERVAN, documento, folio, nombreCompleto, nombreEspacio, nombreEvento, nombreTipo, saludo } from '../utils/formato';
import { estadoVisible, fechaCorta, fechaLarga, haceCuanto, horas, hoyIso, lunesDe, sumarDias, textoHoras } from '../utils/fechas';
import { useEffect, useState } from 'react';
import ImagenEspacio from '../components/ImagenEspacio';
import { servidorEspacios } from '../api/espacios';

const HORAS_HABILES = 40; // 8 h x 5 dias, como en el diseno

// (dic-2026) Tarjeta de numero del rediseno: la misma de Usuarios, con icono de color
function Kpi({ titulo, valor, detalle, chip, cargando, icono, tono }) {
  return <Indicador titulo={titulo} valor={valor} detalle={detalle} extra={chip} cargando={cargando} icono={icono} tono={tono} />;
}

// Nivel de cada espacio: decide el color de su barra
const NIVELES = [
  { clave: 'alta', min: 70, nombre: 'Alta demanda (70% o más)', degradado: 'linear-gradient(90deg, var(--color-marino) 0%, var(--color-info) 100%)', degradadoVertical: 'linear-gradient(0deg, var(--color-marino) 0%, var(--color-info) 100%)', texto: 'text-marino' },
  { clave: 'media', min: 35, nombre: 'Demanda media', degradado: 'linear-gradient(90deg, var(--color-info) 0%, #67e3f9 100%)', degradadoVertical: 'linear-gradient(0deg, var(--color-info) 0%, #67e3f9 100%)', texto: 'text-info-texto' },
  { clave: 'baja', min: 0, nombre: 'Poca demanda', degradado: 'linear-gradient(90deg, var(--color-exito) 0%, #a6f4c5 100%)', degradadoVertical: 'linear-gradient(0deg, var(--color-exito) 0%, #a6f4c5 100%)', texto: 'text-exito-texto' },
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

      {/* Grafica vertical: una columna por espacio que crece desde abajo */}
      <div className="relative">
        {/* Lineas guia de 25 en 25 % */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[220px]" aria-hidden="true">
          {[100, 75, 50, 25, 0].map((v) => (
            <div key={v} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${v}%` }}>
              <span className="w-8 shrink-0 text-right text-[10px] tabular text-tenue translate-y-1/2">{v}%</span>
              <span className={`h-px flex-1 translate-y-1/2 ${v === 0 ? 'bg-borde' : 'border-t border-dashed border-borde/70'}`} />
            </div>
          ))}
          {/* Linea de alta demanda (70%) */}
          <div className="absolute inset-x-0 flex items-center pl-10" style={{ bottom: '70%' }}>
            <span className="h-px flex-1 translate-y-1/2 bg-oro/60" />
            <span className="translate-y-1/2 rounded-full bg-oro-tinte border border-oro-borde px-1.5 text-[10px] font-semibold text-oro-texto">70%</span>
          </div>
        </div>

        <ul className="relative flex gap-3 pl-10 overflow-x-auto scroll-fino pb-1">
          {filas.map(({ e, hrs, pct, mant }, i) => {
            const nivel = nivelDe(pct);
            const retraso = `${250 + i * 120}ms`;
            const alto = hrs > 0 ? Math.max(pct, 3) : 0;
            return (
              <li key={e.id} className="group flex-1 min-w-[76px] max-w-[120px] flex flex-col items-center">
                <div className="relative h-[220px] w-full flex items-end justify-center">
                  {mant ? (
                    <div className="rayado h-full w-11 rounded-t-xl bg-borde-suave border border-dashed border-borde grid place-items-center">
                      <Icono nombre="construction" className="text-[20px] text-tenue" />
                    </div>
                  ) : (
                    <>
                      {/* Etiqueta con el % que sube junto con la columna */}
                      <span
                        className="columna-etiqueta absolute z-[1] left-1/2 -translate-x-1/2 mb-1.5 rounded-md bg-superficie px-1.5 py-0.5 text-xs font-bold tabular shadow-sm ring-1 ring-borde whitespace-nowrap"
                        style={{ bottom: listo ? `${alto}%` : '0%', transitionDelay: retraso }}
                      >
                        <span className={nivel.texto}>
                          <Contador valor={`${pct}%`} />
                        </span>
                      </span>
                      {/* Fondo de la columna (hasta 100%) */}
                      <div className="absolute bottom-0 h-full w-11 rounded-t-xl bg-borde-suave/70" />
                      <div
                        className="columna-ocupacion relative w-11 rounded-t-xl overflow-hidden transition-[filter] duration-300 group-hover:brightness-110"
                        style={{ height: listo ? `${alto}%` : '0%', background: nivel.degradadoVertical, transitionDelay: retraso }}
                      >
                        {hrs > 0 && <span className="destello-columna" style={{ animationDelay: `calc(${retraso} + 1.3s)` }} />}
                      </div>
                      {/* Detalle al pasar el mouse */}
                      <span className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-lg bg-marino-noche px-2.5 py-1.5 text-[11px] text-white shadow-lg opacity-0 transition-opacity duration-200 group-hover:opacity-100 whitespace-nowrap z-10">
                        {textoHoras(hrs)} de {HORAS_HABILES} h
                      </span>
                    </>
                  )}
                </div>
                <ImagenEspacio
                  servidor={servidor}
                  espacio={e}
                  className={`mt-3 size-10 rounded-full ring-2 ring-superficie shadow transition-transform duration-300 group-hover:scale-110 ${mant ? 'grayscale opacity-60' : ''}`}
                  icono="text-[18px]"
                />
                <p className={`mt-1.5 w-full text-center text-xs font-semibold leading-tight line-clamp-2 ${mant ? 'text-tenue' : 'text-texto'}`} title={e.nombre}>
                  {e.nombre}
                </p>
                <p className="text-[11px] text-texto-2 tabular">{mant ? 'Mantenimiento' : textoHoras(hrs)}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-5 pt-4 border-t border-borde flex flex-wrap gap-x-5 gap-y-2 text-xs text-texto-2">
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
              <tr className="bg-borde-suave/40 text-left etiqueta text-[11px] text-texto-2">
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
                <tr key={r.id} className="border-b border-borde-suave last:border-0 hover:bg-superficie/50">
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
              <Kpi icono="group" titulo="Usuarios activos" valor={usuarios.datos?.length ?? '—'} detalle="Cuentas con estado ACTIVO" cargando={usuarios.cargando && !usuarios.datos} />
            ) : (
              <Kpi icono="meeting_room" tono="exito" titulo="Espacios disponibles" valor={espaciosOk.length} detalle={`${enMantenimiento.length} en mantenimiento`} cargando={!d} />
            )}
            <Kpi icono="event_available" tono="info" titulo="Reservas esta semana" valor={semana.length} detalle={`${textoHoras(totalHrs)} apartadas`} cargando={!d} />
            <Kpi
              icono="donut_large"
              tono="oro"
              titulo="Ocupación de espacios"
              valor={`${ocupacion}%`}
              detalle={`Promedio sobre ${HORAS_HABILES} hrs hábiles`}
              cargando={!d}
              chip={ocupacion >= 70 && <span className="rounded-md border border-oro-borde bg-oro-tinte px-2 py-0.5 text-[11px] font-semibold text-oro-texto">Alta</span>}
            />
            <Kpi icono="celebration" tono="exito" titulo="Eventos esta semana" valor={eventosSemana} detalle="Con al menos una reserva" cargando={!d} />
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
                <div className="vidrio-sutil rounded-2xl p-3">
                  <p className="font-titulo text-2xl font-semibold tabular">{d ? semana.length : '—'}</p>
                  <p className="text-xs text-texto-2">Reservas en el campus</p>
                </div>
                <div className="vidrio-sutil rounded-2xl p-3">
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
                  <li key={r.id} className="flex items-center gap-3 sm:gap-4 vidrio-sutil elevar rounded-2xl p-3 sm:p-4">
                    <div className="w-14 shrink-0 text-center rounded-xl bg-marino-tinte text-marino py-1.5">
                      <p className="font-titulo text-lg font-semibold leading-none tabular">{Number(r.fecha.slice(8))}</p>
                      <p className="etiqueta text-[10px] text-texto-2 mt-1">{fechaCorta(r.fecha).split(' ').pop()}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-texto truncate">{nombreEvento(d.eventos, r.eventoId)}</p>
                      <p className="text-sm text-texto-2 flex flex-wrap gap-x-4">
                        <span className="flex items-center gap-1"><Icono nombre="location_on" className="text-[16px]" />{nombreEspacio(d.espacios, r.espacioId)}</span>
                        <span className="flex items-center gap-1 tabular"><Icono nombre="schedule" className="text-[16px]" />{r.horaInicio} – {r.horaFin}</span>
                      </p>
                      {/* En celular el estado va debajo, para que el nombre del evento tenga espacio */}
                      <div className="sm:hidden mt-1.5"><Estado valor={estadoVisible(r)} /></div>
                    </div>
                    <div className="hidden sm:block shrink-0"><Estado valor={estadoVisible(r)} /></div>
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

