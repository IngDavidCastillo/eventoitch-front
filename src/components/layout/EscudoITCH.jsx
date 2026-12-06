// Escudo oficial del Instituto Tecnologico de Chilpancingo, con fondo transparente.
// claro = version blanca siempre (para fondos azules). Si no, sigue el tema: azul marino en modo claro
// y blanco en modo oscuro (dic-2026: el marino casi no se veia sobre el vidrio oscuro).
// Los PNG estan en public/img (itch-escudo-blanco.png e itch-escudo-marino.png).
export default function EscudoITCH({ claro = false, className = 'size-12' }) {
  const comun = {
    alt: 'Escudo del Instituto Tecnológico de Chilpancingo',
    title: 'Instituto Tecnológico de Chilpancingo',
    draggable: false,
  };
  if (claro) return <img src="/img/itch-escudo-blanco.png" {...comun} className={`shrink-0 select-none ${className}`} />;
  return (
    <>
      <img src="/img/itch-escudo-marino.png" {...comun} className={`solo-tema-claro shrink-0 select-none ${className}`} />
      <img src="/img/itch-escudo-blanco.png" {...comun} alt="" aria-hidden="true" className={`solo-tema-oscuro shrink-0 select-none ${className}`} />
    </>
  );
}
