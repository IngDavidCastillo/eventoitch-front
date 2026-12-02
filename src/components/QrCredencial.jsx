// QR de identidad de la credencial digital.
// Pide a ms-autenticacion un codigo firmado que vence en 2 minutos y lo dibuja como QR.
// El QR es un enlace a /verificar/<codigo>: cualquier camara de celular lo abre y ve si la credencial es valida.
// Se renueva solo unos segundos antes de vencer, asi una captura de pantalla deja de servir enseguida.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Icono from './Icono';

const ANTES_MS = 15000; // se pide el nuevo 15 s antes de que venza

export default function QrCredencial({ pedirCodigo, tamano = 168, claro = false }) {
  const [qr, setQr] = useState(null); // { imagen, venceEn }
  const [error, setError] = useState(null);
  const [vuelta, setVuelta] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    let vigente = true;
    let reloj = null;
    pedirCodigo()
      .then(async ({ codigo, venceEn }) => {
        const url = `${window.location.origin}/verificar/${encodeURIComponent(codigo)}`;
        // Fondo blanco y margen: la camara lo lee bien tambien en modo oscuro
        const imagen = await QRCode.toDataURL(url, { width: tamano * 2, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } });
        if (!vigente) return;
        setQr({ imagen, venceEn: new Date(venceEn).getTime() });
        setError(null);
        const espera = Math.max(5000, new Date(venceEn).getTime() - Date.now() - ANTES_MS);
        reloj = setTimeout(() => setVuelta((n) => n + 1), espera);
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

  // Cuenta regresiva visible
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const restan = qr ? Math.max(0, Math.round((qr.venceEn - ahora) / 1000)) : 0;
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
      <p className={`text-[11px] mt-2 text-center ${texto}`}>
        {error ? (
          <>No se pudo generar el QR. Reintentando…</>
        ) : qr ? (
          <>
            <Icono nombre="autorenew" className="text-[12px] align-[-2px]" /> Se renueva en <span className="tabular">{restan}</span> s
          </>
        ) : (
          'Generando QR…'
        )}
      </p>
    </div>
  );
}
