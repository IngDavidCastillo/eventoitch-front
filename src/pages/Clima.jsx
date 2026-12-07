// Clima de los eventos (ms-clima).
// ORGANIZADOR / ADMINISTRADOR ven todos los eventos, con probabilidad de lluvia, viento y umbrales.
// ESTUDIANTE / DOCENTE / INVITADO solo ven los eventos a los que estan inscritos, con el resumen del pronostico
// (temperatura, condicion y lluvia esperada); no ven la probabilidad, el viento ni los umbrales.
// ORGANIZADOR / ADMINISTRADOR ademas: piden un pronostico nuevo a OpenWeather y cambian los umbrales
// (% de probabilidad de lluvia y viento en m/s). Si el pronostico llega a un umbral, ms-clima marca el evento EN_RIESGO.
// Se puede abrir con ?evento=ID (lo usa la tarjeta de clima del panel).
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import { misInscripciones } from '../api/inscripciones';
import { consultarClima, diasDeEvento, guardarUmbrales, umbralesDeEvento } from '../api/misServicios';
import { ROLES_QUE_RESERVAN } from '../utils/formato';
import { textoFechas, textoHorario } from '../utils/eventos';
import { diaSemana, fechaCorta } from '../utils/fechas';
import {
  CIUDAD_CAMPUS,
  eventosProximos,
  fechaHora,
  grados,
  iconoClima,
  kmh,
  mensajeClima,
  ms,
  pct,
  primeraMayuscula,
  tienePronostico,
} from '../utils/clima';
import Icono from '../components/Icono';
import {
  Aviso,
  AvisoTemporal,
  Boton,
  Campo,
  EncabezadoTarjeta,
  Entrada,
  ErrorServicio,
  Esqueleto,
  Estado,
  Insignia,
  Selector,
  Tarjeta,
  TituloPagina,
  Vacio,
} from '../components/ui';

// Barra de un valor contra su umbral (lluvia o viento)
function Medidor({ icono, titulo, valor, texto, umbral, textoUmbral, maximo }) {
  const ancho = maximo ? Math.min(100, Math.round(((valor ?? 0) / maximo) * 100)) : 0;
  const marca = maximo ? Math.min(100, Math.round(((umbral ?? 0) / maximo) * 100)) : 0;
  const pasa = valor != null && umbral != null && valor >= umbral;
  return (
    <div className="vidrio-sutil rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-texto-2 flex items-center gap-1.5">
          <Icono nombre={icono} className="text-[18px]" /> {titulo}
        </p>
        {pasa && (
          <Insignia tono="aviso" punto>
            Supera el umbral
          </Insignia>
        )}
      </div>
      <p className="font-titulo text-2xl font-semibold text-texto tabular mt-1">{texto}</p>
      <div className="relative mt-3 h-2.5 rounded-full bg-borde-suave">
        <div className={`h-full rounded-full ${pasa ? 'bg-aviso' : 'bg-info'}`} style={{ width: `${ancho}%` }} />
        {umbral != null && <span className="absolute -top-1 -bottom-1 w-0.5 rounded bg-texto" style={{ left: `${marca}%` }} title="Umbral" />}
      </div>
      <p className="text-xs text-texto-2 mt-2">Umbral de riesgo: {textoUmbral}</p>
    </div>
  );
}

