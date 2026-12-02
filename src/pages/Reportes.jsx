// Reportes estadisticos (ms-reportes), solo ORGANIZADOR y ADMINISTRADOR.
// Genera el reporte de usuarios (por rol) o de eventos (por estado), muestra el resumen y descarga el PDF.
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { descargarReporte, generarReporte, listarReportes } from '../api/misServicios';
import Icono from '../components/Icono';
import { AvisoTemporal, Boton, ErrorServicio, EsqueletoTabla, Insignia, Segmentado, Tarjeta, TituloPagina, Vacio } from '../components/ui';

const TIPOS = {
  USUARIOS: { texto: 'Usuarios', icono: 'group', ayuda: 'Usuarios registrados por rol' },
  EVENTOS: { texto: 'Eventos', icono: 'event', ayuda: 'Eventos por estado' },
};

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
          <span className="flex-1 h-2 rounded-full bg-borde-suave overflow-hidden">
            <span className="block h-full rounded-full bg-marino" style={{ width: `${(datos.values[i] / max) * 100}%` }} />
          </span>
          <span className="w-8 text-right font-semibold text-texto tabular">{datos.values[i]}</span>
        </div>
      ))}
    </div>
  );
}

function TarjetaReporte({ r, token, onError }) {
  const [bajando, setBajando] = useState(false);
  const d = resumen(r);
  const tipo = TIPOS[r.tipoReporte] ?? { texto: r.tipoReporte, icono: 'description' };
  return (
    <Tarjeta className="p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="size-10 shrink-0 rounded-lg bg-marino-tinte text-marino grid place-items-center">
            <Icono nombre={tipo.icono} className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="font-titulo font-semibold text-texto truncate">{d?.titulo ?? `Reporte de ${tipo.texto.toLowerCase()}`}</p>
            <p className="text-xs text-texto-2">
              <span className="font-mono">#{r.id}</span> · {fechaHora(r.fechaGeneracion)}
            </p>
          </div>
        </div>
        <Insignia tono="info">{tipo.texto}</Insignia>
      </div>
      {d ? (
        <>
          <p className="text-sm text-texto-2">
            Total: <b className="text-texto tabular">{d.totalGeneral}</b>
          </p>
          {d.labels.length ? <Barras datos={d} /> : <p className="text-sm text-texto-2">Sin datos para graficar.</p>}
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

export default function Reportes() {
  const { sesion } = useAuth();
  const datos = useDatos(() => listarReportes(sesion.token), [], 'reportes');
  const [tipo, setTipo] = useState('EVENTOS');
  const [generando, setGenerando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const avisar = (tipoMsg, texto) => setMensaje({ id: Date.now(), tipo: tipoMsg, texto });

  const lista = useMemo(() => [...(datos.datos ?? [])].sort((a, b) => b.id - a.id), [datos.datos]);

  async function generar() {
    setGenerando(true);
    try {
      await generarReporte(tipo, sesion.token);
      avisar('exito', `Reporte de ${TIPOS[tipo].texto.toLowerCase()} generado.`);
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

      <Tarjeta className="p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-titulo font-semibold text-texto">Nuevo reporte</p>
          <p className="text-xs text-texto-2">{TIPOS[tipo].ayuda}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmentado
            opciones={Object.entries(TIPOS).map(([valor, t]) => ({ valor, texto: t.texto }))}
            valor={tipo}
            onChange={setTipo}
          />
          <Boton icono="query_stats" cargando={generando} onClick={generar}>
            Generar reporte
          </Boton>
        </div>
      </Tarjeta>

      {datos.error && !datos.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de reportes" onReintentar={datos.recargar} />
        </Tarjeta>
      ) : datos.cargando && !datos.datos ? (
        <Tarjeta>
          <EsqueletoTabla filas={3} columnas={4} />
        </Tarjeta>
      ) : !lista.length ? (
        <Tarjeta>
          <Vacio icono="bar_chart" titulo="Aún no hay reportes">
            Elige el tipo y presiona "Generar reporte".
          </Vacio>
        </Tarjeta>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 escalonado">
          {lista.map((r) => (
            <TarjetaReporte key={r.id} r={r} token={sesion.token} onError={(t) => avisar('error', t)} />
          ))}
        </div>
      )}
    </>
  );
}
