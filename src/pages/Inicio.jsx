// Pagina publica de inicio, antes de iniciar sesion.
// Rediseno Stitch v2 (dic-2026, diseno-stitch/v2/inicio): todo en vidrio (liquid glass) sobre el fondo de manchas
// marino, oro y cielo que pone index.css en el body. El modo oscuro sale solo porque se usan los tokens.
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icono from '../components/Icono';
import Marca from '../components/layout/Marca';
import EscudoITCH from '../components/layout/EscudoITCH';
import BotonTema from '../components/BotonTema';
import EventosPublicos from '../components/EventosPublicos';

const ESPACIOS = [
  { icono: 'theater_comedy', titulo: 'Auditorios', texto: 'Congresos, conferencias y ceremonias.' },
  { icono: 'meeting_room', titulo: 'Aulas', texto: 'Talleres, cursos y sesiones de grupo.' },
  { icono: 'computer', titulo: 'Laboratorios', texto: 'Prácticas y eventos con equipo de cómputo.' },
  { icono: 'sports_soccer', titulo: 'Canchas', texto: 'Torneos y actividades deportivas.' },
];

const PASOS = [
  { icono: 'person_add', titulo: 'Crea tu cuenta', texto: 'Regístrate con tu número de control de estudiante o con tu correo si eres invitado.', pie: 'Validación con el padrón de usuarios' },
  { icono: 'event_available', titulo: 'Consulta la agenda', texto: 'Mira qué auditorios, aulas y canchas están libres en cada horario de la semana.', pie: 'Disponibilidad en tiempo real' },
  { icono: 'verified', titulo: 'Reserva sin choques', texto: 'Los organizadores apartan un espacio para uno o varios días; el sistema no deja que dos reservas se crucen.', pie: 'Revisión de choques automática' },
];

// Clases de los botones tipo "pildora de vidrio" (los mismos que <Boton>, pero aqui son <Link>)
const PILDORA = 'boton-vidrio inline-flex items-center justify-center gap-2 rounded-full font-semibold';
const PRIMARIO = `${PILDORA} boton-vidrio-oscuro bg-marino/90 text-white hover:bg-marino`;
const SECUNDARIO = `${PILDORA} border border-borde bg-superficie/55 text-texto hover:bg-superficie/80`;

