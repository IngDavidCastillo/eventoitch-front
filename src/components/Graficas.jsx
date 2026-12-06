// Graficas del rediseno Stitch v2 (dic-2026), hechas con SVG y sin librerias.
// Todas se animan al aparecer (la linea se dibuja, las barras crecen, la dona y el anillo dan la vuelta) y
// respetan "menos movimiento" (index.css apaga .dibujar y .crecer-y). Los colores salen de los tokens
// (var(--color-...)), asi que funcionan en modo claro y oscuro.
import { useId, useState } from 'react';

// Paleta para series y categorias (en orden). Son tokens del sistema de diseno.
export const COLORES = ['var(--color-marino)', 'var(--color-oro)', 'var(--color-exito)', 'var(--color-info)', 'var(--color-aviso)', 'var(--color-peligro)'];

// Curva suave que pasa por todos los puntos (Catmull-Rom convertida a curvas de Bezier)
function curva(puntos) {
  if (puntos.length < 2) return '';
  let d = `M${puntos[0][0]},${puntos[0][1]}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const [x0, y0] = puntos[i - 1] ?? puntos[i];
    const [x1, y1] = puntos[i];
    const [x2, y2] = puntos[i + 1];
    const [x3, y3] = puntos[i + 2] ?? puntos[i + 1];
    const t = 0.18;
    // Los puntos de control no pasan del rango entre los dos puntos: asi la curva no baja de cero ni hace picos falsos
    const lim = (y) => Math.min(Math.max(y, Math.min(y1, y2)), Math.max(y1, y2));
    d += ` C${x1 + (x2 - x0) * t},${lim(y1 + (y2 - y0) * t)} ${x2 - (x3 - x1) * t},${lim(y2 - (y3 - y1) * t)} ${x2},${y2}`;
  }
  return d;
}

// Grafica de area: linea suave con relleno que se desvanece. datos = [{ etiqueta, valor }]
export function GraficaArea({ datos, alto = 180, color = 'var(--color-marino)', unidad = '', className = '' }) {
  const id = useId().replace(/:/g, '');
  const [sobre, setSobre] = useState(null);
  const ancho = 600;
  const margen = 8;
  const max = Math.max(1, ...datos.map((d) => d.valor));
  const paso = datos.length > 1 ? (ancho - margen * 2) / (datos.length - 1) : 0;
  const puntos = datos.map((d, i) => [margen + i * paso, alto - 24 - (d.valor / max) * (alto - 44)]);
  const linea = curva(puntos);
  const area = puntos.length > 1 ? `${linea} L${puntos.at(-1)[0]},${alto - 24} L${puntos[0][0]},${alto - 24} Z` : '';
  const largo = ancho * 2;
  // Solo algunas etiquetas abajo para que no se encimen
  const cada = Math.max(1, Math.ceil(datos.length / 6));

  return (
    <div className={`relative ${className}`}>
      <svg viewBox={`0 0 ${ancho} ${alto}`} className="w-full h-auto overflow-visible" role="img" aria-label="Gráfica de área">
        <defs>
          <linearGradient id={`relleno-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={ancho} y1={(alto - 24) * f + 10} y2={(alto - 24) * f + 10} stroke="var(--color-borde)" strokeDasharray="3 5" strokeWidth="1" />
        ))}
        {area && <path d={area} fill={`url(#relleno-${id})`} className="aparecer" />}
        {linea && (
          <path d={linea} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" className="dibujar" style={{ '--largo': largo }} />
        )}
        {puntos.map(([x, y], i) => (
          <g key={i} onMouseEnter={() => setSobre(i)} onMouseLeave={() => setSobre(null)}>
            <rect x={x - paso / 2} y="0" width={Math.max(paso, 12)} height={alto} fill="transparent" />
            {sobre === i && <line x1={x} x2={x} y1="6" y2={alto - 24} stroke={color} strokeOpacity="0.35" />}
            <circle cx={x} cy={y} r={sobre === i ? 5 : 0} fill="var(--color-superficie)" stroke={color} strokeWidth="2.5" className="transition-all" />
          </g>
        ))}
        {datos.map((d, i) =>
          (i % cada === 0 && datos.length - 1 - i >= Math.ceil(cada / 2) + 1) || i === datos.length - 1 || (i === 0) ? (
            <text key={i} x={puntos[i][0]} y={alto - 4} textAnchor={i === 0 ? 'start' : i === datos.length - 1 ? 'end' : 'middle'} className="fill-[var(--color-tenue)] text-[11px] font-mono">
              {d.etiqueta}
            </text>
          ) : null,
        )}
      </svg>
      {sobre != null && (
        <div
          className="vidrio-fuerte pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl px-3 py-1.5 text-xs whitespace-nowrap"
          style={{ left: `${(puntos[sobre][0] / ancho) * 100}%`, top: `${(puntos[sobre][1] / alto) * 100}%`, marginTop: -10 }}
        >
          <span className="font-semibold text-texto tabular">{datos[sobre].valor}{unidad}</span>
          <span className="text-texto-2"> · {datos[sobre].etiqueta}</span>
        </div>
      )}
    </div>
  );
}

