// Reportes estadisticos (ms-reportes), solo ORGANIZADOR y ADMINISTRADOR.
// Se elige el tipo de reporte (los que soporta ms-reportes) y, para los de eventos, el periodo: todo, un mes,
// una semana o un rango de fechas. Muestra el resumen de cada reporte y descarga el PDF.
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { descargarReporte, generarReporte, listarReportes } from '../api/misServicios';
import Icono from '../components/Icono';
import { COLORES, GraficaBarras, GraficaDona } from '../components/Graficas';
import { aIso, deIso, fechaCorta, hoyIso, lunesDe, nombreMes, rangoSemana, sumarDias } from '../utils/fechas';
import {
  AvisoTemporal,
  Boton,
  Campo,
  Entrada,
  ErrorServicio,
  EsqueletoTabla,
  Insignia,
  LineaAyuda,
  Segmentado,
  Selector,
  Tarjeta,
  TituloPagina,
  Vacio,
} from '../components/ui';

// Mismo catalogo que TiposReporte.java en ms-reportes (GET /api/v1/reportes/tipos).
// periodo: false = sale del padron de usuarios, que no tiene fechas.
const TIPOS = {
  EVENTOS: { grupo: 'Eventos', texto: 'Eventos por estado', corto: 'Estado', icono: 'event', ayuda: 'Cuántos eventos hay programados, en riesgo, cancelados, finalizados...', periodo: true },
  EVENTOS_CATEGORIA: { grupo: 'Eventos', texto: 'Eventos por categoría', corto: 'Categoría', icono: 'category', ayuda: 'Cuántos eventos tiene cada categoría.', periodo: true },
  EVENTOS_ORGANIZADOR: { grupo: 'Eventos', texto: 'Eventos por organizador', corto: 'Organizador', icono: 'badge', ayuda: 'Cuántos eventos tiene a su cargo cada organizador.', periodo: true },
  EVENTOS_MODALIDAD: { grupo: 'Eventos', texto: 'Eventos al aire libre y techados', corto: 'Modalidad', icono: 'park', ayuda: 'Cuántos eventos son al aire libre (dependen del clima) y cuántos techados.', periodo: true },
  EVENTOS_CUPO: { grupo: 'Eventos', texto: 'Cupo ofrecido por categoría', corto: 'Cupo', icono: 'groups', ayuda: 'Suma de lugares (cupo máximo) que ofrecen los eventos de cada categoría.', periodo: true },
  USUARIOS: { grupo: 'Usuarios', texto: 'Usuarios por rol', corto: 'Roles', icono: 'group', ayuda: 'Usuarios registrados por rol (estudiante, docente, organizador...).', periodo: false },
  USUARIOS_ESTADO: { grupo: 'Usuarios', texto: 'Usuarios activos e inactivos', corto: 'Cuentas', icono: 'how_to_reg', ayuda: 'Cuántas cuentas están activas y cuántas inactivas.', periodo: false },
};
const GRUPOS = [...new Set(Object.values(TIPOS).map((t) => t.grupo))];

const MODOS = [
  { valor: 'TODO', texto: 'Todo' },
  { valor: 'MES', texto: 'Mes' },
  { valor: 'SEMANA', texto: 'Semana' },
  { valor: 'RANGO', texto: 'Rango' },
];
const MESES = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('es-MX', { month: 'long' }).format(new Date(2026, i, 1)));
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// De lo que eligio la persona a { fechaDesde, fechaHasta, parametrosFiltro } (o un error / null = sin filtro)
function calcularPeriodo(modo, f) {
  if (modo === 'MES') {
    const desde = aIso(new Date(f.anio, f.mes, 1));
    const hasta = aIso(new Date(f.anio, f.mes + 1, 0));
    return { fechaDesde: desde, fechaHasta: hasta, parametrosFiltro: `Mes: ${nombreMes(desde)}` };
  }
  if (modo === 'SEMANA') {
    if (!f.dia) return { error: 'Elige un día de la semana' };
    const lunes = lunesDe(f.dia);
    return { fechaDesde: lunes, fechaHasta: sumarDias(lunes, 6), parametrosFiltro: `Semana: ${rangoSemana(lunes)}` };
  }
  if (modo === 'RANGO') {
    if (!f.desde || !f.hasta) return { error: 'Elige las dos fechas' };
    if (f.hasta < f.desde) return { error: 'La fecha final no puede ser antes de la inicial' };
    return { fechaDesde: f.desde, fechaHasta: f.hasta, parametrosFiltro: `Rango: ${fechaCorta(f.desde)} – ${fechaCorta(f.hasta)}` };
  }
  return null;
}

