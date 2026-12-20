// El plano del rack. ESTE componente es la única fuente del dibujo:
// lo usa la app en pantalla y el PDF lo renderiza tal cual, así el papel
// sale exactamente igual que la pantalla y no se pueden desincronizar.
import {
  FILAS, CELL, MY, R, cx, cy, ALTO,
  runsDibujo, celdasPara, semiRackEn, vistaDibujo,
  POSTE1_X, POSTE2_X, POSTE_W,
  enVista, viewBoxPara,
  MARCA, MARCA_BORDE, PLOMO, PLOMO_BORDE,
  type ComponenteFuga, type Vista,
} from './rackLayout'
import { defEstadoTapa, estadoTapaDe, type TapaEstado } from './types'

export const VERDE = '#0e9f6e'
export const AZUL = '#38bdf8'
export const GRIS = '#c3cad3'
export const GRIS_BORDE = '#9aa5b1'

// cople victaulic (banda con ranura). x = borde izquierdo, y = centro.
export function cpl(key: string, x: number, y: number, on: boolean) {
  return (
    <g key={key}>
      <rect x={x} y={y - 8} width={6} height={16} rx={2} fill={on ? MARCA : PLOMO} stroke={on ? MARCA_BORDE : PLOMO_BORDE} strokeWidth={0.9} />
      <line x1={x + 3} y1={y - 6} x2={x + 3} y2={y + 6} stroke={on ? MARCA_BORDE : PLOMO_BORDE} strokeWidth={0.7} />
    </g>
  )
}

// posición del cople victaulic de una vasija hacia un costado del DIBUJO
// ('N' = derecha, 'S' = izquierda). `col` es la posición dibujada: con el
// plano espejado (descarga) los tramos son los del dibujo, no los de
// alimentación (la C16 se dibuja en la posición 1 y antes no encontraba tramo).
function copleX(fila: string, col: number, lado: 'N' | 'S', espejo = false): number {
  const run = runsDibujo(fila, espejo).find((r) => r.includes(col)) ?? [col]
  const i = run.indexOf(col)
  if (lado === 'N') {
    const next = run[i + 1]
    return next !== undefined ? (cx(col) + cx(next)) / 2 : cx(col) + R + 9
  }
  const prev = run[i - 1]
  return prev !== undefined ? (cx(col) + cx(prev)) / 2 : cx(col) - R - 9
}

export interface PlanoRackProps {
  modo: 'fugas' | 'tapas' | 'simple'
  vista: Vista
  espejo: boolean
  tapaRec: Map<string, TapaEstado>
  porVasija: Map<string, Set<ComponenteFuga>>
  onVasija?: (id: string) => void
  /** modo 'simple': ids ya marcados como hechos */
  hechos?: Set<string>
  /** modo 'simple': color propio por vasija, cuando no alcanza con hecho/pendiente
      (las pruebas de presión distinguen revisada sin fuga de revisada con fuga) */
  colores?: Map<string, { color: string; texto: string }>
  /** El color de las dos sideport de cada vasija, para el control de
      ovalamiento: se dibujan como rectángulos a cada costado. */
  sideports?: Map<string, { norte: string; sur: string }>
  /** true cuando se dibuja para el PDF: sin cursor ni handlers */
  paraPdf?: boolean
  /** Inspección de fugas: con el plano espejado (descarga) el NORTE queda a la
      izquierda, porque el rack se mira desde el otro extremo. */
  ladosEspejo?: boolean
  /** Inspección de fugas: los flanges del colector vertical de cada semi rack,
      uno al medio y uno abajo (foto de Brayan, 20-12). `id` =
      `FLANGE-<semi rack>-<medio|abajo>`. */
  flanges?: { marcados: Set<string>; onTocar?: (id: string) => void }
}

/** Dónde va cada flange sobre el colector (poste) del semi rack. */
export const POS_FLANGE = ['medio', 'abajo'] as const
export const idFlange = (semiRack: 'A' | 'B', pos: typeof POS_FLANGE[number]) => `FLANGE-${semiRack}-${pos}`