// Vista previa decorativa de la app (no son datos reales): agenda de la semana, dos espacios y un medidor.
function VistaPrevia() {
  // Lunes a viernes de la semana actual, con el dia de hoy marcado (sabado y domingo marcan el lunes)
  const hoy = new Date();
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'].map((d, i) => {
    const f = new Date(lunes);
    f.setDate(lunes.getDate() + i);
    return [d, String(f.getDate()).padStart(2, '0'), f.toDateString() === hoy.toDateString()];
  });
  const marcado = dias.some((d) => d[2]) ? dias.findIndex((d) => d[2]) : 0;
  const r = 34;
  const largo = 2 * Math.PI * r;
  return (
    <div className="relative" aria-hidden="true">
      <div className="vidrio rounded-3xl p-5 flotar">
        <div className="flex items-center justify-between">
          <p className="font-titulo font-semibold text-texto text-sm flex items-center gap-2">
            <Icono nombre="calendar_month" className="text-[18px] text-marino" /> Agenda semanal del campus
          </p>
          <span className="font-mono text-[11px] text-texto-2">VISTA PREVIA</span>
        </div>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {dias.map(([d, n], i) => (
            <div
              key={d}
              className={`rounded-2xl py-2.5 text-center ${i === marcado ? 'bg-marino text-white shadow-lg' : 'vidrio-sutil text-texto'}`}
            >
              <p className={`text-[11px] ${i === marcado ? 'text-white/75' : 'text-texto-2'}`}>{d}</p>
              <p className="font-titulo font-semibold tabular">{n}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto] gap-4">
        <div className="space-y-4">
          <div className="vidrio rounded-3xl p-4 flotar" style={{ animationDelay: '-2s' }}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-titulo font-semibold text-texto">Auditorio</p>
              <span className="rounded-full border border-oro-borde bg-oro-tinte px-2 py-0.5 text-[10px] font-semibold text-oro-texto">RESERVADA</span>
            </div>
            <p className="font-mono text-xs text-texto-2 mt-1">10:00 – 13:00 h</p>
          </div>
          <div className="vidrio rounded-3xl p-4 flotar" style={{ animationDelay: '-4s' }}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-titulo font-semibold text-texto">Laboratorio 1</p>
              <span className="rounded-full border border-exito-borde bg-exito-tinte px-2 py-0.5 text-[10px] font-semibold text-exito-texto">DISPONIBLE</span>
            </div>
            <p className="text-xs text-texto-2 mt-1">Libre todo el turno vespertino</p>
          </div>
        </div>
        <div className="vidrio rounded-3xl p-4 grid place-items-center flotar" style={{ animationDelay: '-3s' }}>
          <div className="relative size-24">
            <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
              <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-borde" />
              <circle
                cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round"
                className="text-marino dibujar"
                style={{ '--largo': largo, strokeDasharray: `${largo * 0.64} ${largo}` }}
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center font-titulo font-semibold text-xl text-texto tabular">64%</span>
          </div>
          <p className="text-xs text-texto-2 mt-2">Ocupación hoy</p>
        </div>
      </div>
    </div>
  );
}

export default function Inicio() {
  const { sesion } = useAuth();

  return (
    <div className="min-h-screen">
      {/* Barra superior de vidrio, flotante */}
      <header className="sticky top-0 z-20 px-3 md:px-6 pt-3">
        <div className="vidrio-fuerte max-w-6xl mx-auto rounded-full h-14 pl-2 sm:pl-4 pr-2 flex items-center gap-2 sm:gap-6">
          {/* En celular solo el logo, para que quepan los botones en una linea */}
          <Link to="/" className="sm:hidden shrink-0" aria-label="EventoITCH">
            <img src="/img/logo-icono.png" alt="" width={40} height={40} className="size-10 rounded-full ring-1 ring-borde shadow-sm" />
          </Link>
          <div className="hidden sm:block">
            <Marca />
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-texto-2 ml-4">
            <a href="#eventos" className="hover:text-texto">Eventos</a>
            <a href="#espacios" className="hover:text-texto">Espacios</a>
            <a href="#como-funciona" className="hover:text-texto">Cómo funciona</a>
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <BotonTema className="!rounded-full" />
            {sesion ? (
              <Link to="/panel" className={`${PRIMARIO} h-10 px-4 sm:px-5 text-sm whitespace-nowrap`}>Ir a mi panel</Link>
            ) : (
              <>
                <Link to="/login" className={`${SECUNDARIO} h-10 px-3.5 sm:px-4 text-[13px] sm:text-sm whitespace-nowrap`}>Iniciar sesión</Link>
                <Link to="/registro" className={`${PRIMARIO} h-10 px-3.5 sm:px-5 text-[13px] sm:text-sm whitespace-nowrap`}>Crear cuenta</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Portada */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-14 pb-12 md:pt-20 grid lg:grid-cols-2 gap-12 items-center aparecer">
        <div>
          <p className="vidrio-sutil inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-texto-2">
            <span className="size-1.5 rounded-full bg-oro" />
            Tecnológico Nacional de México · Campus Chilpancingo
          </p>
          <h1 className="font-titulo text-[34px] leading-[1.1] md:text-[52px] font-semibold text-texto mt-5 tracking-tight">
            Todos los eventos del Tec, en un solo lugar
          </h1>
          <p className="text-texto-2 text-[17px] leading-relaxed mt-5 max-w-xl">
            Consulta la agenda de auditorios, aulas, laboratorios y canchas, y reserva espacios para congresos, talleres y actividades sin papeleo y sin choques de horario.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={sesion ? '/agenda' : '/login'} className={`${PRIMARIO} h-12 px-6`}>
              Ver agenda <Icono nombre="arrow_forward" className="text-[18px]" />
            </Link>
            <Link to="/registro" className={`${SECUNDARIO} h-12 px-6`}>Crear cuenta</Link>
          </div>
        </div>
        <VistaPrevia />
      </section>

      <EventosPublicos />

      {/* Espacios */}
      <section id="espacios" className="max-w-6xl mx-auto px-4 md:px-6 py-14">
        <p className="etiqueta text-oro">Infraestructura del campus</p>
        <h2 className="font-titulo text-[28px] font-semibold text-texto mt-2">Espacios que puedes consultar</h2>
        <div className="escalonado mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ESPACIOS.map((e) => (
            <div key={e.titulo} className="vidrio elevar rounded-3xl p-6">
              <span className="size-11 rounded-2xl bg-marino-tinte text-marino grid place-items-center">
                <Icono nombre={e.icono} className="text-[22px]" />
              </span>
              <p className="font-titulo font-semibold text-texto mt-4">{e.titulo}</p>
              <p className="text-sm text-texto-2 mt-1">{e.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="max-w-6xl mx-auto px-4 md:px-6 py-14">
        <p className="etiqueta text-oro">Procedimiento digital</p>
        <h2 className="font-titulo text-[28px] font-semibold text-texto mt-2">Cómo funciona</h2>
        <div className="relative mt-8">
          {/* Linea que une los tres pasos */}
          <div className="hidden md:block absolute left-[16%] right-[16%] top-[44px] h-px bg-gradient-to-r from-transparent via-marino/30 to-transparent" />
          <div className="escalonado relative grid md:grid-cols-3 gap-5">
            {PASOS.map((p, i) => (
              <div key={p.titulo} className="vidrio elevar rounded-3xl p-6 flex flex-col">
                <span className="size-9 rounded-full bg-marino text-white grid place-items-center font-titulo font-semibold text-sm shadow-lg">{i + 1}</span>
                <p className="font-titulo font-semibold text-texto mt-5 flex items-center gap-2">
                  <Icono nombre={p.icono} className="text-[20px] text-marino" /> {p.titulo}
                </p>
                <p className="text-sm text-texto-2 mt-2 leading-relaxed">{p.texto}</p>
                <p className="mt-auto pt-5 text-xs text-exito-texto flex items-center gap-1.5">
                  <span className="vidrio-sutil inline-flex items-center gap-1.5 rounded-full px-2.5 py-1">
                    <Icono nombre="check_circle" className="text-[16px]" /> {p.pie}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="vidrio mt-8 rounded-3xl p-6 md:px-8 flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1">
            <p className="font-titulo text-lg font-semibold text-texto">¿Necesitas reservar un espacio para una actividad académica?</p>
            <p className="text-sm text-texto-2 mt-1">Los organizadores y administradores reservan auditorios, aulas, laboratorios y canchas desde su panel.</p>
          </div>
          <Link to="/login" className={`${PRIMARIO} h-11 px-5`}>
            <Icono nombre="add_circle" className="text-[18px]" /> Nueva reserva
          </Link>
        </div>
      </section>

      {/* Pie de pagina: vidrio marino */}
      <footer className="px-3 md:px-6 pb-6">
        <div className="max-w-6xl mx-auto rounded-3xl bg-marca text-white shadow-2xl overflow-hidden">
          <div className="px-6 md:px-10 py-10 grid md:grid-cols-3 gap-8">
            <div>
              <Marca claro />
              <div className="flex items-center gap-3 mt-5">
                <EscudoITCH claro className="size-14" />
                <p className="text-sm text-white/65 leading-relaxed">Instituto Tecnológico de Chilpancingo · Tecnológico Nacional de México. Chilpancingo de los Bravo, Guerrero.</p>
              </div>
            </div>
            <div>
              <p className="etiqueta text-oro-claro">Navegación</p>
              <ul className="mt-3 space-y-2 text-sm text-white/75">
                <li><Link to="/login" className="hover:text-white">Agenda de espacios</Link></li>
                <li><a href="#como-funciona" className="hover:text-white">Cómo funciona</a></li>
                <li><Link to="/registro" className="hover:text-white">Crear cuenta</Link></li>
              </ul>
            </div>
            <div>
              <p className="etiqueta text-oro-claro">Proyecto integrador</p>
              <p className="mt-3 text-sm text-white/75">Taller de Programación Web · Arquitectura de microservicios EventoITCH.</p>
            </div>
          </div>
          <div className="border-t border-white/10">
            <p className="px-6 md:px-10 py-5 text-xs text-white/55">© {new Date().getFullYear()} Instituto Tecnológico de Chilpancingo · TecNM</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
