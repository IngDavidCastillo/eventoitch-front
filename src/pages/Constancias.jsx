// Constancias de participacion (ms-constancia).
// Estudiante: ve sus constancias emitidas y descarga el PDF (el servidor lo arma al momento).
// ORGANIZADOR / ADMINISTRADOR: elige un evento, fija el % minimo de asistencia, ve quien califica y emite en lote.
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import {
  configurarPorcentaje,
  constanciasDeEstudiante,
  descargarConstancia,
  disponiblesDeEvento,
  emitirEnLote,
  validarFolio,
} from '../api/misServicios';
import { ROLES_QUE_RESERVAN } from '../utils/formato';
import Icono from '../components/Icono';
import {
  Aviso,
  AvisoTemporal,
  Boton,
  Campo,
  Confirmar,
  Entrada,
  ErrorServicio,
  EsqueletoTabla,
  Insignia,
  Pestanas,
  Selector,
  Tarjeta,
  TituloPagina,
  Vacio,
} from '../components/ui';

const fecha = (iso) =>
  iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const porcentaje = (v) => (v == null ? '—' : `${Math.round(v)}%`);

// Mensaje claro para la persona segun lo que responda el servicio
function mensajeDescarga(err) {
  if (err?.status === 403) return err.message || 'Todavía no puedes descargar esta constancia.';
  if (err?.status === 404) return 'La constancia ya no existe.';
  if (err?.status === 0) return 'El servicio de constancias no responde. Inténtalo en un momento.';
  return 'No se pudo descargar la constancia. Inténtalo de nuevo.';
}

function BotonDescargar({ folio, token, onError }) {
  const [bajando, setBajando] = useState(false);
  return (
    <Boton
      variante="secundario"
      tamano="sm"
      icono="download"
      cargando={bajando}
      onClick={async () => {
        setBajando(true);
        try {
          await descargarConstancia(folio, token);
        } catch (err) {
          onError(mensajeDescarga(err));
        } finally {
          setBajando(false);
        }
      }}
    >
      PDF
    </Boton>
  );
}