const fechaHora = (iso) =>
  iso ? new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

// datosResumen llega como texto JSON: { titulo, totalGeneral, labels, values }
function resumen(r) {
  try {
    const d = JSON.parse(r.datosResumen ?? 'null');
    return d && Array.isArray(d.labels) ? d : null;
  } catch {
    return null;
  }
}

// Barras horizontales sencillas con los totales del reporte
function Barras({ datos }) {
  const max = Math.max(1, ...datos.values);
  return (
    <div className="flex flex-col gap-2">
      {datos.labels.map((l, i) => (
        <div key={l} className="flex items-center gap-3 text-xs">
          <span className="w-32 shrink-0 truncate text-texto-2" title={l}>
            {l}
          </span>
          <span className="flex-1 h-2.5 rounded-full bg-borde-suave overflow-hidden">
            <span
              className="crecer-x block h-full rounded-full"
              style={{ width: `${(datos.values[i] / max) * 100}%`, background: COLORES[i % COLORES.length], animationDelay: `${i * 70}ms` }}
            />
          </span>
          <span className="w-10 text-right font-semibold text-texto tabular">{Number(datos.values[i]).toLocaleString('es-MX')}</span>
        </div>
      ))}
    </div>
  );
}

// (dic-2026) El reporte mas reciente de cada tipo, en grande: usuarios en dona y eventos en barras
function Destacado({ r }) {
  const d = resumen(r);
  if (!d || !d.labels.length) return null;
  const tipo = TIPOS[r.tipoReporte] ?? { texto: r.tipoReporte, icono: 'description' };
  const datos = d.labels.map((etiqueta, i) => ({ etiqueta, valor: d.values[i] ?? 0, color: COLORES[i % COLORES.length] }));
  return (
    <Tarjeta className="p-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <p className="etiqueta text-oro-texto">Último reporte · {fechaHora(r.fechaGeneracion)}</p>
          <p className="font-titulo text-lg font-semibold text-texto mt-1">{d.titulo ?? `Reporte de ${tipo.texto.toLowerCase()}`}</p>
        </div>
        <span className="size-10 shrink-0 rounded-xl bg-marino-tinte text-marino grid place-items-center">
          <Icono nombre={tipo.icono} className="text-[20px]" />
        </span>
      </div>
      {r.tipoReporte === 'USUARIOS' ? (
        <GraficaDona datos={datos} titulo="Usuarios" />
      ) : (
        <GraficaBarras datos={datos} alto={190} />
      )}
    </Tarjeta>
  );
}

function TarjetaReporte({ r, token, onError }) {
  const [bajando, setBajando] = useState(false);
  const d = resumen(r);
  const tipo = TIPOS[r.tipoReporte] ?? { texto: r.tipoReporte, corto: r.tipoReporte, grupo: 'Reporte', icono: 'description' };
  return (
    <Tarjeta className="elevar p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="size-10 shrink-0 rounded-xl bg-marino-tinte text-marino grid place-items-center">
            <Icono nombre={tipo.icono} className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="font-titulo font-semibold text-texto truncate" title={d?.titulo ?? tipo.texto}>
              {d?.titulo ?? tipo.texto}
            </p>
            <p className="text-xs text-texto-2">
              <span className="font-mono">#{r.id}</span> · {fechaHora(r.fechaGeneracion)}
            </p>
          </div>
        </div>
        <Insignia tono={tipo.grupo === 'Usuarios' ? 'neutro' : 'info'}>{tipo.grupo}</Insignia>
      </div>
      {r.parametrosFiltro && (
        <p className="flex items-start gap-1.5 text-xs text-texto-2">
          <Icono nombre="date_range" className="mt-px text-[14px] text-tenue" />
          {r.parametrosFiltro}
        </p>
      )}
      {d ? (
        <>
          <p className="text-sm text-texto-2">
            Total: <b className="text-texto tabular">{Number(d.totalGeneral).toLocaleString('es-MX')}</b>
          </p>
          {d.labels.length ? <Barras datos={d} /> : <p className="text-sm text-texto-2">Sin datos en este periodo.</p>}
        </>
      ) : (
        <p className="text-sm text-texto-2">Este reporte no tiene resumen.</p>
      )}
      <div className="mt-auto flex justify-end">
        <Boton
          variante="secundario"
          tamano="sm"
          icono="download"
          cargando={bajando}
          onClick={async () => {
            setBajando(true);
            try {
              await descargarReporte(r.id, token);
            } catch (err) {
              onError(err.status === 0 ? 'El servicio de reportes no responde. Inténtalo en un momento.' : err.message || 'No se pudo descargar el PDF.');
            } finally {
              setBajando(false);
            }
          }}
        >
          Descargar PDF
        </Boton>
      </div>
    </Tarjeta>
  );
}