function Pronostico({ registro, umbral, cargando, detalle }) {
  if (cargando)
    return (
      <div className="px-5 pb-5 space-y-4">
        <Esqueleto className="h-16 w-full" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Esqueleto className="h-28" />
          <Esqueleto className="h-28" />
        </div>
      </div>
    );
  if (!registro)
    return (
      <Vacio icono="cloud_off" titulo="Aún no hay pronóstico para este evento">
        {detalle ? 'Un organizador o administrador puede consultarlo con el botón «Consultar pronóstico».' : 'El organizador lo consulta antes del evento. Vuelve a revisar más adelante.'}
      </Vacio>
    );
  if (!tienePronostico(registro))
    return (
      <div className="px-5 pb-5 space-y-3">
        <Aviso tipo="info" titulo="Sin pronóstico">
          {registro.condicionClimatica ?? 'El servicio no devolvió pronóstico.'}
        </Aviso>
        <p className="text-xs text-texto-2">
          Consultado el {fechaHora(registro.fechaConsulta)} · {registro.ciudad}
        </p>
      </div>
    );

  return (
    <div className="px-5 pb-5 space-y-4">
      {registro.alertaRiesgo && (
        <Aviso tipo="aviso" titulo="Clima de riesgo">
          {detalle
            ? 'El pronóstico de este día llega a uno de los umbrales, así que el evento quedó marcado «En riesgo».'
            : 'Se espera mal clima para este día. Revisa tus notificaciones por si el evento cambia.'}
        </Aviso>
      )}
      <div className="flex flex-wrap items-center gap-4 vidrio-sutil rounded-2xl p-4">
        <div className="grid place-items-center size-16 rounded-xl bg-marino-tinte text-marino">
          <Icono nombre={iconoClima(registro)} className="text-[40px]" />
        </div>
        <div className="flex-1 min-w-[160px]">
          <p className="font-titulo text-[32px] font-semibold text-texto tabular leading-tight">{grados(registro.temperatura)}</p>
          <p className="text-sm text-texto-2">{primeraMayuscula(registro.condicionClimatica)}</p>
        </div>
        <div className="text-xs text-texto-2 space-y-1">
          <p className="flex items-center gap-1.5">
            <Icono nombre="location_on" className="text-[16px]" /> {registro.ciudad}
          </p>
          <p className="flex items-center gap-1.5 tabular">
            <Icono nombre="schedule" className="text-[16px]" /> Franja más lluviosa: {fechaHora(registro.fechaPronostico)}
          </p>
          <p className="flex items-center gap-1.5 tabular">
            <Icono nombre="water_drop" className="text-[16px]" /> {registro.lluviaMm ?? 0} mm esperados en el horario
          </p>
        </div>
      </div>
      {detalle && (
      <div className="grid sm:grid-cols-2 gap-4">
        <Medidor
          icono="umbrella"
          titulo="Probabilidad de lluvia"
          valor={registro.probabilidadLluvia}
          texto={pct(registro.probabilidadLluvia)}
          umbral={umbral?.probabilidadLluviaMax}
          textoUmbral={pct(umbral?.probabilidadLluviaMax)}
          maximo={100}
        />
        <Medidor
          icono="air"
          titulo="Velocidad del viento"
          valor={registro.velocidadViento}
          texto={`${ms(registro.velocidadViento)} · ${kmh(registro.velocidadViento)}`}
          umbral={umbral?.velocidadVientoMax}
          textoUmbral={`${ms(umbral?.velocidadVientoMax)} (${kmh(umbral?.velocidadVientoMax)})`}
          maximo={Math.max(20, (umbral?.velocidadVientoMax ?? 0) * 1.5, registro.velocidadViento ?? 0)}
        />
      </div>
      )}
      <p className="text-xs text-texto-2">
        Consultado el {fechaHora(registro.fechaConsulta)} · Día del evento: {fechaHora(registro.fechaEvento)}
        {detalle && ' · Se toma el peor valor de su horario'}
      </p>
    </div>
  );
}

