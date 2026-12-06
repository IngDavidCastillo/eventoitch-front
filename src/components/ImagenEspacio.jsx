// Foto de un espacio (la que se sube en ms-espacios). Si no tiene foto, o no carga, muestra el icono de su tipo.
// La usan el panel (grafica de ocupacion) y Nueva reserva. "servidor" sale de servidorEspacios().
import { useState } from 'react';
import Icono from './Icono';
import { urlFotoEspacio } from '../api/espacios';
import { iconoEspacio } from '../utils/formato';

export default function ImagenEspacio({ servidor, espacio, className = '', icono = 'text-[20px]' }) {
  const [fallida, setFallida] = useState(null);
  const [cargada, setCargada] = useState(false);
  const pedida = servidor && espacio?.fotoLugar ? urlFotoEspacio(servidor, espacio.id, espacio.fotoLugar) : null;
  const url = pedida !== fallida ? pedida : null;
  if (!url) {
    return (
      <span className={`grid shrink-0 place-items-center bg-marino-tinte text-marino ${className}`} aria-hidden="true">
        <Icono nombre={iconoEspacio(espacio?.tipo)} className={icono} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={`Foto de ${espacio.nombre}`}
      loading="lazy"
      onLoad={() => setCargada(true)}
      onError={() => setFallida(url)}
      className={`shrink-0 object-cover bg-borde-suave transition-opacity duration-500 ${cargada ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
