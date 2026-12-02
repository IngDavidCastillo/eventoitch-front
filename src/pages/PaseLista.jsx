// Pase de lista (ORGANIZADOR, ADMINISTRADOR).
// "Con QR": escanea el pase de cada inscrito en la entrada. ms-qr revisa que el pase sea de hoy y del horario
// del evento, y registra la entrada en ms-asistencia.
// "Sin QR": se elige el evento y se marca a mano la entrada de cada inscrito (POST a ms-asistencia, metodo MANUAL),
// para quien olvido su pase, no tiene celular o es docente o invitado (no tienen pase QR).
// La camara usa BarcodeDetector cuando el navegador lo tiene; si no (Firefox, Chrome en Windows), jsQR.
// La camara solo funciona en https o en localhost.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { verificarQr } from '../api/qr';
import { inscritosDelEvento, obtenerInscripcion } from '../api/inscripciones';
import { asistenciasDelEvento, registrarAsistenciaManual } from '../api/asistencia';
import { obtenerUsuario, usuariosPorIds } from '../api/usuarios';
import { listarEventos, obtenerEvento } from '../api/eventos';
import Icono from '../components/Icono';
import { Aviso, Boton, Campo, Entrada, ErrorServicio, EsqueletoTabla, Insignia, Segmentado, Selector, Tarjeta, TituloPagina, Vacio } from '../components/ui';
import { documento, nombreCompleto, nombreTipo } from '../utils/formato';
import { textoFechas } from '../utils/eventos';
import { hoyIso } from '../utils/fechas';
import { folioInscripcion, mensajeInscripcion } from '../utils/inscripciones';

const CADA_MS = 250; // cada cuanto se busca un QR en la imagen
const REPETIDO_MS = 5000; // el mismo codigo no se manda otra vez en este tiempo

// Un bip corto con Web Audio (sin archivos de sonido): ok=true un "pip" agudo al registrar,
// ok=false un tono grave de error. Sirve para el modo kiosco: el de la fila oye que paso sin ver la pantalla.
function reproducirBip(ctx, ok) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.connect(vol).connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = ok ? 880 : 200;
    const dur = ok ? 0.15 : 0.35;
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // algunos navegadores bloquean el audio; el registro no se ve afectado
  }
}

// Busca un QR en el cuadro actual del video
async function crearLector() {
  if ('BarcodeDetector' in window) {
    try {
      const formatos = await window.BarcodeDetector.getSupportedFormats();
      if (formatos.includes('qr_code')) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
      }
    } catch {
      // sigue con jsQR
    }
  }
  const { default: jsQR } = await import('jsqr');
  const lienzo = document.createElement('canvas');
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    const ancho = video.videoWidth;
    const alto = video.videoHeight;
    if (!ancho || !alto) return null;
    lienzo.width = ancho;
    lienzo.height = alto;
    ctx.drawImage(video, 0, 0, ancho, alto);
    return jsQR(ctx.getImageData(0, 0, ancho, alto).data, ancho, alto, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

// Despues de registrar: quien es y de que evento (si los servicios responden)
async function detalles(qr, token) {
  try {
    const inscripcion = await obtenerInscripcion(qr.inscripcionId, token);
    const [usuario, evento] = await Promise.all([obtenerUsuario(inscripcion.estudianteId, token).catch(() => null), obtenerEvento(inscripcion.eventoId, token).catch(() => null)]);
    return { usuario, evento };
  } catch {
    return {};
  }
}

const hora = (d) => d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

function Camara({ activa, onCodigo, ocupado }) {
  const video = useRef(null);
  const [error, setError] = useState(null);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    if (!activa) return undefined;
    let flujo = null;
    let reloj = null;
    let vigente = true;
    setError(null);
    setLista(false);

    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('La cámara solo funciona si el sistema se abre con https o desde localhost.');
        return;
      }
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch (e) {
        setError(e?.name === 'NotAllowedError' ? 'No diste permiso para usar la cámara. Actívalo en el candado de la barra de direcciones.' : 'No se encontró una cámara disponible.');
        return;
      }
      if (!vigente) return flujo.getTracks().forEach((t) => t.stop());
      video.current.srcObject = flujo;
      await video.current.play().catch(() => {});
      const leer = await crearLector();
      setLista(true);
      reloj = setInterval(async () => {
        if (ocupado.current || !video.current) return;
        try {
          const codigo = await leer(video.current);
          if (codigo) onCodigo(codigo.trim());
        } catch {
          // un cuadro que no se pudo leer no importa
        }
      }, CADA_MS);
    })();

    return () => {
      vigente = false;
      clearInterval(reloj);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [activa, onCodigo, ocupado]);

  if (!activa) {
    return (
      <div className="aspect-[4/3] rounded-xl border border-dashed border-borde bg-lienzo grid place-items-center text-center p-6">
        <div>
          <span className="mx-auto size-12 rounded-full bg-marino-tinte text-marino grid place-items-center mb-3">
            <Icono nombre="photo_camera" className="text-[24px]" />
          </span>
          <p className="font-titulo font-semibold text-texto">Cámara apagada</p>
          <p className="text-sm text-texto-2 mt-1">Enciéndela para escanear los pases.</p>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="aspect-[4/3] rounded-xl border border-peligro-borde bg-peligro-tinte grid place-items-center text-center p-6">
        <div>
          <Icono nombre="no_photography" className="text-[32px] text-peligro" />
          <p className="text-sm text-texto mt-2 max-w-xs">{error}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-marca">
      <video ref={video} muted playsInline className="absolute inset-0 size-full object-cover" />
      {/* Marco guia al centro */}
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        <div className="size-[58%] max-w-[260px] max-h-[260px] aspect-square rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
      </div>
      <p className="absolute bottom-3 inset-x-0 text-center text-xs font-medium text-white">{lista ? 'Acerca el pase QR al recuadro' : 'Encendiendo cámara...'}</p>
    </div>
  );
}