// Campos del periodo segun el modo elegido
function CamposPeriodo({ modo, f, cambiar, error }) {
  const hoy = deIso(hoyIso());
  const anios = Array.from({ length: 6 }, (_, i) => hoy.getFullYear() - 4 + i);
  if (modo === 'MES')
    return (
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Mes">
          <Selector value={f.mes} onChange={(e) => cambiar('mes', Number(e.target.value))}>
            {MESES.map((m, i) => (
              <option key={m} value={i}>
                {mayus(m)}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Año">
          <Selector value={f.anio} onChange={(e) => cambiar('anio', Number(e.target.value))}>
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
    );
  if (modo === 'SEMANA')
    return (
      <Campo etiqueta="Cualquier día de la semana" error={error} ayuda="Se toma de lunes a domingo.">
        <Entrada icono="calendar_month" type="date" value={f.dia} onChange={(e) => cambiar('dia', e.target.value)} />
      </Campo>
    );
  if (modo === 'RANGO')
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Campo etiqueta="Desde">
          <Entrada icono="event" type="date" value={f.desde} max={f.hasta || undefined} onChange={(e) => cambiar('desde', e.target.value)} error={!!error} />
        </Campo>
        <Campo etiqueta="Hasta" error={error}>
          <Entrada icono="event" type="date" value={f.hasta} min={f.desde || undefined} onChange={(e) => cambiar('hasta', e.target.value)} error={!!error} />
        </Campo>
      </div>
    );
  return null;
}

export default function Reportes() {
  const { sesion } = useAuth();
  const datos = useDatos(() => listarReportes(sesion.token), [], 'reportes');
  const [tipo, setTipo] = useState('EVENTOS');
  const [modo, setModo] = useState('MES');
  const [f, setF] = useState(() => {
    const hoy = hoyIso();
    const d = deIso(hoy);
    return { mes: d.getMonth(), anio: d.getFullYear(), dia: hoy, desde: aIso(new Date(d.getFullYear(), d.getMonth(), 1)), hasta: hoy };
  });
  const [mostrar, setMostrar] = useState('');
  const [generando, setGenerando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const avisar = (tipoMsg, texto) => setMensaje({ id: Date.now(), tipo: tipoMsg, texto });
  const cambiar = (campo, valor) => setF((x) => ({ ...x, [campo]: valor }));

  const info = TIPOS[tipo];
  const periodo = info.periodo ? calcularPeriodo(modo, f) : null;
  const errorPeriodo = periodo?.error ?? null;

  const lista = useMemo(() => [...(datos.datos ?? [])].sort((a, b) => b.id - a.id), [datos.datos]);
  const visibles = mostrar ? lista.filter((r) => r.tipoReporte === mostrar) : lista;
  // El mas reciente de cada tipo (la lista ya viene del mas nuevo al mas viejo)
  const destacados = useMemo(() => Object.keys(TIPOS).map((t) => lista.find((r) => r.tipoReporte === t)).filter((r) => r && resumen(r)?.labels.length), [lista]);

  async function generar() {
    if (errorPeriodo) return;
    setGenerando(true);
    try {
      await generarReporte(tipo, periodo, sesion.token);
      avisar('exito', `Reporte "${info.texto}" generado.`);
      datos.recargar();
    } catch (err) {
      avisar('error', err.status === 0 ? 'El servicio de reportes no responde. Inténtalo en un momento.' : err.message || 'No se pudo generar el reporte.');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <>
      <TituloPagina titulo="Reportes" subtitulo="Estadísticas de usuarios y eventos, listas para descargar en PDF.">
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
      </TituloPagina>

      <Tarjeta className="p-5 mb-6 flex flex-col gap-5">
        <div>
          <p className="font-titulo text-lg font-semibold text-texto">Nuevo reporte</p>
          <p className="text-xs text-texto-2">Elige qué quieres medir y, si son eventos, de qué periodo.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Campo etiqueta="Tipo de reporte" ayuda={info.ayuda}>
            <Selector value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {GRUPOS.map((g) => (
                <optgroup key={g} label={g}>
                  {Object.entries(TIPOS)
                    .filter(([, t]) => t.grupo === g)
                    .map(([valor, t]) => (
                      <option key={valor} value={valor}>
                        {t.texto}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Selector>
          </Campo>

          <div className="flex flex-col gap-3">
            <span className="text-sm font-medium text-texto">Periodo</span>
            {info.periodo ? (
              <>
                <Segmentado opciones={MODOS} valor={modo} onChange={setModo} />
                <CamposPeriodo modo={modo} f={f} cambiar={cambiar} error={errorPeriodo} />
                <p className="text-xs text-texto-2">
                  {periodo && !errorPeriodo ? (
                    <>
                      Se cuentan los eventos con algún día entre el <b className="text-texto">{fechaCorta(periodo.fechaDesde)}</b> y el{' '}
                      <b className="text-texto">{fechaCorta(periodo.fechaHasta)}</b>. Los que aún no tienen fecha no entran.
                    </>
                  ) : (
                    !periodo && 'Se cuentan todos los eventos registrados, tengan o no fecha.'
                  )}
                </p>
              </>
            ) : (
              <LineaAyuda>Los reportes de usuarios muestran el padrón actual; no dependen de fechas.</LineaAyuda>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-borde pt-4">
          <Boton icono="query_stats" cargando={generando} disabled={!!errorPeriodo || generando} onClick={generar}>
            Generar reporte
          </Boton>
        </div>
      </Tarjeta>

      {lista.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-texto-2">
            <b className="text-texto tabular">{visibles.length}</b> {visibles.length === 1 ? 'reporte' : 'reportes'}
          </p>
          <Selector value={mostrar} onChange={(e) => setMostrar(e.target.value)} className="w-64" aria-label="Mostrar reportes de un tipo">
            <option value="">Todos los tipos</option>
            {Object.entries(TIPOS).map(([valor, t]) => (
              <option key={valor} value={valor}>
                {t.texto}
              </option>
            ))}
          </Selector>
        </div>
      )}

      {datos.error && !datos.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de reportes" onReintentar={datos.recargar} />
        </Tarjeta>
      ) : datos.cargando && !datos.datos ? (
        <Tarjeta>
          <EsqueletoTabla filas={3} columnas={4} />
        </Tarjeta>
      ) : !visibles.length ? (
        <Tarjeta>
          <Vacio icono="bar_chart" titulo={lista.length ? 'No hay reportes de este tipo' : 'Aún no hay reportes'}>
            {lista.length ? 'Elige otro tipo en "Todos los tipos" o genera uno nuevo.' : 'Elige el tipo y el periodo, y presiona "Generar reporte".'}
          </Vacio>
        </Tarjeta>
      ) : (
        <>
          {destacados.length > 0 && (
            <div className={`grid gap-6 mb-6 ${destacados.length > 1 ? 'lg:grid-cols-2' : ''}`}>
              {destacados.map((r) => (
                <Destacado key={r.id} r={r} />
              ))}
            </div>
          )}
          <h2 className="etiqueta text-texto-2 mb-3">Historial de reportes</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 escalonado">
            {visibles.map((r) => (
              <TarjetaReporte key={r.id} r={r} token={sesion.token} onError={(t) => avisar('error', t)} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