// Barras redondeadas que crecen. datos = [{ etiqueta, valor, color? }]
export function GraficaBarras({ datos, alto = 140, color = 'var(--color-marino)', unidad = '', className = '' }) {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <div className={`flex items-end gap-2 ${className}`} style={{ height: alto }} role="img" aria-label="Gráfica de barras">
      {datos.map((d, i) => (
        <div key={i} className="group flex-1 h-full flex flex-col items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold text-texto tabular opacity-0 group-hover:opacity-100 transition-opacity">
            {d.valor}{unidad}
          </span>
          {/* La barra crece dentro de su propio espacio: asi la mas alta no empuja la etiqueta de abajo */}
          <div className="flex-1 min-h-0 w-full flex items-end justify-center">
          <div
            className="crecer-y w-full max-w-9 rounded-t-lg rounded-b-sm"
            style={{
              height: `${Math.max(4, (d.valor / max) * 100)}%`,
              background: `linear-gradient(180deg, ${d.color ?? color}, color-mix(in srgb, ${d.color ?? color} 55%, transparent))`,
              animationDelay: `${i * 60}ms`,
            }}
            title={`${d.etiqueta}: ${d.valor}${unidad}`}
          />
          </div>
          <span className="text-[11px] text-tenue truncate max-w-full">{d.etiqueta}</span>
        </div>
      ))}
    </div>
  );
}

// Dona con extremos redondeados y el total en medio. datos = [{ etiqueta, valor, color? }]
export function GraficaDona({ datos, tamano = 168, grosor = 18, titulo = 'Total' }) {
  const total = datos.reduce((s, d) => s + d.valor, 0);
  const r = (tamano - grosor) / 2;
  const c = 2 * Math.PI * r;
  const hueco = datos.filter((d) => d.valor > 0).length > 1 ? 6 : 0;
  let acumulado = 0;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: tamano, height: tamano }}>
        <svg viewBox={`0 0 ${tamano} ${tamano}`} className="-rotate-90" width={tamano} height={tamano} role="img" aria-label={`${titulo}: ${total}`}>
          <circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke="var(--color-borde-suave)" strokeWidth={grosor} />
          {total > 0 &&
            datos.map((d, i) => {
              if (!d.valor) return null;
              const largo = Math.max(0, (d.valor / total) * c - hueco);
              const inicio = acumulado;
              acumulado += (d.valor / total) * c;
              return (
                <circle
                  key={d.etiqueta}
                  cx={tamano / 2}
                  cy={tamano / 2}
                  r={r}
                  fill="none"
                  stroke={d.color ?? COLORES[i % COLORES.length]}
                  strokeWidth={grosor}
                  strokeLinecap={hueco ? 'round' : 'butt'}
                  strokeDasharray={`${largo} ${c}`}
                  strokeDashoffset={-inicio}
                  className="aparecer"
                  style={{ animationDelay: `${i * 90}ms` }}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-titulo text-3xl font-semibold text-texto tabular">{total}</p>
            <p className="text-xs text-texto-2">{titulo}</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2 text-sm w-full">
        {datos.map((d, i) => (
          <li key={d.etiqueta} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full shrink-0" style={{ background: d.color ?? COLORES[i % COLORES.length] }} />
            <span className="flex-1 text-texto-2">{d.etiqueta}</span>
            <span className="font-semibold text-texto tabular">{d.valor}</span>
            <span className="w-10 text-right text-xs text-tenue tabular">{total ? Math.round((d.valor / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Anillo de avance (0 a 100) con el porcentaje en medio
export function Anillo({ valor, tamano = 88, grosor = 8, color = 'var(--color-marino)', children }) {
  const r = (tamano - grosor) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className="relative shrink-0" style={{ width: tamano, height: tamano }}>
      <svg viewBox={`0 0 ${tamano} ${tamano}`} width={tamano} height={tamano} className="-rotate-90" role="img" aria-label={`${v}%`}>
        <circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke="var(--color-borde-suave)" strokeWidth={grosor} />
        {v > 0 && (
          <circle
            cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color} strokeWidth={grosor} strokeLinecap="round"
            className="dibujar"
            style={{ '--largo': c, strokeDasharray: `${(v / 100) * c} ${c}` }}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children ?? <span className="font-titulo font-semibold text-texto tabular">{v}%</span>}</div>
    </div>
  );
}

// Linea chiquita para las tarjetas de numeros (KPI)
export function Minilinea({ valores, color = 'var(--color-marino)', ancho = 96, alto = 32 }) {
  if (!valores?.length) return null;
  const max = Math.max(1, ...valores);
  const min = Math.min(...valores);
  const rango = Math.max(1, max - min);
  const paso = valores.length > 1 ? ancho / (valores.length - 1) : 0;
  const puntos = valores.map((v, i) => [i * paso, alto - 3 - ((v - min) / rango) * (alto - 6)]);
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} width={ancho} height={alto} className="overflow-visible" aria-hidden="true">
      <path d={curva(puntos)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" className="dibujar" style={{ '--largo': ancho * 2 }} />
    </svg>
  );
}
