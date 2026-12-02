// Campanita de la barra superior: muestra cuantas notificaciones sin leer hay y lleva a /notificaciones.
// Revisa cada minuto y tambien cuando la pantalla de Notificaciones avisa que cambio algo.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AVISO_NOTIFICACIONES, notificacionesDeUsuario } from '../api/misServicios';
import Icono from './Icono';

const CADA_MS = 60000;

export default function CampanaNotificaciones() {
  const { sesion } = useAuth();
  const [sinLeer, setSinLeer] = useState(0);
  const usuarioId = sesion?.usuarioId;
  const token = sesion?.token;

  useEffect(() => {
    if (!usuarioId) return undefined;
    let vigente = true;
    const revisar = () =>
      notificacionesDeUsuario(usuarioId, token)
        .then((lista) => vigente && setSinLeer((lista ?? []).filter((n) => !n.leido).length))
        .catch(() => {}); // si el servicio esta dormido, la campanita solo se queda sin numero
    const alCambiar = (e) => (typeof e.detail === 'number' ? setSinLeer(e.detail) : revisar());

    revisar();
    const reloj = setInterval(revisar, CADA_MS);
    window.addEventListener(AVISO_NOTIFICACIONES, alCambiar);
    return () => {
      vigente = false;
      clearInterval(reloj);
      window.removeEventListener(AVISO_NOTIFICACIONES, alCambiar);
    };
  }, [usuarioId, token]);

  const texto = sinLeer ? `Notificaciones: ${sinLeer} sin leer` : 'Notificaciones';
  return (
    <Link
      to="/notificaciones"
      aria-label={texto}
      title={texto}
      className="relative size-10 shrink-0 rounded-lg grid place-items-center text-texto-2 hover:text-texto hover:bg-borde-suave border border-borde transition-colors"
    >
      <Icono nombre={sinLeer ? 'notifications_active' : 'notifications'} className="text-[20px]" />
      {sinLeer > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-peligro text-white text-[11px] font-bold leading-5 text-center ring-2 ring-superficie">
          {sinLeer > 9 ? '9+' : sinLeer}
        </span>
      )}
    </Link>
  );
}
