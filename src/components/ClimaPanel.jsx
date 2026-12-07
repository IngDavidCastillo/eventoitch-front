// Tarjeta pequena de clima para el panel: el ultimo pronostico guardado (ms-clima) de los proximos eventos.
// Solo lee; para consultar un pronostico nuevo o cambiar los umbrales se abre la vista de Clima.
// ESTUDIANTE / DOCENTE / INVITADO: ven los eventos de todo el campus, pero sin la probabilidad de lluvia (se muestra
// como estara el cielo). Sus eventos inscritos abren su clima; los demas llevan a Eventos para inscribirse.
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDatos from '../hooks/useDatos';
import { listarEventos } from '../api/eventos';
import { climaDeEvento } from '../api/misServicios';
import { misInscripciones } from '../api/inscripciones';
import { ROLES_QUE_RESERVAN } from '../utils/formato';
import { eventosProximos, grados, iconoClima, pct, primeraMayuscula, tienePronostico } from '../utils/clima';
import { fechaCorta } from '../utils/fechas';
import Icono from './Icono';
import { EncabezadoTarjeta, EsqueletoTabla, Insignia, Tarjeta, Vacio } from './ui';

const CUANTOS = 3;

// Proximos eventos con su ultimo pronostico. Si ms-clima no responde para uno, ese se muestra sin datos.
// Para estudiante/docente/invitado tambien se traen sus inscripciones (si fallan, ningun evento cuenta como suyo).
async function cargar(token, esStaff, usuarioId) {
  const [eventos, inscripciones] = await Promise.all([
    listarEventos({}, token),
    esStaff ? Promise.resolve(null) : misInscripciones(usuarioId, token).catch(() => []),
  ]);
  const mios = new Set((inscripciones ?? []).filter((i) => i.estado !== 'CANCELADO').map((i) => String(i.eventoId)));
  const proximos = eventosProximos(eventos).slice(0, CUANTOS);
  let sinServicio = false;
  const filas = await Promise.all(
    proximos.map(async (evento) => {
      try {
        return { evento, clima: await climaDeEvento(evento.id, token) };
      } catch {
        sinServicio = true;
        return { evento, clima: null };
      }
    }),
  );
  return { filas, sinServicio, mios };
}

export default function ClimaPanel({ className = '' }) {
  const { sesion } = useAuth();
  const esStaff = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const datos = useDatos(() => cargar(sesion.token, esStaff, sesion.usuarioId), [sesion.token, esStaff, sesion.usuarioId], `clima-panel-${sesion.usuarioId}`);
  const d = datos.datos;

  return (
    <Tarjeta className={`flex flex-col ${className}`}>
      <EncabezadoTarjeta titulo="Clima de próximos eventos" subtitulo="Último pronóstico guardado">
        <Icono nombre="partly_cloudy_day" className="text-[22px] text-oro" />
      </EncabezadoTarjeta>

      {datos.error && !d ? (
        <Vacio icono="cloud_off" titulo="No se pudo cargar el clima">
          El servicio de eventos no respondió.
        </Vacio>
      ) : !d ? (
        <EsqueletoTabla filas={3} columnas={2} />
      ) : d.filas.length === 0 ? (
        <Vacio icono="wb_sunny" titulo="Sin eventos próximos">
          Cuando haya eventos con fecha aparecerá su pronóstico.
        </Vacio>
      ) : (
        <ul className="escalonado px-5 pb-4 space-y-2 flex-1">
          {d.filas.map(({ evento, clima }) => (
            <li key={evento.id}>
              <Link
                to={esStaff || d.mios.has(String(evento.id)) ? `/clima?evento=${evento.id}` : '/eventos'}
                className="flex items-center gap-3 vidrio-sutil elevar rounded-2xl p-3"
              >
                <span className={`grid place-items-center size-10 shrink-0 rounded-lg ${clima?.alertaRiesgo ? 'bg-aviso-tinte text-aviso-texto' : 'bg-marino-tinte text-marino'}`}>
                  <Icono nombre={iconoClima(clima)} className="text-[22px]" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-texto truncate">{evento.titulo ?? `Evento #${evento.id}`}</span>
                  <span className="block text-xs text-texto-2 tabular">
                    {fechaCorta(evento.fecha)}
                    {!tienePronostico(clima) ? ' · Sin pronóstico' : esStaff ? ` · Lluvia ${pct(clima.probabilidadLluvia)}` : ` · ${primeraMayuscula(clima.condicionClimatica)}`}
                  </span>
                </span>
                {tienePronostico(clima) && (
                  <span className="text-right">
                    <span className="block font-titulo text-lg font-semibold text-texto tabular leading-none">{grados(clima.temperatura)}</span>
                    {clima.alertaRiesgo && (
                      <Insignia tono="aviso" className="mt-1">
                        Riesgo
                      </Insignia>
                    )}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {d?.sinServicio && (
        <p className="px-5 pb-3 text-xs text-texto-2 flex items-center gap-1.5">
          <Icono nombre="info" className="text-[16px]" /> ms-clima no respondió para algunos eventos.
        </p>
      )}
      <Link to="/clima" className="mt-auto border-t border-borde px-5 py-3 text-sm font-semibold text-marino hover:bg-borde-suave text-center">
        Ver clima completo →
      </Link>
    </Tarjeta>
  );
}
