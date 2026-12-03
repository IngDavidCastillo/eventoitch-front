// Tarjeta grande "El tiempo actual" para el panel: clima de este momento en el campus (ms-clima, GET /actual).
// Se actualiza sola cada 10 minutos (ms-clima tambien lo guarda 10 min, asi que no gasta llamadas a OpenWeather).
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { climaActual } from '../api/misServicios';
import { CIUDAD_CAMPUS, COORDENADAS_CAMPUS, kmh, mensajeClima, primeraMayuscula } from '../utils/clima';
import Icono from './Icono';
import { Boton, Esqueleto, Globo } from './ui';

const CADA_MS = 10 * 60 * 1000;

// Codigo de OpenWeather ("01d", "10n"...) -> icono de Material Symbols y su color
function icono(codigo = '') {
  const noche = codigo.endsWith('n');
  const grupo = codigo.slice(0, 2);
  if (grupo === '01') return noche ? ['clear_night', 'text-white'] : ['sunny', 'text-oro-claro'];
  if (grupo === '02') return [noche ? 'partly_cloudy_night' : 'partly_cloudy_day', 'text-oro-claro'];
  if (grupo === '03' || grupo === '04') return ['cloud', 'text-white'];
  if (grupo === '09' || grupo === '10') return ['rainy', 'text-white'];
  if (grupo === '11') return ['thunderstorm', 'text-white'];
  if (grupo === '13') return ['weather_snowy', 'text-white'];
  if (grupo === '50') return ['foggy', 'text-white'];
  return ['device_thermostat', 'text-white'];
}

// Frase corta como la del clima de Windows
function resumen(c) {
  const g = (c.icono ?? '').slice(0, 2);
  let cielo;
  if (g === '11') cielo = 'Hay tormenta eléctrica en la zona';
  else if ((g === '09' || g === '10') && (c.lluviaUltimaHora ?? 0) < 0.3) cielo = 'Hay llovizna o lluvia muy ligera en la zona';
  else if (g === '09' || g === '10') cielo = `Está lloviendo en la zona (${c.lluviaUltimaHora} mm en la última hora)`;
  else if ((c.nubosidad ?? 0) < 20) cielo = 'El cielo está principalmente despejado';
  else if ((c.nubosidad ?? 0) < 60) cielo = 'Hay nubes dispersas';
  else cielo = 'El cielo está mayormente nublado';
  const min = c.temperaturaMin != null ? Math.round(c.temperaturaMin) : null;
  const max = c.temperaturaMax != null ? Math.round(c.temperaturaMax) : null;
  // Si la minima y la maxima son iguales no aporta nada (OpenWeather a veces manda el mismo valor)
  const rango = min != null && max != null && min !== max ? ` Temperatura entre ${min}° y ${max}°.` : '';
  return `${cielo}.${rango}`;
}

const hora24 = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '—');
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : '—');

function Dato({ titulo, ayuda, children }) {
  return (
    <div>
      <p className="text-xs text-white/70 flex items-center gap-1">
        {titulo}
        <Globo texto={ayuda}>
          <Icono nombre="info" className="text-[14px] text-white/50 cursor-help" />
        </Globo>
      </p>
      <p className="text-base font-semibold tabular mt-0.5 flex items-center gap-1">{children}</p>
    </div>
  );
}

