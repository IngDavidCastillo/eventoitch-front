// Clima de los eventos (ms-clima).
// Todos ven el ultimo pronostico guardado de cada evento y sus umbrales.
// ORGANIZADOR / ADMINISTRADOR ademas: piden un pronostico nuevo a OpenWeather y cambian los umbrales
// (% de probabilidad de lluvia y viento en m/s). Si el pronostico llega a un umbral, ms-clima marca el evento EN_RIESGO.
// Se puede abrir con ?evento=ID (lo usa la tarjeta de clima del panel).
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import { climaDeEvento, consultarClima, guardarUmbrales, umbralesDeEvento } from '../api/misServicios';
import { ROLES_QUE_RESERVAN } from '../utils/formato';
import { textoFechas, textoHorario } from '../utils/eventos';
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
    <div className="rounded-lg border border-borde p-4">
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

function Pronostico({ registro, umbral, cargando }) {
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
        Un organizador o administrador puede consultarlo con el botón «Consultar pronóstico».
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
          El pronóstico llega a uno de los umbrales. ms-clima marcó el evento como «En riesgo» en eventos.
        </Aviso>
      )}
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-lienzo p-4">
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
            <Icono nombre="schedule" className="text-[16px]" /> Franja del {fechaHora(registro.fechaPronostico)}
          </p>
          <p className="flex items-center gap-1.5 tabular">
            <Icono nombre="water_drop" className="text-[16px]" /> {registro.lluviaMm ?? 0} mm esperados en 3 h
          </p>
        </div>
      </div>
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
      <p className="text-xs text-texto-2">
        Consultado el {fechaHora(registro.fechaConsulta)} · Evento el {fechaHora(registro.fechaEvento)}
      </p>
    </div>
  );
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
  const registro = useDatos(() => (eventoId ? climaDeEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId]);
  const umbral = useDatos(() => (eventoId ? umbralesDeEvento(eventoId, sesion.token) : Promise.resolve(null)), [eventoId]);

  // Primero los proximos (los que se pueden pronosticar) y despues el resto
  const opciones = useMemo(() => {
    const todos = eventos.datos ?? [];
    const proximos = eventosProximos(todos);
    const ids = new Set(proximos.map((e) => e.id));
    return { proximos, otros: [...todos].filter((e) => !ids.has(e.id)).sort((a, b) => b.id - a.id) };
  }, [eventos.datos]);
  const evento = (eventos.datos ?? []).find((e) => String(e.id) === eventoId);

  const elegir = (id) => setParams(id ? { evento: id } : {}, { replace: true });

  async function consultar() {
    if (!ciudad.trim()) return avisar({ tipo: 'error', texto: 'Escribe la ciudad del evento.' });
    setConsultando(true);
    try {
      const nuevo = await consultarClima(eventoId, ciudad.trim(), sesion.token);
      avisar(
        !tienePronostico(nuevo)
          ? { tipo: 'info', texto: nuevo?.condicionClimatica ?? 'No hay pronóstico disponible para este evento.' }
          : nuevo.alertaRiesgo
            ? { tipo: 'aviso', texto: 'Pronóstico guardado: el clima supera un umbral y el evento quedó en riesgo.' }
            : { tipo: 'exito', texto: 'Pronóstico actualizado. El clima está dentro de los umbrales.' },
      );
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
            : 'Revisa el pronóstico del clima para los eventos del campus.'
        }
      >
        {mensaje && <AvisoTemporal key={mensaje.id} mensaje={mensaje} onCerrar={() => setMensaje(null)} />}
      </TituloPagina>

      {eventos.error && !eventos.datos ? (
        <Tarjeta>
          <ErrorServicio servicio="El servicio de eventos" onReintentar={eventos.recargar} />
        </Tarjeta>
      ) : (
        <div className="flex flex-col gap-6">
          <Tarjeta className="p-5 flex flex-wrap items-end gap-4">
            <Campo etiqueta="Evento" className="min-w-[240px] flex-1">
              <Selector value={eventoId} onChange={(e) => elegir(e.target.value)} disabled={eventos.cargando && !eventos.datos}>
                <option value="">{eventos.cargando && !eventos.datos ? 'Cargando eventos...' : 'Elige un evento'}</option>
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
                  <optgroup label="Otros eventos">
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
                Verás su último pronóstico, la probabilidad de lluvia, el viento y los umbrales de riesgo.
              </Vacio>
            </Tarjeta>
          ) : (
            <div className="grid xl:grid-cols-3 gap-6">
              <Tarjeta className="xl:col-span-2">
                <EncabezadoTarjeta
                  titulo={evento?.titulo ?? `Evento #${eventoId}`}
                  subtitulo={evento ? [textoFechas(evento), textoHorario(evento)].filter(Boolean).join(' · ') : 'Último pronóstico guardado'}
                >
                  {evento?.estado && <Estado valor={evento.estado} />}
                </EncabezadoTarjeta>
                {registro.error && !registro.datos ? (
                  <ErrorServicio servicio="El servicio de clima" mensaje={mensajeClima(registro.error)} onReintentar={registro.recargar} />
                ) : (
                  <Pronostico registro={registro.datos} umbral={umbral.datos} cargando={registro.cargando && !registro.datos} />
                )}
              </Tarjeta>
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
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-xs text-texto-2 flex items-center gap-1.5">
        <Icono nombre="info" className="text-[16px]" />
        El pronóstico viene de OpenWeather y solo está disponible para eventos de los próximos 5 días.
        {eventoId && (
          <Link to="/eventos" className="font-semibold text-marino hover:underline ml-1">
            Ver eventos
          </Link>
        )}
      </p>
    </>
  );
}