export default function PlanoRack({
  modo, vista, espejo, tapaRec, porVasija, onVasija, hechos, colores, sideports, paraPdf = false,
  ladosEspejo = false, flanges,
}: PlanoRackProps) {
  // costado del dibujo donde cae cada lado real de la vasija
  const der = ladosEspejo ? 'S' : 'N', izq = ladosEspejo ? 'N' : 'S'
  const vb = viewBoxPara(vista, espejo)
  const vDib = vistaDibujo(vista, espejo)
  const celdasVista = celdasPara(espejo).filter((c) => enVista(vDib, c.col))

  return (
    <svg
      viewBox={`${vb.x} 0 ${vb.w} ${ALTO}`}
      xmlns="http://www.w3.org/2000/svg"
      style={paraPdf
        ? { display: 'block' }
        : { display: 'block', width: '100%', maxWidth: '100%', height: 'auto', margin: '0 auto' }}
    >
      {vDib !== 'B' && <text x={(cx(1) + cx(8)) / 2} y={30} textAnchor="middle" fontSize={13} fontWeight={800} fill="#0f172a">SEMI RACK {semiRackEn('izq', espejo)}</text>}
      {vDib !== 'A' && <text x={(cx(9) + cx(16)) / 2} y={30} textAnchor="middle" fontSize={13} fontWeight={800} fill="#0f172a">SEMI RACK {semiRackEn('der', espejo)}</text>}

      {/* barra inferior del bastidor */}
      <rect x={POSTE1_X - 30} y={MY + FILAS.length * CELL + 8} width={POSTE2_X - POSTE1_X + POSTE_W + 60} height={15} rx={7.5} fill={GRIS} stroke={GRIS_BORDE} strokeWidth={0.8} />

      {/* postes cilíndricos */}
      {[POSTE1_X, POSTE2_X].map((px) => (
        <g key={px}>
          <rect x={px} y={MY - 14} width={POSTE_W} height={FILAS.length * CELL + 30} fill={GRIS} stroke={GRIS_BORDE} strokeWidth={0.8} />
          <ellipse cx={px + POSTE_W / 2} cy={MY - 14} rx={POSTE_W / 2} ry={4.5} fill="#dde3ea" stroke={GRIS_BORDE} strokeWidth={0.8} />
        </g>
      ))}

      {/* letras de fila */}
      {FILAS.map((f, i) => (
        <text key={f} x={vb.letrasX} y={cy(i) + 4} fontSize={11} fontWeight={700} fill="#64748b">{f}</text>
      ))}

      {/* cañería + coples victaulic + SPOOL contra el manifold (nada cruza el poste) */}
      {FILAS.map((f, i) =>
        runsDibujo(f, espejo).filter((run) => enVista(vDib, run[0])).map((run) => {
          const y = cy(i)
          const first = run[0], last = run[run.length - 1]
          const manifoldDer = last === 4 || last === 12
          const posteX = first <= 8 ? POSTE1_X : POSTE2_X
          const x0 = manifoldDer ? cx(first) - R - 12 : posteX + POSTE_W
          const x1 = manifoldDer ? posteX : cx(last) + R + 12
          return (
            <g key={'run' + f + first}>
              <rect x={x0} y={y - 3.5} width={x1 - x0} height={7} rx={3.5} fill={AZUL} />
              {run.slice(0, -1).map((c, k) => cpl(`m${f}${c}`, (cx(c) + cx(run[k + 1])) / 2 - 3, y, false))}
              {cpl(`ext${f}${first}`, manifoldDer ? cx(first) - R - 12 : cx(last) + R + 6, y, false)}
              {manifoldDer
                ? [cpl(`spa${f}${first}`, cx(last) + R + 6, y, false), cpl(`spb${f}${first}`, posteX - 10, y, false)]
                : [cpl(`spa${f}${first}`, posteX + POSTE_W + 4, y, false), cpl(`spb${f}${first}`, cx(first) - R - 12, y, false)]}
            </g>
          )
        }),
      )}

      {/* vasijas */}
      {celdasVista.map((celda) => {
        const i = FILAS.indexOf(celda.fila as typeof FILAS[number])
        const x = cx(celda.col), y = cy(i)
        const set = porVasija.get(celda.id)
        const rec = tapaRec.get(celda.id)
        const simpleHecho = modo === 'simple' && hechos?.has(celda.id)
        const tc = modo === 'tapas' && rec ? defEstadoTapa(estadoTapaDe(rec))
          : colores?.get(celda.id)
          ?? (simpleHecho ? { color: '#22c55e', texto: '#052e16' } : undefined)
        return (
          <g
            key={celda.id}
            onClick={onVasija ? () => onVasija(celda.id) : undefined}
            style={paraPdf ? undefined : { cursor: 'pointer' }}
          >
            <circle cx={x} cy={y} r={R} fill={tc ? tc.color : '#fff'} stroke={VERDE} strokeWidth={4.2} />
            {modo === 'fugas' && set?.has('C') && <circle cx={x} cy={y} r={13} fill="none" stroke={MARCA} strokeWidth={4} />}
            {modo === 'fugas' && set?.has('T') && <circle cx={x} cy={y} r={9.5} fill={MARCA} stroke={MARCA_BORDE} strokeWidth={1} />}
            {/* En el PDF la etiqueta va más grande: el plano se imprime reducido
                y con 10.5 quedaba al límite de lo legible. */}
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize={paraPdf ? 13.5 : 10.5} fontWeight={700} fill={tc ? tc.texto : '#0f172a'}>{celda.id}</text>
            {modo === 'fugas' && set?.has(`U${der}`) && cpl(`ud${celda.id}`, copleX(celda.fila, celda.col, 'N', espejo) - 3, y, true)}
            {modo === 'fugas' && set?.has(`U${izq}`) && cpl(`ui${celda.id}`, copleX(celda.fila, celda.col, 'S', espejo) - 3, y, true)}
            {modo === 'fugas' && set?.has(`S${der}`) && <circle cx={x + R} cy={y} r={4.6} fill={MARCA} stroke={MARCA_BORDE} strokeWidth={1} />}
            {modo === 'fugas' && set?.has(`S${izq}`) && <circle cx={x - R} cy={y} r={4.6} fill={MARCA} stroke={MARCA_BORDE} strokeWidth={1} />}
            {/* las dos sideport, una a cada costado de la vasija */}
            {sideports && (() => {
              const sp = sideports.get(celda.id)
              if (!sp) return null
              return (
                <>
                  <rect x={x - R - 9} y={y - 7} width={8} height={14} rx={2}
                    fill={sp.sur} stroke="#0f172a" strokeWidth={0.8} />
                  <rect x={x + R + 1} y={y - 7} width={8} height={14} rx={2}
                    fill={sp.norte} stroke="#0f172a" strokeWidth={0.8} />
                </>
              )
            })()}
          </g>
        )
      })}

      {/* flanges del colector: negros como en terreno, amarillos si fugan */}
      {flanges && ([['izq', POSTE1_X, 'A'], ['der', POSTE2_X, 'B']] as const)
        .filter(([, , mitad]) => vDib === 'todo' || vDib === mitad)
        .flatMap(([lado, px]) => POS_FLANGE.map((pos) => {
          const id = idFlange(semiRackEn(lado, espejo), pos)
          const on = flanges.marcados.has(id)
          const xc = px + POSTE_W / 2
          const yc = pos === 'medio' ? MY + Math.floor(FILAS.length / 2) * CELL : MY + FILAS.length * CELL + 15
          const relleno = on ? MARCA : '#111827', borde = on ? MARCA_BORDE : '#000'
          return (
            <g
              key={id} data-flange={id}
              onClick={flanges.onTocar ? () => flanges.onTocar!(id) : undefined}
              style={paraPdf ? undefined : { cursor: 'pointer' }}
            >
              {/* zona de toque generosa: el flange dibujado es chico */}
              <rect x={xc - 30} y={yc - 20} width={60} height={40} fill="transparent" />
              {on && <rect x={xc - 24} y={yc - 13} width={48} height={26} rx={6} fill="rgba(240,180,0,.28)" stroke={MARCA_BORDE} strokeWidth={1} />}
              <rect x={xc - 18} y={yc - 7.5} width={36} height={6.5} rx={1.5} fill={relleno} stroke={borde} strokeWidth={0.8} />
              <rect x={xc - 18} y={yc + 1} width={36} height={6.5} rx={1.5} fill={relleno} stroke={borde} strokeWidth={0.8} />
              {[-14, 14].map((dx) => (
                <rect key={dx} x={xc + dx - 1.6} y={yc - 10} width={3.2} height={20} rx={1} fill={relleno} stroke={borde} strokeWidth={0.6} />
              ))}
            </g>
          )
        }))}
    </svg>
  )
}