// Fila de dias del evento (eventos de varios dias): cada uno con su icono, temperatura y % de lluvia
function DiasEvento({ dias, elegido, onElegir, detalle }) {
  return (
    <div className="px-5 pb-4">
      <p className="etiqueta text-texto-2 mb-2">Días del evento</p>
      <div className="flex gap-2 overflow-x-auto scroll-fino pb-1">
        {dias.map((d, i) => {
          const dia = d.fechaEvento?.slice(0, 10);
          const activo = i === elegido;
          return (
            <button
              key={d.id ?? i}
              type="button"
              onClick={() => onElegir(i)}
              aria-pressed={activo}
              className={`relative shrink-0 w-[92px] rounded-lg border px-2 py-2.5 text-center transition-colors ${
                activo ? 'border-marino bg-marino-tinte' : 'border-borde hover:bg-superficie/50'
              }`}
            >
              {d.alertaRiesgo && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-aviso" title={detalle ? 'Supera un umbral' : 'Mal clima'} />}
              <span className="block etiqueta text-[10px] text-texto-2">{dia ? diaSemana(dia) : '—'}</span>
              <span className="block text-xs font-semibold text-texto tabular">{dia ? fechaCorta(dia).split(' ').slice(1).join(' ') : ''}</span>
              <Icono nombre={iconoClima(d)} className={`text-[26px] mt-1 justify-center w-full ${d.alertaRiesgo ? 'text-aviso-texto' : 'text-marino'}`} />
              <span className="block text-sm font-semibold text-texto tabular">{tienePronostico(d) ? grados(d.temperatura) : '—'}</span>
              <span className="block text-[11px] text-texto-2 tabular truncate">
                {!tienePronostico(d) ? 'Sin datos' : detalle ? `Lluvia ${pct(d.probabilidadLluvia)}` : primeraMayuscula(d.condicionClimatica)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Dia que se muestra primero: el primero con alerta; si no, el primero con pronostico
function diaInicial(dias) {
  if (!dias?.length) return 0;
  const alerta = dias.findIndex((d) => d.alertaRiesgo);
  if (alerta >= 0) return alerta;
  const conDatos = dias.findIndex(tienePronostico);
  return conDatos >= 0 ? conDatos : 0;
}

// Umbrales: el % de lluvia y el viento a partir de los cuales el evento queda en riesgo
function Umbrales({ eventoId, umbral, cargando, error, puedeEditar, token, onGuardado, onMensaje }) {
  const [lluvia, setLluvia] = useState('');
  const [viento, setViento] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Al cambiar de evento (o al recargar) se llenan los campos con lo que tiene el servicio
  useEffect(() => {
    setLluvia(umbral?.probabilidadLluviaMax != null ? String(umbral.probabilidadLluviaMax) : '');
    setViento(umbral?.velocidadVientoMax != null ? String(umbral.velocidadVientoMax) : '');
  }, [umbral]);

  const nLluvia = Number(lluvia);
  const nViento = Number(viento);
  const errLluvia = lluvia === '' ? 'Escribe un porcentaje.' : !(nLluvia >= 0 && nLluvia <= 100) ? 'Debe estar entre 0 y 100.' : null;
  const errViento = viento === '' ? 'Escribe una velocidad.' : !(nViento >= 0) ? 'No puede ser negativa.' : null;
  const cambio = umbral && (nLluvia !== umbral.probabilidadLluviaMax || nViento !== umbral.velocidadVientoMax);

  async function guardar() {
    if (errLluvia || errViento) return;
    setGuardando(true);
    try {
      await guardarUmbrales(eventoId, { probabilidadLluviaMax: nLluvia, velocidadVientoMax: nViento }, token);
      onMensaje({ tipo: 'exito', texto: `Umbrales guardados: lluvia ${nLluvia}% y viento ${nViento} m/s.` });
      onGuardado();
    } catch (err) {
      onMensaje({ tipo: 'error', texto: mensajeClima(err, 'guardar los umbrales') });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Tarjeta>
      <EncabezadoTarjeta titulo="Umbrales de riesgo" subtitulo="Si el pronóstico llega a alguno, el evento se marca «En riesgo»." />
      {error && !umbral ? (
        <ErrorServicio servicio="El servicio de clima" mensaje={mensajeClima(error, 'leer los umbrales')} onReintentar={onGuardado} />
      ) : cargando && !umbral ? (
        <div className="px-5 pb-5 space-y-3">
          <Esqueleto className="h-10 w-full" />
          <Esqueleto className="h-10 w-full" />
        </div>
      ) : (
        <div className="px-5 pb-5 space-y-5">
          <Campo etiqueta="Probabilidad de lluvia máxima (%)" error={puedeEditar ? errLluvia : null} ayuda="De 0 a 100. Por defecto, 50%.">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={nLluvia || 0}
                onChange={(e) => setLluvia(e.target.value)}
                disabled={!puedeEditar}
                className="flex-1 accent-marino"
                aria-label="Probabilidad de lluvia máxima"
              />
              <Entrada type="number" min="0" max="100" step="1" value={lluvia} onChange={(e) => setLluvia(e.target.value)} disabled={!puedeEditar} className="w-24" />
            </div>
          </Campo>
          <Campo etiqueta="Velocidad de viento máxima (m/s)" error={puedeEditar ? errViento : null} ayuda={`Por defecto, 10 m/s. ${viento !== '' && !errViento ? `Equivale a ${kmh(nViento)}.` : ''}`}>
            <Entrada type="number" min="0" step="0.5" value={viento} onChange={(e) => setViento(e.target.value)} disabled={!puedeEditar} icono="air" />
          </Campo>
          {puedeEditar ? (
            <Boton icono="save" onClick={guardar} cargando={guardando} disabled={!cambio || !!errLluvia || !!errViento} className="w-full">
              Guardar umbrales
            </Boton>
          ) : (
            <p className="text-xs text-texto-2 flex items-center gap-1.5">
              <Icono nombre="lock" className="text-[16px]" /> Solo organizadores y administradores pueden cambiarlos.
            </p>
          )}
        </div>
      )}
    </Tarjeta>
  );
}

export default function Clima() {
  const { sesion } = useAuth();
  const esStaff = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const [params, setParams] = useSearchParams();
  const eventoId = params.get('evento') ?? '';
  const [ciudad, setCiudad] = useState(CIUDAD_CAMPUS);
  const [consultando, setConsultando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const avisar = (m) => setMensaje({ ...m, id: Date.now() });

  const eventos = useDatos(() => listarEventos({}, sesion.token), [], 'eventos-clima');
  // Estudiante, docente e invitado: solo los eventos a los que estan inscritos (sin los cancelados)
  const inscripciones = useDatos(
    () => (esStaff ? Promise.resolve(null) : misInscripciones(sesion.usuarioId, sesion.token)),
    [esStaff, sesion.usuarioId],
  );
  const misEventos = useMemo(
    () => (esStaff ? null : new Set((inscripciones.datos ?? []).filter((i) => i.estado !== 'CANCELADO').map((i) => String(i.eventoId)))),
    [esStaff, inscripciones.datos],
  );
  const cargandoMios = !esStaff && !inscripciones.datos && !inscripciones.error;
  // Si abre /clima?evento=ID de un evento que no es suyo, no se consulta
  const permitido = !!eventoId && (esStaff || misEventos.has(eventoId));
  const registro = useDatos(() => (permitido ? diasDeEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId, permitido]);
  const dias = registro.datos ?? null;
  const [elegido, setElegido] = useState(0);
  // Al cambiar de evento o al llegar una consulta nueva, se muestra el dia mas importante
  useEffect(() => setElegido(diaInicial(dias)), [dias]);
  const dia = dias?.[Math.min(elegido, dias.length - 1)] ?? null;
  const umbral = useDatos(() => (eventoId && esStaff ? umbralesDeEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId, esStaff]);

  // Primero los proximos (los que se pueden pronosticar) y despues el resto
  const opciones = useMemo(() => {
    const todos = (eventos.datos ?? []).filter((e) => esStaff || misEventos.has(String(e.id)));
    const proximos = eventosProximos(todos);
    const ids = new Set(proximos.map((e) => e.id));
    return { proximos, otros: [...todos].filter((e) => !ids.has(e.id)).sort((a, b) => b.id - a.id) };
  }, [eventos.datos, esStaff, misEventos]);
  const evento = (eventos.datos ?? []).find((e) => String(e.id) === eventoId);

  const elegir = (id) => setParams(id ? { evento: id } : {}, { replace: true });

  async function consultar() {
    if (!ciudad.trim()) return avisar({ tipo: 'error', texto: 'Escribe la ciudad del evento.' });
    setConsultando(true);
    try {
      const nuevo = await consultarClima(eventoId, ciudad.trim(), sesion.token);
      const conDatos = (nuevo?.dias ?? []).some(tienePronostico);
      avisar({
        tipo: nuevo?.alertaRiesgo ? 'aviso' : conDatos ? 'exito' : 'info',
        texto: nuevo?.mensaje ?? 'Pronóstico actualizado.',
      });
      registro.recargar();
      eventos.recargar(); // el estado del evento pudo cambiar a EN_RIESGO
    } catch (err) {
      avisar({ tipo: 'error', texto: mensajeClima(err, 'consultar el pronóstico') });
    } finally {
      setConsultando(false);
    }
  }

  return (
    <>
      <TituloPagina
        titulo="Clima"
        subtitulo={
          esStaff
            ? 'Consulta el pronóstico de cada evento y ajusta cuándo se considera en riesgo.'
            : 'Revisa el pronóstico del clima de los eventos a los que estás inscrito.'
        }
      >
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
      </TituloPagina>

      {eventos.error && !eventos.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de eventos" onReintentar={eventos.recargar} />
        </Tarjeta>
      ) : inscripciones.error && !inscripciones.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de inscripciones" onReintentar={inscripciones.recargar} />
        </Tarjeta>
      ) : !esStaff && !cargandoMios && eventos.datos && opciones.proximos.length + opciones.otros.length === 0 ? (
        <Tarjeta>
          <Vacio icono="event_busy" titulo="Aún no estás inscrito a ningún evento">
            Cuando te inscribas a un evento podrás ver aquí su pronóstico.{' '}
            <Link to="/eventos" className="font-semibold text-marino hover:underline">
              Ver eventos
            </Link>
          </Vacio>
        </Tarjeta>
      ) : (
        <div className="flex flex-col gap-6">
          <Tarjeta className="p-5 flex flex-wrap items-end gap-4">
            <Campo etiqueta="Evento" className="min-w-[240px] flex-1">
              <Selector value={eventoId} onChange={(e) => elegir(e.target.value)} disabled={(eventos.cargando && !eventos.datos) || cargandoMios}>
                <option value="">{(eventos.cargando && !eventos.datos) || cargandoMios ? 'Cargando eventos...' : 'Elige un evento'}</option>
                {opciones.proximos.length > 0 && (
                  <optgroup label="Próximos">
                    {opciones.proximos.map((e) => (
                      <option key={e.id} value={String(e.id)}>
                        {e.titulo ?? `Evento #${e.id}`} · {textoFechas(e)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {opciones.otros.length > 0 && (
                  <optgroup label={esStaff ? 'Otros eventos' : 'Eventos pasados'}>
                    {opciones.otros.map((e) => (
                      <option key={e.id} value={String(e.id)}>
                        {e.titulo ?? `Evento #${e.id}`}
                      </option>
                    ))}
                  </optgroup>
                )}
              </Selector>
            </Campo>
            {eventoId && esStaff && (
              <>
                <Campo etiqueta="Ciudad" ayuda="Como la busca OpenWeather: Ciudad,MX">
                  <Entrada value={ciudad} onChange={(e) => setCiudad(e.target.value)} icono="location_on" className="w-56" />
                </Campo>
                <Boton icono="cloud_sync" cargando={consultando} onClick={consultar}>
                  Consultar pronóstico
                </Boton>
              </>
            )}
          </Tarjeta>

          {!eventoId ? (
            <Tarjeta>
              <Vacio icono="partly_cloudy_day" titulo="Elige un evento">
                {esStaff
                  ? 'Verás su último pronóstico, la probabilidad de lluvia, el viento y los umbrales de riesgo.'
                  : 'Verás su último pronóstico: temperatura, cómo estará el cielo y la lluvia esperada.'}
              </Vacio>
            </Tarjeta>
          ) : !cargandoMios && !permitido ? (
            <Tarjeta>
              <Vacio icono="lock" titulo="Este evento no está en tus inscripciones">
                Solo puedes ver el clima de los eventos a los que estás inscrito. Elige uno de la lista.
              </Vacio>
            </Tarjeta>
          ) : (
            <div className={esStaff ? 'grid xl:grid-cols-3 gap-6' : ''}>
              <Tarjeta className={esStaff ? 'xl:col-span-2 min-w-0' : 'min-w-0'}>
                <EncabezadoTarjeta
                  titulo={evento?.titulo ?? `Evento #${eventoId}`}
                  subtitulo={evento ? [textoFechas(evento), textoHorario(evento)].filter(Boolean).join(' · ') : 'Último pronóstico guardado'}
                >
                  {evento?.estado && <Estado valor={evento.estado} />}
                </EncabezadoTarjeta>
                {registro.error && !registro.datos ? (
                  <ErrorServicio servicio="El servicio de clima" mensaje={mensajeClima(registro.error)} onReintentar={registro.recargar} />
                ) : (
                  <>
                    {dias?.length > 1 && <DiasEvento dias={dias} elegido={elegido} onElegir={setElegido} detalle={esStaff} />}
                    <Pronostico registro={dia} umbral={umbral.datos} cargando={(registro.cargando && !registro.datos) || cargandoMios} detalle={esStaff} />
                  </>
                )}
              </Tarjeta>
              {esStaff && (
              <Umbrales
                eventoId={eventoId}
                umbral={umbral.datos}
                cargando={umbral.cargando}
                error={umbral.error}
                puedeEditar={esStaff}
                token={sesion.token}
                onGuardado={umbral.recargar}
                onMensaje={avisar}
              />
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-xs text-texto-2 flex items-center gap-1.5">
        <Icono nombre="info" className="text-[16px]" />
        El pronóstico viene de OpenWeather y cubre los próximos 5 días: en eventos de varios días se revisa cada día que falta.
        {eventoId && (
          <Link to="/eventos" className="font-semibold text-marino hover:underline ml-1">
            Ver eventos
          </Link>
        )}
      </p>
    </>
  );
}