function Resultado({ r }) {
  const exito = r.tipo === 'exito';
  return (
    <div className={`aparecer rounded-xl border p-4 flex items-start gap-3 ${exito ? 'bg-exito-tinte border-exito-borde' : 'bg-peligro-tinte border-peligro-borde'}`} role="status">
      <span className={`size-10 shrink-0 rounded-full grid place-items-center ${exito ? 'bg-exito text-white' : 'bg-peligro text-white'}`}>
        <Icono nombre={exito ? 'check' : 'close'} className="text-[22px]" />
      </span>
      <div className="min-w-0">
        <p className={`font-titulo font-semibold ${exito ? 'text-exito-texto' : 'text-peligro-texto'}`}>{exito ? 'Entrada registrada' : 'No se registró la entrada'}</p>
        {r.usuario && <p className="text-sm font-medium text-texto">{nombreCompleto(r.usuario)}</p>}
        <p className="text-sm text-texto-2 break-words">{exito ? (r.evento?.titulo ?? (r.qr ? folioInscripcion(r.qr.inscripcionId) : '')) : r.texto}</p>
      </div>
    </div>
  );
}

// ---------- Registro manual (sin pase QR) ----------

// El evento tiene un dia hoy (entre su primer y su ultimo dia)
const esDeHoy = (e, hoy) => !!e?.fecha && e.fecha <= hoy && (e.fechaFin ?? e.fecha) >= hoy;
// La ultima entrada fue hoy ("2026-12-02T10:30:00" -> "2026-12-02")
const entroHoy = (a, hoy) => !!a?.ultimaFechaEntrada && String(a.ultimaFechaEntrada).slice(0, 10) === hoy;

async function cargarInscritos(eventoId, token) {
  const [inscripciones, asistencias] = await Promise.all([inscritosDelEvento(eventoId, token), asistenciasDelEvento(eventoId, token).catch(() => [])]);
  // Solo los inscritos: en lista de espera o cancelados no entran
  const vigentes = (inscripciones ?? []).filter((i) => i.estado === 'INSCRITO');
  const ids = [...new Set(vigentes.map((i) => i.estudianteId))];
  const usuarios = ids.length ? await usuariosPorIds(ids, token).catch(() => []) : [];
  return { inscripciones: vigentes, asistencias: asistencias ?? [], usuarios: new Map((usuarios ?? []).map((u) => [u.id, u])) };
}

