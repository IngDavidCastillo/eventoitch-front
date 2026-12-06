// Esqueleto de las pantallas privadas: menu lateral azul (escritorio), barra superior,
// pie institucional y barra de pestanas abajo en celular. Tambien abre el panel "Nueva reserva"
// desde cualquier pantalla con useNuevaReserva().
import { Suspense, createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES_QUE_RESERVAN, nombreCompleto, nombreTipo } from '../../utils/formato';
import Icono from '../Icono';
import { Avatar, Boton, Modal } from '../ui';
import { preferencia } from '../../utils/preferencias';
import Marca from './Marca';
import BotonTema from '../BotonTema';
import IndicadorServicios from '../IndicadorServicios';
import CampanaNotificaciones from '../CampanaNotificaciones';
import BarraCarga from '../BarraCarga';
import NuevaReserva from '../../pages/NuevaReserva';

const ReservaContext = createContext(null);
const CLAVE_MENU = 'eventoitch-menu-cerrado';
export const useNuevaReserva = () => useContext(ReservaContext);

const MENU = [
  { a: '/panel', texto: 'Inicio', icono: 'space_dashboard' },
  { a: '/agenda', texto: 'Agenda de espacios', icono: 'calendar_month' },
  { a: '/reservas', texto: 'Reservas', icono: 'event_available' },
  { a: '/eventos', texto: 'Eventos', icono: 'event' },
  { a: '/inscripciones', texto: 'Mis inscripciones', icono: 'how_to_reg', roles: ['ESTUDIANTE', 'DOCENTE', 'INVITADO'] },
  { a: '/inscritos', texto: 'Inscritos', icono: 'groups', roles: ['ORGANIZADOR', 'ADMINISTRADOR'] },
  { a: '/pase-lista', texto: 'Pase de lista', icono: 'qr_code_scanner', roles: ['ORGANIZADOR', 'ADMINISTRADOR'] },
  { a: '/usuarios', texto: 'Usuarios', icono: 'group', roles: ['ADMINISTRADOR'] },
  { a: '/categorias', texto: 'Categorías', icono: 'sell', roles: ['ADMINISTRADOR', 'ORGANIZADOR'] },
  { a: '/espacios', texto: 'Espacios', icono: 'location_city', roles: ['ADMINISTRADOR', 'ORGANIZADOR'] },
  { a: '/constancias', texto: 'Constancias', icono: 'workspace_premium' },
  { a: '/notificaciones', texto: 'Notificaciones', icono: 'notifications' },
  { a: '/reportes', texto: 'Reportes', icono: 'bar_chart', roles: ['ADMINISTRADOR', 'ORGANIZADOR'] },
  { a: '/clima', texto: 'Clima', icono: 'partly_cloudy_day' },
];

const TITULOS = { '/panel': 'Panel principal', '/agenda': 'Agenda', '/reservas': 'Reservas', '/usuarios': 'Usuarios', '/perfil': 'Mi perfil', '/categorias': 'Categorías', '/espacios': 'Espacios', '/eventos': 'Eventos', '/inscripciones': 'Mis inscripciones', '/inscritos': 'Inscritos', '/pase-lista': 'Pase de lista', '/constancias': 'Constancias', '/notificaciones': 'Notificaciones', '/reportes': 'Reportes', '/clima': 'Clima' };

