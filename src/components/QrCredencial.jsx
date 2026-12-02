// QR de identidad de la credencial digital.
// Pide a ms-autenticacion el codigo firmado de la persona (fijo, como una credencial fisica) y lo dibuja como QR.
// El QR es un enlace a /verificar/<codigo>: cualquier camara de celular lo abre y ve si la credencial es valida.
// La firma impide inventar el QR de otra persona cambiando el id.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Icono from './Icono';

export default function QrCredencial({ pedirCodigo, tamano = 168, claro = false }) {
  const [qr, setQr] = useState(null); // { imagen }
  const [error, setError] = useState(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    let reloj = null;
    pedirCodigo()
      .then(async ({ codigo }) => {
        const url = `${window.location.origin}/verificar/${encodeURIComponent(codigo)}`;
        // Fondo blanco y margen: la camara lo lee bien tambien en modo oscuro
        const imagen = await QRCode.toDataURL(url, { width: tamano * 2, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } });
        if (!vigente) return;
        setQr({ imagen });
        setError(null);
      })
      .catch((e) => {
        if (!vigente) return;
        setError(e?.message ?? 'No se pudo generar el QR');
        reloj = setTimeout(() => setVuelta((n) => n + 1), 15000); // reintenta solo
      });
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vuelta]);

  const texto = claro ? 'text-white/70' : 'text-texto-2';

  return (
    <div className="flex flex-col items-center">
      <div className="rounded-xl bg-white p-2 shadow-sm" style={{ width: tamano + 16, height: tamano + 16 }}>
        {qr ? (
          <img src={qr.imagen} alt="QR de identidad" width={tamano} height={tamano} className="[image-rendering:pixelated]" />
        ) : (
          <div className="w-full h-full grid place-items-center text-slate-400">
            <Icono nombre={error ? 'qr_code_2' : 'progress_activity'} className={`text-[32px] ${error ? '' : 'animate-spin'}`} />
          </div>
        )}
      </div>
      {error && <p className={`text-[11px] mt-2 text-center ${texto}`}>No se pudo generar el QR. Reintentando…</p>}
    </div>
  );
}