function RegistroManual({ onRegistro }) {
  const { sesion } = useAuth();
  const hoy = hoyIso();
  const [elegido, setElegido] = useState('');
  const [texto, setTexto] = useState('');
  const [marcando, setMarcando] = useState(null); // id de la inscripcion que se esta registrando
  const [errores, setErrores] = useState({}); // inscripcionId -> texto
  const eventos = useDatos(() => listarEventos({}, sesion.token), [], 'pase-lista-eventos');

  // Primero los de hoy; despues los proximos y al final los que ya pasaron. Cancelados no.
  const lista = useMemo(() => {
    const todos = (eventos.datos ?? []).filter((e) => e.estado !== 'CANCELADO');
    const deHoy = todos.filter((e) => esDeHoy(e, hoy));
    const vienen = todos.filter((e) => !deHoy.includes(e) && (e.fecha ?? '9999') > hoy).sort((a, b) => (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999'));
    const pasados = todos.filter((e) => !deHoy.includes(e) && !vienen.includes(e)).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));
    return [...deHoy, ...vienen, ...pasados];
  }, [eventos.datos, hoy]);
  const eventoId = lista.some((e) => String(e.id) === elegido) ? elegido : lista[0] ? String(lista[0].id) : '';
  const evento = lista.find((e) => String(e.id) === eventoId);
  const hoyHayEvento = esDeHoy(evento, hoy);

  const datos = useDatos(() => (eventoId ? cargarInscritos(eventoId, sesion.token) : Promise.resolve(null)), [eventoId]);
  const d = datos.datos;

  const filas = useMemo(() => {
    if (!d) return [];
    const t = texto.trim().toLowerCase();
    return d.inscripciones
      .map((i) => ({ i, u: d.usuarios.get(i.estudianteId), a: d.asistencias.find((x) => x.inscripcionId === i.id) }))
      .filter(({ i, u }) => !t || `${u ? `${nombreCompleto(u)} ${documento(u).valor}` : `usuario ${i.estudianteId}`} ${folioInscripcion(i.id)}`.toLowerCase().includes(t))
      .sort((x, y) => (x.u ? nombreCompleto(x.u) : '').localeCompare(y.u ? nombreCompleto(y.u) : '', 'es'));
  }, [d, texto]);
  const presentes = d?.asistencias.filter((a) => entroHoy(a, hoy)).length ?? 0;

  async function marcar({ i, u }) {
    setMarcando(i.id);
    setErrores((x) => ({ ...x, [i.id]: null }));
    try {
      await registrarAsistenciaManual(i, sesion.token);
      onRegistro({ tipo: 'exito', manual: true, usuario: u, evento, qr: { inscripcionId: i.id } });
      datos.recargar();
    } catch (err) {
      const t = mensajeInscripcion(err, 'el servicio de asistencia');
      setErrores((x) => ({ ...x, [i.id]: t }));
      onRegistro({ tipo: 'error', manual: true, usuario: u, texto: t });
    } finally {
      setMarcando(null);
    }
  }

  if (eventos.error && !eventos.datos) {
    return (
      <Tarjeta>
        <ErrorServicio servicio="El servicio de eventos" mensaje="Sin la lista de eventos no se puede elegir a quién registrar." onReintentar={eventos.recargar} />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta className="overflow-hidden">
      <div className="p-5 space-y-3 border-b border-borde">
        <Campo etiqueta="Evento">
          <Selector value={eventoId} onChange={(e) => { setElegido(e.target.value); setErrores({}); }} className="h-11" disabled={eventos.cargando && !eventos.datos}>
            {lista.length === 0 && <option value="">{eventos.cargando ? 'Cargando eventos...' : 'No hay eventos'}</option>}
            {lista.map((e) => (
              <option key={e.id} value={e.id}>
                {esDeHoy(e, hoy) ? 'Hoy · ' : ''}
                {e.titulo} · {textoFechas(e)}
              </option>
            ))}
          </Selector>
        </Campo>
        <Entrada icono="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, número de control, RFC o folio" aria-label="Buscar inscrito" />
        {evento && !hoyHayEvento && (
          <Aviso tipo="aviso">Este evento no tiene día hoy. La entrada se registra con la fecha de hoy, así que solo se puede marcar el día del evento.</Aviso>
        )}
        {d && (
          <p className="text-xs text-texto-2">
            <span className="tabular font-semibold text-texto">{presentes}</span> de <span className="tabular">{d.inscripciones.length}</span> inscritos ya entraron hoy
          </p>
        )}
      </div>

      {!eventoId ? (
        <Vacio icono="event" titulo="No hay eventos">
          Cuando haya un evento con inscritos, aparecerá aquí.
        </Vacio>
      ) : datos.cargando && !d ? (
        <div className="p-5">
          <EsqueletoTabla filas={4} columnas={2} />
        </div>
      ) : datos.error && !d ? (
        <ErrorServicio servicio="El servicio de inscripciones" mensaje={mensajeInscripcion(datos.error, 'el servicio de inscripciones')} onReintentar={datos.recargar} />
      ) : filas.length === 0 ? (
        <Vacio icono="group_off" titulo={texto ? 'Nadie coincide con la búsqueda' : 'Este evento no tiene inscritos'}>
          {texto ? 'Revisa lo que escribiste.' : 'Solo aparecen las personas con inscripción confirmada.'}
        </Vacio>
      ) : (
        <ul className="divide-y divide-borde-suave max-h-[440px] overflow-y-auto scroll-fino">
          {filas.map((f) => {
            const { i, u, a } = f;
            const yaEntro = entroHoy(a, hoy);
            const completo = !yaEntro && a && a.totalDiasEvento && a.diasAsistidos >= a.totalDiasEvento;
            return (
              <li key={i.id} className="px-5 py-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-texto truncate">{u ? nombreCompleto(u) : `Usuario #${i.estudianteId}`}</p>
                  <p className="text-xs text-texto-2 truncate">
                    {u ? (
                      <>
                        {nombreTipo(u.tipoUsuario)} · <span className="font-mono">{documento(u).valor}</span>
                      </>
                    ) : (
                      folioInscripcion(i.id)
                    )}
                    {a?.diasAsistidos > 0 && a?.totalDiasEvento > 1 && <span className="tabular"> · {a.diasAsistidos} de {a.totalDiasEvento} días</span>}
                  </p>
                  {errores[i.id] && <p className="text-xs text-peligro-texto mt-0.5 break-words">{errores[i.id]}</p>}
                </div>
                {yaEntro ? (
                  <Insignia tono="exito" punto>
                    Entró {hora(new Date(a.ultimaFechaEntrada)).slice(0, 5)}
                  </Insignia>
                ) : completo ? (
                  <Insignia tono="info">Completó sus días</Insignia>
                ) : (
                  <Boton tamano="sm" variante="secundario" icono="how_to_reg" cargando={marcando === i.id} disabled={!hoyHayEvento || (marcando !== null && marcando !== i.id)} onClick={() => marcar(f)}>
                    Registrar entrada
                  </Boton>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Tarjeta>
  );
}

export default function PaseLista() {
  const { sesion } = useAuth();
  const [modo, setModo] = useState('qr'); // qr | manual
  const [camara, setCamara] = useState(false);
  const [manual, setManual] = useState('');
  const [ultimo, setUltimo] = useState(null);
  const [registros, setRegistros] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);
  const recientes = useRef(new Map()); // codigo -> hora en que se mando
  const audio = useRef(null); // AudioContext del bip (se crea con un gesto del usuario)

  // Los navegadores solo dejan sonar audio despues de un clic; por eso se prepara al encender la camara o al registrar a mano.
  function prepararAudio() {
    try {
      if (!audio.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audio.current = Ctx ? new Ctx() : null;
      }
      audio.current?.resume?.();
    } catch {
      audio.current = null;
    }
  }

  const registrar = useCallback(
    async (codigo) => {
      if (!codigo || ocupado.current) return;
      const antes = recientes.current.get(codigo);
      if (antes && Date.now() - antes < REPETIDO_MS) return;
      recientes.current.set(codigo, Date.now());
      ocupado.current = true;
      setEnviando(true);
      let r;
      try {
        const qr = await verificarQr(codigo, sesion.token);
        r = { tipo: 'exito', qr, ...(await detalles(qr, sesion.token)) };
        navigator.vibrate?.(80);
        reproducirBip(audio.current, true);
      } catch (err) {
        r = { tipo: 'error', texto: mensajeInscripcion(err, 'el servicio de códigos QR') };
        navigator.vibrate?.([60, 60, 60]);
        reproducirBip(audio.current, false);
      }
      r = { ...r, id: Date.now(), hora: new Date() };
      setUltimo(r);
      setRegistros((lista) => [r, ...lista].slice(0, 50));
      setEnviando(false);
      ocupado.current = false;
    },
    [sesion.token],
  );

  // El aviso grande se quita a los 6 s para el siguiente
  useEffect(() => {
    if (!ultimo) return undefined;
    const t = setTimeout(() => setUltimo(null), 6000);
    return () => clearTimeout(t);
  }, [ultimo]);

  async function enviarManual(e) {
    e.preventDefault();
    const codigo = manual.trim();
    if (!codigo) return;
    prepararAudio(); // el submit es un gesto del usuario: aprovecha para habilitar el bip
    recientes.current.delete(codigo); // a mano siempre se manda
    await registrar(codigo);
    setManual('');
  }

  // Lo que se marca a mano tambien va a la lista de esta sesion
  const agregarManual = useCallback((r) => {
    setRegistros((lista) => [{ ...r, id: Date.now() + Math.random(), hora: new Date() }, ...lista].slice(0, 50));
  }, []);

  function cambiarModo(m) {
    setModo(m);
    if (m === 'manual') setCamara(false);
  }

  const correctos = registros.filter((r) => r.tipo === 'exito').length;

  return (
    <>
      <TituloPagina
        titulo="Pase de lista"
        subtitulo={modo === 'qr' ? 'Escanea el pase QR de cada inscrito para registrar su entrada de hoy.' : 'Elige el evento y marca la entrada de quien no trae su pase QR.'}
      >
        <Segmentado
          valor={modo}
          onChange={cambiarModo}
          opciones={[
            { valor: 'qr', texto: 'Con QR' },
            { valor: 'manual', texto: 'Sin QR' },
          ]}
        />
        {modo === 'qr' && (
          <Boton variante={camara ? 'secundario' : 'primario'} icono={camara ? 'videocam_off' : 'qr_code_scanner'} onClick={() => { prepararAudio(); setCamara((c) => !c); }}>
            {camara ? 'Apagar cámara' : 'Encender cámara'}
          </Boton>
        )}
      </TituloPagina>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {modo === 'manual' ? (
          <div className="self-start">
            <RegistroManual onRegistro={agregarManual} />
          </div>
        ) : (
        <div className="space-y-4">
          <Tarjeta className="p-5">
            <Camara activa={camara} onCodigo={registrar} ocupado={ocupado} />
            <div className="mt-4 min-h-[76px]">
              {enviando ? (
                <div className="rounded-xl border border-borde bg-lienzo p-4 flex items-center gap-3 text-sm text-texto-2">
                  <Icono nombre="progress_activity" className="text-[22px] animate-spin text-marino" />
                  Revisando el pase...
                </div>
              ) : ultimo ? (
                <Resultado key={ultimo.id} r={ultimo} />
              ) : (
                <p className="text-sm text-texto-2 flex items-center gap-2 py-4">
                  <Icono nombre="info" className="text-[18px]" />
                  Se acepta un escaneo por persona al día, desde 30 minutos antes de que empiece el evento.
                </p>
              )}
            </div>
          </Tarjeta>

          <Tarjeta className="p-5">
            <form onSubmit={enviarManual} className="flex flex-wrap items-end gap-3">
              <Campo etiqueta="Registrar con el código" ayuda="Si la cámara no lee el pase, escribe o pega el código que aparece debajo del QR." className="flex-1 min-w-[220px]">
                <Entrada icono="keyboard" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Código del pase" autoComplete="off" spellCheck={false} className="font-mono" />
              </Campo>
              <Boton type="submit" icono="how_to_reg" cargando={enviando} disabled={!manual.trim()} className="h-11">
                Registrar entrada
              </Boton>
            </form>
          </Tarjeta>
        </div>
        )}

        <Tarjeta className="overflow-hidden self-start">
          <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
            <div>
              <h2 className="font-titulo text-lg font-semibold text-texto">Registros de esta sesión</h2>
              <p className="text-xs text-texto-2 mt-0.5">
                {correctos} {correctos === 1 ? 'entrada registrada' : 'entradas registradas'} · se borran al salir de la página
              </p>
            </div>
            {registros.length > 0 && (
              <Boton variante="fantasma" tamano="sm" icono="delete_sweep" onClick={() => setRegistros([])}>
                Limpiar
              </Boton>
            )}
          </div>
          {registros.length === 0 ? (
            <Vacio icono="fact_check" titulo="Aún no hay registros">
              Las entradas que registres, con QR o sin él, aparecerán aquí.
            </Vacio>
          ) : (
            <ul className="divide-y divide-borde-suave max-h-[560px] overflow-y-auto scroll-fino">
              {registros.map((r) => (
                <li key={r.id} className="px-5 py-3 flex items-start gap-3">
                  <Icono nombre={r.tipo === 'exito' ? 'check_circle' : 'cancel'} relleno className={`text-[20px] mt-0.5 ${r.tipo === 'exito' ? 'text-exito' : 'text-peligro'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-texto truncate">
                      {r.usuario ? nombreCompleto(r.usuario) : r.qr ? folioInscripcion(r.qr.inscripcionId) : 'Entrada no registrada'}
                    </p>
                    <p className="text-xs text-texto-2 break-words">
                      {r.tipo === 'exito' ? [r.usuario && documento(r.usuario).valor, r.evento?.titulo, r.manual && 'Sin QR'].filter(Boolean).join(' · ') || 'Entrada registrada' : r.texto}
                    </p>
                  </div>
                  <span className="text-xs text-tenue tabular whitespace-nowrap">{hora(r.hora)}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      {modo === 'qr' && !window.isSecureContext && (
        <Aviso tipo="aviso" className="mt-4">
          Estás entrando por una dirección sin https: el navegador no deja usar la cámara. Usa el registro con el código o abre el sistema desde https.
        </Aviso>
      )}
    </>
  );
}
