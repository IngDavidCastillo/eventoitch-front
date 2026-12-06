// Protege las pantallas privadas. Cada vez que entras a una vista le pregunta a ms-autenticacion
// si el token sigue siendo valido (GET /api/v1/auth/validar); eso tambien cuenta como actividad.
// Si se pasan `roles`, solo esos roles entran; los demas ven la pantalla 403.
//
// Sin loader de pantalla completa: si hay sesion guardada, se muestra de inmediato el Shell con la
// pantalla (y sus esqueletos grises mientras carga sus datos) y la validacion del token corre POR DETRAS.
// Solo si la validacion falla se actua: 401/sesion invalida -> al login; otro error -> aviso de error.
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { validar } from '../api/auth';
import { ErrorServicio } from './ui';
import SinPermiso from '../pages/SinPermiso';
import Shell from './layout/Shell';

export default function RutaPrivada({ roles, children }) {
  const { sesion, olvidarSesion, registrarValidacion, cerrarPorInactividad } = useAuth();
  const { pathname } = useLocation();
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!sesion) return;
    let vigente = true;
    // Al entrar (o cambiar de ruta) la pantalla se muestra de una; limpiamos cualquier error previo
    // y validamos por detras. Si falla, abajo se decide que hacer.
    setError(null);
    validar(sesion.token)
      .then((r) => {
        if (!vigente) return;
        if (r.valido === false) olvidarSesion();
        else registrarValidacion(r);
      })
      .catch((err) => {
        if (!vigente) return;
        // 401 = sesion cerrada, inactiva o token vencido; otro error = no se pudo preguntar
        if (err.status === 401) cerrarPorInactividad(err.message);
        else setError(err.message);
      });
    return () => {
      vigente = false;
    };
  }, [sesion, pathname, intento, olvidarSesion, registrarValidacion, cerrarPorInactividad]);

  if (!sesion) return <Navigate to="/login" replace />;

  if (roles && !roles.includes(sesion.rol))
    return (
      <Shell>
        <SinPermiso />
      </Shell>
    );

  // La validacion fallo (no por sesion, sino porque no se pudo preguntar). Mostramos el aviso dentro
  // del Shell, sin tapar toda la pantalla, con opcion de reintentar.
  if (error) {
    return (
      <Shell>
        <div className="grid place-items-center py-10">
          <ErrorServicio servicio="El servicio de autenticación" mensaje={error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </Shell>
    );
  }

  // Hay sesion: se muestra la pantalla de inmediato (con sus esqueletos si aun carga datos).
  return children;
}
