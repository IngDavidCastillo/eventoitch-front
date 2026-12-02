// Pagina publica: lo que ve quien escanea el QR de una credencial.
// Le pregunta a ms-autenticacion si el codigo lo firmo EventoITCH, si no ha vencido y si la cuenta esta ACTIVA,
// y muestra foto, nombre, tipo y numero de control (o RFC). No muestra correo ni nada privado.
import { useParams, Link } from 'react-router-dom';
import Marca from '../components/layout/Marca';
import Icono from '../components/Icono';
import { Avatar } from '../components/ui';
import { verificarCredencial } from '../api/auth';
import useDatos from '../hooks/useDatos';
import { nombreTipo, nombreCompleto, documento } from '../utils/formato';
import { fechaHora } from '../utils/inscripciones';

const COLORES = {
  VALIDO: { fondo: 'bg-exito', icono: 'verified', titulo: 'Credencial válida' },
  VENCIDO: { fondo: 'bg-aviso', icono: 'schedule', titulo: 'QR vencido' },
  INACTIVO: { fondo: 'bg-peligro', icono: 'person_off', titulo: 'Cuenta inactiva' },
  NO_EXISTE: { fondo: 'bg-peligro', icono: 'person_off', titulo: 'Cuenta no encontrada' },
  INVALIDO: { fondo: 'bg-peligro', icono: 'gpp_bad', titulo: 'QR no válido' },
};

export default function VerificarCredencial() {
  const { codigo } = useParams();
  const r = useDatos(() => verificarCredencial(codigo), [codigo]);
  const d = r.datos;
  const estilo = d ? (COLORES[d.motivo] ?? COLORES.INVALIDO) : null;
  const p = d?.persona;

  return (
    <div className="min-h-screen bg-lienzo flex flex-col items-center px-4 py-8">
      <Marca />
      <div className="w-full max-w-sm mt-8 bg-superficie rounded-2xl border border-borde shadow-sm overflow-hidden">
        {r.cargando && !d ? (
          <div className="p-10 text-center text-texto-2">
            <Icono nombre="progress_activity" className="text-[36px] animate-spin" />
            <p className="mt-3 text-sm">Revisando la credencial…</p>
            <p className="mt-1 text-xs text-tenue">Si el servidor estaba dormido, puede tardar unos segundos.</p>
          </div>
        ) : r.error && !d ? (
          <div className="p-8 text-center">
            <Icono nombre="cloud_off" className="text-[40px] text-texto-2" />
            <p className="mt-3 font-semibold text-texto">No se pudo revisar</p>
            <p className="mt-1 text-sm text-texto-2">{r.error.message}</p>
            <button type="button" onClick={r.recargar} className="mt-5 h-10 px-4 rounded-lg bg-marino text-white text-sm font-semibold">
              Intentar de nuevo
            </button>
          </div>
        ) : (
          <>
            <div className={`${estilo.fondo} text-white px-6 py-5 flex items-center gap-3`}>
              <Icono nombre={estilo.icono} className="text-[36px]" />
              <div>
                <p className="font-titulo text-xl font-semibold">{estilo.titulo}</p>
                <p className="text-sm text-white/85">{d.mensaje}</p>
              </div>
            </div>
            {p && (
              <div className="p-6 text-center">
                <Avatar perfil={p} tamano="size-28" className="mx-auto text-2xl ring-4 ring-borde-suave" />
                <p className="font-titulo text-xl font-semibold text-texto mt-4">{nombreCompleto(p)}</p>
                <p className="text-sm text-texto-2">{nombreTipo(p.tipoUsuario)}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 text-left text-sm border-t border-borde-suave pt-4">
                  <div>
                    <p className="text-xs text-texto-2">{documento(p).etiqueta}</p>
                    <p className="font-mono tabular text-texto mt-0.5 break-all">{p.numeroControl || p.rfc || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-texto-2">Estado</p>
                    <p className="text-texto mt-0.5">{p.estado === 'INACTIVO' ? 'Inactivo' : 'Activo'}</p>
                  </div>
                </div>
                {d.valido && <p className="mt-5 text-xs text-tenue">Compara la foto con la persona. Este QR vence {fechaHora(d.venceEn)}.</p>}
              </div>
            )}
          </>
        )}
      </div>
      <Link to="/" className="mt-6 text-sm text-marino hover:underline">
        Ir a EventoITCH
      </Link>
    </div>
  );
}