// ---------- Vista del estudiante ----------
function MisConstancias({ sesion, onMensaje }) {
  const datos = useDatos(() => constanciasDeEstudiante(sesion.usuarioId, sesion.token), [sesion.usuarioId], `constancias-${sesion.usuarioId}`);
  const lista = useMemo(() => [...(datos.datos ?? [])].sort((a, b) => (b.fechaEmision ?? '').localeCompare(a.fechaEmision ?? '')), [datos.datos]);

  if (datos.error && !datos.datos)
    return (
      <Tarjeta>
        <ErrorServicio servicio="El servicio de constancias" onReintentar={datos.recargar} />
      </Tarjeta>
    );
  if (datos.cargando && !datos.datos)
    return (
      <Tarjeta>
        <EsqueletoTabla filas={4} columnas={5} />
      </Tarjeta>
    );
  if (!lista.length)
    return (
      <Tarjeta>
        <Vacio icono="workspace_premium" titulo="Aún no tienes constancias">
          Cuando un evento termine y cumplas el porcentaje de asistencia, tu constancia aparecerá aquí.
        </Vacio>
      </Tarjeta>
    );

  return (
    <Tarjeta className="overflow-hidden">
      <div className="overflow-x-auto scroll-fino">
        <table className="w-full min-w-[640px] text-left">
          <thead>
            <tr className="etiqueta text-texto-2 bg-borde-suave/40">
              <th className="px-5 py-2.5 font-semibold">Folio</th>
              <th className="px-3 py-2.5 font-semibold">Evento</th>
              <th className="px-3 py-2.5 font-semibold">Emitida</th>
              <th className="px-3 py-2.5 font-semibold">Asistencia</th>
              <th className="px-5 py-2.5" />
            </tr>
          </thead>
          <tbody className="escalonado">
            {lista.map((c) => (
              <tr key={c.id} className="border-t border-borde-suave hover:bg-superficie/50">
                <td className="px-5 py-3 font-mono text-xs text-texto-2 whitespace-nowrap">{c.folioUnico}</td>
                <td className="px-3 py-3 text-sm font-medium text-texto">{c.tituloEvento ?? `Evento #${c.evento}`}</td>
                <td className="px-3 py-3 text-sm text-texto tabular whitespace-nowrap">{fecha(c.fechaEmision)}</td>
                <td className="px-3 py-3 text-sm text-texto tabular">{porcentaje(c.porcentajeAsistencia)}</td>
                <td className="px-5 py-3 text-right">
                  <BotonDescargar folio={c.folioUnico} token={sesion.token} onError={(t) => onMensaje({ tipo: 'error', texto: t })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  );
}

// ---------- Vista de organizador / administrador ----------
function PorEvento({ sesion, onMensaje }) {
  const eventos = useDatos(() => listarEventos({}, sesion.token), [], 'eventos-constancias');
  const [eventoId, setEventoId] = useState('');
  const [minimo, setMinimo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);
  const alumnos = useDatos(() => (eventoId ? disponiblesDeEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId]);

  const opciones = useMemo(
    () => [...(eventos.datos ?? [])].sort((a, b) => b.id - a.id).map((e) => ({ valor: String(e.id), texto: e.titulo ?? `Evento #${e.id}` })),
    [eventos.datos],
  );
  const lista = alumnos.datos ?? [];
  const pendientes = lista.filter((a) => !a.yaGenerada).length;

  async function guardarMinimo() {
    const valor = Number(minimo);
    if (!(valor >= 1 && valor <= 100)) return onMensaje({ tipo: 'error', texto: 'El porcentaje debe estar entre 1 y 100.' });
    setGuardando(true);
    try {
      await configurarPorcentaje(eventoId, valor, sesion.token);
      onMensaje({ tipo: 'exito', texto: `Porcentaje mínimo guardado: ${valor}%.` });
      alumnos.recargar();
    } catch (err) {
      onMensaje({ tipo: 'error', texto: err.message || 'No se pudo guardar el porcentaje.' });
    } finally {
      setGuardando(false);
    }
  }

  async function emitir() {
    setEmitiendo(true);
    try {
      const nuevas = await emitirEnLote(eventoId, sesion.token);
      onMensaje({ tipo: 'exito', texto: nuevas?.length ? `Se emitieron ${nuevas.length} constancias.` : 'No había constancias pendientes por emitir.' });
      setConfirmar(false);
      alumnos.recargar();
    } catch (err) {
      onMensaje({ tipo: 'error', texto: err.message || 'No se pudieron emitir las constancias.' });
    } finally {
      setEmitiendo(false);
    }
  }

  if (eventos.error && !eventos.datos)
    return (
      <Tarjeta>
        <ErrorServicio servicio="El servicio de eventos" onReintentar={eventos.recargar} />
      </Tarjeta>
    );

  return (
    <div className="flex flex-col gap-6">
      <Tarjeta className="p-5 flex flex-wrap items-end gap-4">
        <Campo etiqueta="Evento" className="min-w-[240px] flex-1">
          <Selector value={eventoId} onChange={(e) => setEventoId(e.target.value)} disabled={eventos.cargando && !eventos.datos}>
            <option value="">{eventos.cargando && !eventos.datos ? 'Cargando eventos...' : 'Elige un evento'}</option>
            {opciones.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </Selector>
        </Campo>
        {eventoId && (
          <>
            <Campo etiqueta="% mínimo de asistencia" ayuda="Si no lo fijas, se pide 100%.">
              <Entrada type="number" min="1" max="100" value={minimo} onChange={(e) => setMinimo(e.target.value)} placeholder="80" className="w-32" />
            </Campo>
            <Boton variante="secundario" icono="save" cargando={guardando} onClick={guardarMinimo} disabled={!minimo}>
              Guardar porcentaje
            </Boton>
          </>
        )}
      </Tarjeta>

      {!eventoId ? (
        <Tarjeta>
          <Vacio icono="workspace_premium" titulo="Elige un evento">
            Verás a los asistentes que cumplen el porcentaje y podrás emitir sus constancias.
          </Vacio>
        </Tarjeta>
      ) : alumnos.error && !alumnos.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de constancias" onReintentar={alumnos.recargar} />
        </Tarjeta>
      ) : alumnos.cargando && !alumnos.datos ? (
        <Tarjeta>
          <EsqueletoTabla filas={4} columnas={5} />
        </Tarjeta>
      ) : !lista.length ? (
        <Tarjeta>
          <Vacio icono="group_off" titulo="Nadie cumple el porcentaje todavía">
            No hay asistentes registrados o ninguno alcanza el porcentaje mínimo de este evento.
          </Vacio>
        </Tarjeta>
      ) : (
        <Tarjeta className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="font-titulo font-semibold text-texto">Asistentes que califican</p>
              <p className="text-xs text-texto-2">
                {lista.length} en total · {pendientes} sin constancia
              </p>
            </div>
            <Boton icono="workspace_premium" onClick={() => setConfirmar(true)} disabled={!pendientes}>
              Emitir {pendientes ? pendientes : ''} constancias
            </Boton>
          </div>
          <div className="overflow-x-auto scroll-fino">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="etiqueta text-texto-2 bg-borde-suave/40">
                  <th className="px-5 py-2.5 font-semibold">Asistente</th>
                  <th className="px-3 py-2.5 font-semibold">Días</th>
                  <th className="px-3 py-2.5 font-semibold">Asistencia</th>
                  <th className="px-3 py-2.5 font-semibold">Constancia</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="escalonado">
                {lista.map((a) => (
                  <tr key={a.estudianteId} className="border-t border-borde-suave hover:bg-superficie/50">
                    <td className="px-5 py-3">
                      <p className="text-sm font-medium text-texto">{a.nombreCompleto}</p>
                      {a.email && <p className="text-xs text-texto-2">{a.email}</p>}
                    </td>
                    <td className="px-3 py-3 text-sm text-texto tabular">
                      {a.diasAsistidos} de {a.totalDiasEvento}
                    </td>
                    <td className="px-3 py-3 text-sm text-texto tabular">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10">{porcentaje(a.porcentajeAsistencia)}</span>
                        {a.porcentajeAsistencia != null && (
                          <span className="w-24 h-1.5 rounded-full bg-borde-suave overflow-hidden">
                            <span
                              className={`crecer-x block h-full rounded-full ${a.porcentajeAsistencia >= 100 ? 'bg-exito' : 'bg-marino'}`}
                              style={{ width: `${Math.min(100, a.porcentajeAsistencia)}%` }}
                            />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {a.yaGenerada ? (
                        <span className="font-mono text-xs text-texto-2">{a.folioUnico}</span>
                      ) : (
                        <Insignia tono="aviso" punto>
                          Pendiente
                        </Insignia>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {a.yaGenerada && <BotonDescargar folio={a.folioUnico} token={sesion.token} onError={(t) => onMensaje({ tipo: 'error', texto: t })} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      )}

      <Confirmar
        abierto={confirmar}
        onCerrar={() => setConfirmar(false)}
        onConfirmar={emitir}
        cargando={emitiendo}
        titulo={`¿Emitir ${pendientes} constancias?`}
        icono="workspace_premium"
        tono="info"
        varianteConfirmar="primario"
        textoConfirmar="Emitir constancias"
        iconoConfirmar="check"
      >
        Se generará un folio para cada asistente que cumple el porcentaje y aún no tiene constancia.
      </Confirmar>
    </div>
  );
}

// ---------- Validar constancia (todos los roles) ----------
// Cualquiera puede comprobar que un folio existe; muestra a nombre de quien y de que evento es.
function ValidarConstancia() {
  const [folio, setFolio] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState(null); // { estado: 'valida' | 'no-existe' | 'error', datos?, folio }

  const limpio = folio.trim().toUpperCase();

  const validar = async (e) => {
    e.preventDefault();
    if (!limpio) return;
    setBuscando(true);
    setResultado(null);
    try {
      const datos = await validarFolio(limpio);
      setResultado(datos ? { estado: 'valida', datos, folio: limpio } : { estado: 'no-existe', folio: limpio });
    } catch (err) {
      setResultado({
        estado: 'error',
        folio: limpio,
        mensaje: err?.status === 0 ? 'El servicio de constancias no responde. Inténtalo en un momento.' : 'No se pudo validar el folio. Inténtalo de nuevo.',
      });
    } finally {
      setBuscando(false);
    }
  };

  return (
    <Tarjeta className="p-5 max-w-xl">
      <form onSubmit={validar} className="flex flex-col gap-4">
        <Campo etiqueta="Folio de la constancia" ayuda="Viene impreso en el PDF, por ejemplo CONST-1A2B3C4D.">
          <Entrada
            icono="verified"
            value={folio}
            onChange={(e) => setFolio(e.target.value)}
            placeholder="CONST-XXXXXXXX"
            autoComplete="off"
            spellCheck={false}
          />
        </Campo>
        <div>
          <Boton type="submit" icono="search" cargando={buscando} disabled={!limpio}>
            Validar
          </Boton>
        </div>
      </form>

      {resultado?.estado === 'valida' && (
        <Aviso tipo="exito" titulo="Constancia válida" className="mt-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-texto-2">Folio</dt>
            <dd className="font-mono">{resultado.datos.folioUnico}</dd>
            <dt className="text-texto-2">Otorgada a</dt>
            <dd>{resultado.datos.nombreEstudiante || '—'}</dd>
            <dt className="text-texto-2">Evento</dt>
            <dd>{resultado.datos.tituloEvento || '—'}</dd>
            <dt className="text-texto-2">Emitida el</dt>
            <dd>{fecha(resultado.datos.fechaEmision)}</dd>
            <dt className="text-texto-2">Asistencia</dt>
            <dd>{porcentaje(resultado.datos.porcentajeAsistencia)}</dd>
          </dl>
        </Aviso>
      )}
      {resultado?.estado === 'no-existe' && (
        <Aviso tipo="error" titulo="Folio no encontrado" className="mt-5">
          No existe ninguna constancia con el folio <span className="font-mono">{resultado.folio}</span>. Revisa que esté bien escrito.
        </Aviso>
      )}
      {resultado?.estado === 'error' && (
        <Aviso tipo="aviso" className="mt-5">
          {resultado.mensaje}
        </Aviso>
      )}
    </Tarjeta>
  );
}

export default function Constancias() {
  const { sesion } = useAuth();
  const esStaff = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const [pestana, setPestana] = useState(esStaff ? 'evento' : 'mias');
  const [mensaje, setMensaje] = useState(null);
  const avisar = (m) => setMensaje({ ...m, id: Date.now() });

  return (
    <>
      <TituloPagina
        titulo="Constancias"
        subtitulo={esStaff ? 'Emite y descarga las constancias de participación de cada evento.' : 'Descarga tus constancias de participación.'}
      >
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
      </TituloPagina>
      <div className="mb-6">
        <Pestanas
          opciones={[
            ...(esStaff ? [{ valor: 'evento', texto: 'Por evento' }] : []),
            { valor: 'mias', texto: 'Mis constancias' },
            { valor: 'validar', texto: 'Validar constancia' },
          ]}
          valor={pestana}
          onChange={setPestana}
        />
      </div>
      {pestana === 'validar' ? (
        <ValidarConstancia />
      ) : pestana === 'evento' && esStaff ? (
        <PorEvento sesion={sesion} onMensaje={avisar} />
      ) : (
        <MisConstancias sesion={sesion} onMensaje={avisar} />
      )}
      {pestana !== 'validar' && (
        <p className="mt-4 text-xs text-texto-2 flex items-center gap-1.5">
          <Icono nombre="verified" className="text-[16px]" />
          Cada constancia tiene un folio único. Puedes comprobarlo en la pestaña «Validar constancia».
        </p>
      )}
    </>
  );
}