function MenuLateral({ onNueva, cerrado }) {
  const { sesion, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const reserva = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const item = ({ isActive }) =>
    `relative flex items-center gap-3 h-10 px-3 rounded-lg text-sm transition-colors ${cerrado ? 'justify-center' : ''} ${isActive ? 'bg-[var(--menu-activo-bg)] text-[var(--menu-activo-texto)] font-semibold' : 'text-[var(--menu-texto-2)] hover:text-[var(--menu-texto)] hover:bg-[var(--menu-hover-bg)]'}`;

  return (
    <aside className={`hidden lg:flex fixed inset-y-0 left-0 flex-col menu-lateral text-[var(--menu-texto)] z-30 border-r border-[var(--menu-borde)] transition-[width] duration-200 ${cerrado ? 'w-[76px]' : 'w-[260px]'}`}>
      <div className={`h-16 flex items-center border-b border-[var(--menu-borde)] ${cerrado ? 'justify-center' : 'px-5'}`}>
        <Marca menu compacto={cerrado} />
      </div>
      <div className={`flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-6 ${cerrado ? 'p-3' : 'p-4'}`}>
        {reserva &&
          (cerrado ? (
            <button
              type="button"
              onClick={onNueva}
              title="Nueva reserva"
              aria-label="Nueva reserva"
              className="h-10 w-full grid place-items-center rounded-lg bg-oro text-marino hover:brightness-105"
            >
              <Icono nombre="add" className="text-[22px]" />
            </button>
          ) : (
            // Boton dorado solido (el tinte claro de variante="oro" se veia deslavado sobre el azul de la barra)
            <button
              type="button"
              onClick={onNueva}
              className="group relative h-10 w-full overflow-hidden rounded-lg bg-gradient-to-b from-oro-claro to-oro text-marino-noche text-sm font-semibold shadow-[0_6px_18px_-6px_rgba(201,162,115,0.7)] ring-1 ring-white/20 transition-all duration-200 hover:-translate-y-px hover:shadow-[0_10px_24px_-8px_rgba(201,162,115,0.9)] active:translate-y-0"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" aria-hidden="true" />
              <span className="relative flex items-center justify-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-marino-noche/15 transition-transform duration-300 group-hover:rotate-90">
                  <Icono nombre="add" className="text-[18px]" />
                </span>
                Nueva reserva
              </span>
            </button>
          ))}
        <nav className="flex flex-col gap-1">
          {MENU.filter((m) => !m.roles || m.roles.includes(sesion.rol)).map((m) => (
            <NavLink key={m.a} to={m.a} className={item} title={cerrado ? m.texto : undefined} aria-label={cerrado ? m.texto : undefined}>
              {({ isActive }) => (
                <>
                  {isActive && <span className={`absolute top-2 bottom-2 w-1 rounded-r bg-oro ${cerrado ? '-left-3' : '-left-4'}`} />}
                  <Icono nombre={m.icono} className="text-[20px]" relleno={isActive} />
                  {!cerrado && m.texto}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div>
          {!cerrado && <p className="etiqueta text-[var(--menu-label)] px-3 mb-2">Mi cuenta</p>}
          <nav className="flex flex-col gap-1">
            <NavLink to="/perfil" className={item} title={cerrado ? 'Mi perfil' : undefined} aria-label={cerrado ? 'Mi perfil' : undefined}>
              <Icono nombre="person" className="text-[20px]" />
              {!cerrado && 'Mi perfil'}
            </NavLink>
            <button
              onClick={async () => {
                await cerrarSesion();
                navigate('/login');
              }}
              title={cerrado ? 'Cerrar sesión' : undefined}
              aria-label={cerrado ? 'Cerrar sesión' : undefined}
              className={`flex items-center gap-3 h-10 px-3 rounded-lg text-sm text-[var(--menu-texto-2)] hover:text-[var(--menu-texto)] hover:bg-[var(--menu-hover-bg)] ${cerrado ? 'justify-center' : ''}`}
            >
              <Icono nombre="logout" className="text-[20px]" />
              {!cerrado && 'Cerrar sesión'}
            </button>
          </nav>
        </div>
      </div>
    </aside>
  );
}

function BarraSuperior() {
  const { sesion, perfil } = useAuth();
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-20 h-16 bg-superficie/55 backdrop-blur-2xl backdrop-saturate-150 border-b border-borde flex items-center gap-4 px-4 md:px-8">
      <div className="hidden md:block">
        <Marca />
      </div>
      <div className="md:hidden">
        <Marca compacto />
      </div>
      <nav aria-label="Ruta" className="hidden md:flex items-center gap-2 text-sm">
        <Link to="/panel" className="text-texto-2 hover:text-texto">
          Inicio
        </Link>
        <Icono nombre="chevron_right" className="text-[16px] text-tenue" />
        <span className="font-semibold text-texto">{TITULOS[pathname] ?? 'EventoITCH'}</span>
      </nav>
      <p className="md:hidden font-titulo font-semibold text-texto">{TITULOS[pathname]}</p>
      <div className="ml-auto flex items-center gap-3">
        <IndicadorServicios />
        <CampanaNotificaciones />
        <BotonTema />
        <Link to="/perfil" className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-borde-suave">
          <div className="hidden sm:block text-right leading-tight">
            <p className="text-sm font-semibold text-texto">{perfil ? nombreCompleto(perfil) : '...'}</p>
            <p className="etiqueta text-[10px] text-oro">{nombreTipo(sesion.rol)}</p>
          </div>
          <Avatar perfil={perfil} />
        </Link>
      </div>
    </header>
  );
}

function PieInstitucional() {
  return (
    <footer className="mt-10 border-t border-borde px-4 md:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-texto-2">
      <p>
        <b className="text-texto">EventoITCH</b> · Instituto Tecnológico de Chilpancingo · TecNM
      </p>
      <p>Sistema de gestión de eventos y espacios</p>
    </footer>
  );
}

// Pestanas abajo en celular: Inicio, Agenda, Reservas, Perfil y "Mas" (lo demas del menu lateral que puede ver
// su rol: Usuarios, Categorias, Espacios... y Cerrar sesion). Asi se llega a todo desde el telefono.
const TABS_CELULAR = ['/panel', '/agenda', '/reservas', '/perfil'];

function BarraCelular({ onNueva }) {
  const { sesion, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mas, setMas] = useState(false);
  const reserva = ROLES_QUE_RESERVAN.includes(sesion.rol);
  const tabs = [
    { a: '/panel', texto: 'Inicio', icono: 'home' },
    { a: '/agenda', texto: 'Agenda', icono: 'calendar_month' },
    { a: '/reservas', texto: 'Reservas', icono: 'event_available' },
    { a: '/perfil', texto: 'Perfil', icono: 'person' },
  ];
  const extras = MENU.filter((m) => !TABS_CELULAR.includes(m.a) && (!m.roles || m.roles.includes(sesion.rol)));
  const enExtra = extras.some((m) => pathname.startsWith(m.a));
  // En escritorio el dock muestra TODAS las opciones del rol (etiquetas cortas para que quepan) + Perfil.
  const CORTOS = {
    '/panel': 'Inicio', '/agenda': 'Agenda', '/reservas': 'Reservas', '/eventos': 'Eventos',
    '/inscripciones': 'Inscrito', '/inscritos': 'Inscritos', '/pase-lista': 'Pase', '/usuarios': 'Usuarios',
    '/categorias': 'Categorías', '/espacios': 'Espacios', '/constancias': 'Constancia', '/notificaciones': 'Avisos',
    '/reportes': 'Reportes', '/clima': 'Clima',
  };
  const itemsEscritorio = [
    ...MENU.filter((m) => !m.roles || m.roles.includes(sesion.rol)).map((m) => ({ a: m.a, icono: m.icono, corto: CORTOS[m.a] ?? m.texto })),
    { a: '/perfil', icono: 'person', corto: 'Perfil' },
  ];
  return (
    <>
      {reserva && (
        <button
          onClick={onNueva}
          aria-label="Nueva reserva"
          className="fixed z-30 right-4 bottom-20 lg:bottom-28 h-12 pl-4 pr-5 rounded-full bg-marino text-white shadow-lg flex items-center gap-2 text-sm font-semibold"
        >
          <Icono nombre="add" className="text-[20px]" />
          Nueva reserva
        </button>
      )}

      {/* Escritorio: dock de vidrio flotante con TODAS las opciones del rol */}
      <nav
        aria-label="Navegación"
        className="hidden lg:flex fixed z-30 bottom-5 left-1/2 -translate-x-1/2 max-w-[94vw] items-center gap-1 px-2 h-[72px] rounded-2xl vidrio overflow-x-auto scroll-fino"
      >
        {itemsEscritorio.map((t) => (
          <NavLink
            key={t.a}
            to={t.a}
            title={t.corto}
            className={({ isActive }) =>
              `shrink-0 flex flex-col items-center justify-center gap-0.5 min-w-[64px] px-2 h-14 rounded-xl text-[11px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'bg-marino/12 text-marino' : 'text-texto-2 hover:text-texto hover:bg-black/5'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icono nombre={t.icono} className="text-[22px]" relleno={isActive} />
                {t.corto}
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={async () => {
            await cerrarSesion();
            navigate('/login');
          }}
          title="Cerrar sesión"
          className="shrink-0 flex flex-col items-center justify-center gap-0.5 min-w-[64px] px-2 h-14 rounded-xl text-[11px] font-medium whitespace-nowrap text-texto-2 hover:text-peligro-texto hover:bg-peligro-tinte/60 transition-colors"
        >
          <Icono nombre="logout" className="text-[22px]" />
          Salir
        </button>
      </nav>

      {/* Celular: 4 pestañas fijas + Más */}
      <nav className="lg:hidden fixed z-30 bottom-0 inset-x-0 h-16 bg-superficie/70 backdrop-blur-2xl backdrop-saturate-200 border-t border-white/50 grid grid-cols-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
        {tabs.map((t) => (
          <NavLink key={t.a} to={t.a} className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? 'text-marino' : 'text-texto-2'}`}>
            {({ isActive }) => (
              <>
                <Icono nombre={t.icono} className="text-[22px]" relleno={isActive} />
                {t.texto}
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMas(true)}
          aria-label="Más opciones"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${enExtra ? 'text-marino' : 'text-texto-2'}`}
        >
          <Icono nombre="menu" className="text-[22px]" />
          Más
        </button>
      </nav>

      <Modal abierto={mas} onCerrar={() => setMas(false)} ancho="max-w-sm">
        <div className="p-4">
          <p className="etiqueta text-texto-2 px-2 mb-2">Más opciones</p>
          <nav className="flex flex-col gap-1">
            {extras.map((m) => (
              <NavLink
                key={m.a}
                to={m.a}
                onClick={() => setMas(false)}
                className={({ isActive }) => `flex items-center gap-3 h-12 px-3 rounded-lg text-sm ${isActive ? 'bg-marino-tinte text-marino font-semibold' : 'text-texto hover:bg-borde-suave'}`}
              >
                <Icono nombre={m.icono} className="text-[22px]" />
                {m.texto}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={async () => {
                setMas(false);
                await cerrarSesion();
                navigate('/login');
              }}
              className="flex items-center gap-3 h-12 px-3 rounded-lg text-sm text-peligro-texto hover:bg-peligro-tinte"
            >
              <Icono nombre="logout" className="text-[22px]" />
              Cerrar sesión
            </button>
          </nav>
        </div>
      </Modal>
    </>
  );
}

// Atajos de teclado (se apagan en Mi perfil > Preferencias). No se activan mientras se escribe en un campo.
export const ATAJOS = [
  { tecla: 'N', texto: 'Nueva reserva', roles: ROLES_QUE_RESERVAN },
  { tecla: 'I', texto: 'Ir a Inicio', a: '/panel' },
  { tecla: 'A', texto: 'Ir a la Agenda', a: '/agenda' },
  { tecla: 'R', texto: 'Ir a Reservas', a: '/reservas' },
  { tecla: 'U', texto: 'Ir a Usuarios', a: '/usuarios', roles: ['ADMINISTRADOR'] },
  { tecla: 'P', texto: 'Ir a Mi perfil', a: '/perfil' },
  { tecla: '?', texto: 'Ver esta lista de atajos' },
];

function useAtajos(abrir, setAyuda) {
  const { sesion } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    function tecla(e) {
      if (!preferencia('atajos') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target;
      if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || document.querySelector('[role="dialog"]')) return;
      const k = e.key === '?' ? '?' : e.key.toUpperCase();
      const atajo = ATAJOS.find((x) => x.tecla === k && (!x.roles || x.roles.includes(sesion.rol)));
      if (!atajo) return;
      e.preventDefault();
      if (k === '?') setAyuda(true);
      else if (k === 'N') abrir();
      else navigate(atajo.a);
    }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [abrir, navigate, setAyuda, sesion.rol]);
}

function AyudaAtajos({ abierta, onCerrar }) {
  const { sesion } = useAuth();
  return (
    <Modal abierto={abierta} onCerrar={onCerrar}>
      <div className="p-6">
        <h2 className="font-titulo text-lg font-semibold text-texto">Atajos de teclado</h2>
        <p className="text-sm text-texto-2 mt-1 mb-4">Funcionan cuando no estás escribiendo en un campo. Se apagan en Mi perfil, Preferencias.</p>
        <ul className="divide-y divide-borde-suave">
          {ATAJOS.filter((x) => !x.roles || x.roles.includes(sesion.rol)).map((x) => (
            <li key={x.tecla} className="flex items-center justify-between py-2 text-sm text-texto">
              {x.texto}
              <kbd className="min-w-7 h-7 px-2 grid place-items-center rounded-md border border-borde bg-lienzo font-mono text-xs font-semibold text-texto-2">{x.tecla}</kbd>
            </li>
          ))}
        </ul>
        <div className="flex justify-end mt-5">
          <Boton variante="secundario" onClick={onCerrar}>
            Cerrar
          </Boton>
        </div>
      </div>
    </Modal>
  );
}

// ADMINISTRADOR u ORGANIZADOR sin la verificacion en dos pasos: el backend les responde 403 DOS_PASOS_REQUERIDO
// al crear reservas o en las secciones de administrador. Este aviso los lleva a activarla (no sale en Mi perfil).
function AvisoDosPasos() {
  const { sesion } = useAuth();
  const { pathname } = useLocation();
  if (!sesion?.requiereActivarDosPasos || pathname.startsWith('/perfil')) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-aviso-borde bg-aviso-tinte px-4 py-3 text-sm text-texto">
      <Icono nombre="phonelink_lock" className="text-[20px] text-aviso-texto" />
      <p className="flex-1 min-w-[220px]">
        <b>Activa la verificación en dos pasos.</b> Tu rol la necesita para crear y mover reservas{sesion.rol === 'ADMINISTRADOR' ? ' y para las secciones de administrador' : ''}.
      </p>
      <Link to="/perfil?pestana=seguridad" className="font-semibold text-marino hover:underline">
        Activarla ahora
      </Link>
    </div>
  );
}

// Mientras se descarga el codigo de la pantalla (App.jsx la carga con React.lazy)
export function CargandoPagina() {
  // Arriba (no centrado) y con una altura minima, para que al cargar la pantalla el contenido no
  // "brinque" desde el centro hacia arriba.
  return (
    <div className="flex justify-center pt-16 min-h-[60vh] text-texto-2" role="status">
      <Icono nombre="progress_activity" className="text-[32px] animate-spin" />
      <span className="sr-only">Cargando...</span>
    </div>
  );
}

export default function Shell({ children }) {
  // Al cambiar de pantalla, el contenido entra con una animacion suave (key en <main>)
  const { pathname } = useLocation();
  // Al cambiar de seccion, volver arriba al instante. Sin esto, si venias con scroll abajo la pagina
  // conservaba la posicion y se veia un "brinco" al entrar la nueva pantalla.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Precargar en segundo plano el codigo (chunks lazy) de las demas pantallas del menu, un momento
  // despues de entrar. Asi al navegar no sale el spinner de Suspense y la animacion de deslizar cae
  // sobre la pantalla ya cargada, sin brinco. Si algo falla al precargar, no pasa nada (se cargara al abrirla).
  useEffect(() => {
    const id = setTimeout(() => {
      [
        () => import('../../pages/Panel'),
        () => import('../../pages/Agenda'),
        () => import('../../pages/Reservas'),
        () => import('../../pages/Eventos'),
        () => import('../../pages/MisInscripciones'),
        () => import('../../pages/Inscritos'),
        () => import('../../pages/PaseLista'),
        () => import('../../pages/Usuarios'),
        () => import('../../pages/Categorias'),
        () => import('../../pages/Espacios'),
        () => import('../../pages/Constancias'),
        () => import('../../pages/Notificaciones'),
        () => import('../../pages/Reportes'),
        () => import('../../pages/Clima'),
        () => import('../../pages/Perfil'),
      ].forEach((cargar) => cargar().catch(() => {}));
    }, 700);
    return () => clearTimeout(id);
  }, []);
  // version sube cada vez que se crea una reserva, para que las pantallas recarguen
  const [nueva, setNueva] = useState({ abierta: false, inicial: null, version: 0 });
  const abrir = useCallback((inicial = null) => setNueva((n) => ({ ...n, abierta: true, inicial })), []);
  const valor = { abrir, version: nueva.version };
  const [ayuda, setAyuda] = useState(false);
  useAtajos(abrir, setAyuda);

  return (
    <ReservaContext.Provider value={valor}>
      <div className="min-h-screen">
        <BarraCarga />
        <div className="flex flex-col min-h-screen pb-20 lg:pb-24 overflow-x-clip">
          <BarraSuperior />
          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6 md:py-8">
            <AvisoDosPasos />
            {/* La animacion de deslizar va en este contenedor interno (no en <main>), con key por ruta:
                asi arranca cuando la pantalla nueva YA cargo, no sobre el spinner de Suspense. */}
            <Suspense fallback={<CargandoPagina />}>
              <div key={pathname} className="deslizar">
                {children}
              </div>
            </Suspense>
          </main>
          <PieInstitucional />
        </div>
        <BarraCelular onNueva={() => abrir()} />
        <AyudaAtajos abierta={ayuda} onCerrar={() => setAyuda(false)} />
        <NuevaReserva
          abierta={nueva.abierta}
          inicial={nueva.inicial}
          onCerrar={() => setNueva((n) => ({ ...n, abierta: false }))}
          onCreada={() => setNueva((n) => ({ ...n, version: n.version + 1 }))}
        />
      </div>
    </ReservaContext.Provider>
  );
}