export default function ClimaActual({ className = '' }) {
  const { sesion } = useAuth();
  const datos = useDatos(() => climaActual(CIUDAD_CAMPUS, sesion.token, COORDENADAS_CAMPUS), [sesion.token], 'clima-actual');
  const { recargar } = datos;
  const c = datos.datos;

  useEffect(() => {
    const reloj = setInterval(() => document.visibilityState === 'visible' && recargar(), CADA_MS);
    return () => clearInterval(reloj);
  }, [recargar]);

  if (datos.error && !c)
    return (
      <section className={`rounded-2xl border border-borde bg-superficie p-5 flex flex-wrap items-center gap-4 ${className}`}>
        <span className="grid place-items-center size-11 rounded-full bg-peligro-tinte text-peligro">
          <Icono nombre="cloud_off" className="text-[22px]" />
        </span>
        <div className="flex-1 min-w-[200px]">
          <p className="font-titulo font-semibold text-texto">No se pudo cargar el tiempo actual</p>
          <p className="text-sm text-texto-2">{mensajeClima(datos.error, 'consultar el clima actual')}</p>
        </div>
        <Boton variante="secundario" icono="refresh" onClick={recargar}>
          Reintentar
        </Boton>
      </section>
    );

  if (!c)
    return (
      <section className={`rounded-2xl border border-borde bg-superficie p-6 ${className}`} aria-label="Cargando el tiempo actual">
        <Esqueleto className="h-4 w-32" />
        <div className="flex items-center gap-5 mt-5">
          <Esqueleto className="size-20 rounded-full" />
          <Esqueleto className="h-14 w-40" />
        </div>
        <Esqueleto className="h-4 w-2/3 mt-6" />
        <div className="grid grid-cols-3 md:grid-cols-6 gap-4 mt-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Esqueleto key={i} className="h-10" />
          ))}
        </div>
      </section>
    );

  const [nombreIcono, colorIcono] = icono(c.icono);

  return (
    <section className={`aparecer rounded-2xl bg-marca text-white p-6 relative overflow-hidden ${className}`}>
      <div className="absolute -right-20 -top-24 size-64 rounded-full border border-white/10" />
      <div className="absolute -right-6 -top-10 size-40 rounded-full border border-white/10" />

      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-titulo font-semibold">El tiempo actual</p>
          <p className="text-xs text-white/70 tabular">
            {hora(c.fechaMedicion)} · Campus Chilpancingo · Fuente: {c.fuente ?? 'OpenWeather'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={recargar}
            disabled={datos.cargando}
            aria-label="Actualizar el tiempo actual"
            className="grid place-items-center size-9 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <Icono nombre="refresh" className={`text-[18px] ${datos.cargando ? 'animate-spin' : ''}`} />
          </button>
          <Link to="/clima" className="flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 h-9 text-sm font-semibold transition-colors">
            <Icono nombre="partly_cloudy_day" className="text-[18px]" /> Clima de eventos
          </Link>
        </div>
      </div>

      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-3 mt-4">
        <div className="flex items-center gap-4">
          <Icono nombre={nombreIcono} className={`text-[88px] leading-none ${colorIcono}`} relleno />
          <p className="font-titulo text-[64px] font-light leading-none tabular">
            {Math.round(c.temperatura)}
            <span className="text-[32px] align-top">°C</span>
          </p>
        </div>
        <div>
          <p className="font-titulo text-xl font-semibold">{primeraMayuscula(c.condicion)}</p>
          {c.sensacionTermica != null && (
            <p className="text-sm text-white/70">
              Sensación térmica <span className="text-white font-semibold tabular ml-1">{Math.round(c.sensacionTermica)}°</span>
            </p>
          )}
        </div>
      </div>

      <p className="relative mt-4 text-[15px]">{resumen(c)}</p>

      <div className="relative mt-5 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        <Dato titulo="Viento" ayuda="Velocidad del viento. La flecha apunta hacia donde sopla.">
          {kmh(c.velocidadViento) || '—'}
          {c.direccionViento != null && (
            <span className="inline-flex" style={{ transform: `rotate(${c.direccionViento + 180}deg)` }}>
              <Icono nombre="navigation" className="text-[16px]" relleno />
            </span>
          )}
        </Dato>
        <Dato titulo="Humedad" ayuda="Humedad relativa del aire.">
          {c.humedad != null ? `${c.humedad}%` : '—'}
        </Dato>
        <Dato titulo="Visibilidad" ayuda="Distancia a la que se pueden ver objetos con claridad.">
          {c.visibilidadKm != null ? `${c.visibilidadKm} km` : '—'}
        </Dato>
        <Dato titulo="Presión" ayuda="Presión atmosférica a nivel del mar.">
          {c.presion != null ? `${c.presion} mbar` : '—'}
        </Dato>
        <Dato titulo="Punto de rocío" ayuda="Temperatura a la que el aire se satura y se forma rocío.">
          {c.puntoRocio != null ? `${Math.round(c.puntoRocio)}°` : '—'}
        </Dato>
        <Dato titulo="Sol" ayuda="Hora del amanecer y del atardecer de hoy.">
          <Icono nombre="wb_twilight" className="text-[16px] text-oro-claro" />
          <span className="whitespace-nowrap">{hora24(c.amanecer)} – {hora24(c.atardecer)}</span>
        </Dato>
      </div>
    </section>
  );
}
