// Logotipo de EventoITCH: el icono del proyecto (public/img/logo-icono.png) + nombre.
// claro = sobre fondo azul (panel del login, pie del inicio): texto blanco.
// menu = barra lateral: usa las variables del menu, que cambian con el tema (oscuro en claro, claro en oscuro).
export default function Marca({ claro = false, compacto = false, menu = false }) {
  const tituloColor = menu ? 'text-[var(--menu-texto)]' : claro ? 'text-white' : 'text-texto';
  const subColor = menu ? 'text-[var(--menu-texto-2)]' : claro ? 'text-white/65' : 'text-texto-2';
  const anillo = menu ? 'ring-1 ring-[var(--menu-borde)]' : claro ? 'ring-1 ring-white/40' : '';
  return (
    <div className="flex items-center gap-3">
      <img
        src="/img/logo-icono.png"
        alt="EventoITCH"
        width={40}
        height={40}
        className={`size-10 rounded-lg shrink-0 ${anillo}`}
      />
      {!compacto && (
        <div className="leading-tight">
          <p className={`font-titulo font-semibold text-[17px] ${tituloColor}`}>EventoITCH</p>
          <p className={`text-xs ${subColor}`}>TecNM · Campus Chilpancingo</p>
        </div>
      )}
    </div>
  );
}
