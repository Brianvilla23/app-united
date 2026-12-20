// El diagrama de UN manifold, para marcar la fuga tocando el punto donde está
// (Brayan, 20-12: «si hago un clic en un manifold me debe dar la opción de
// hacer clic en el lugar de la fuga»). Es el mismo manifold del plano de
// Planificación (barra, y por cada vasija su brazo, el tubing blanco y la manguera amarilla), dibujado
// grande para el dedo: cada pieza tiene su recuadro y dice de qué vasija es.
//
// Se lee igual que el plano de manifolds: lado descarga, Semi Rack B a la
// izquierda. La barra se marca por manifold; el brazo, el tubing-bushing y la
// manguera de tubing, por vasija.
import { vasijasDeManifold, type VasijaDeManifold } from './actividades'
import { MARCA, MARCA_BORDE } from './rackLayout'
import { AZUL } from './PlanoRack'

const ANCHO = 340, CELDA = 85, FILA = 94, BARRA = 24, MARGEN = 4
const TINTA = '#334155', GRIS = '#64748b'
const ZONA_ON = 'rgba(240,180,0,.3)'
/** El amarillo de la manguera en el plano de Planificación. */
const AMARILLO = '#facc15'

export default function DiagramaManifold({ manifold, hay, tocar }: {
  manifold: string
  /** `vasija` vacío = la barra del manifold. */
  hay: (cod: string, vasija: string) => boolean
  tocar: (cod: string, vasija: string) => void
}) {
  const vasijas = vasijasDeManifold(manifold)
  const arriba = vasijas.some((v) => v.fila === 'arriba'), abajo = vasijas.some((v) => v.fila === 'abajo')
  const yt = MARGEN + (arriba ? FILA : 0), yb = yt + BARRA
  const alto = yb + (abajo ? FILA : 0) + MARGEN
  const barra = hay('manifold', '')

  const pieza = (cod: string, vasija: string) => ({
    onClick: () => tocar(cod, vasija), style: { cursor: 'pointer' } as const,
    'data-pieza': vasija ? `${cod}-${vasija}` : cod, role: 'button' as const,
  })
  const zona = (on: boolean) => ({
    fill: on ? ZONA_ON : 'transparent', stroke: on ? MARCA_BORDE : '#cbd5e1',
    strokeWidth: on ? 1.6 : 1, strokeDasharray: on ? undefined : '3 3', rx: 6,
  })

  const celda = (v: VasijaDeManifold) => {
    const x = v.brazo * CELDA, baja = v.fila === 'abajo'
    // `d` = distancia a la barra: así la fila de arriba sale espejada sola
    const ry = (d: number, h: number) => (baja ? yb + d : yt - d - h)
    const ty = (d: number, mayus: number) => (baja ? yb + d : yt - d + mayus)
    const s = baja ? 1 : -1, y0 = baja ? yb : yt
    const hose = `M ${x + 26} ${y0 + s * 56} v ${s * 3} q 0 ${s * 9} 13 ${s * 9} h 31`
    const brazo = hay('brazo', v.vasija), tubing = hay('tubing', v.vasija), manguera = hay('manguera', v.vasija)
    return (
      <g key={v.vasija}>
        {/* brazo: de la vasija a la barra */}
        <g {...pieza('brazo', v.vasija)}>
          <rect x={x + 2} y={ry(3, 36)} width={81} height={36} {...zona(brazo)} />
          <rect x={x + 5} y={ry(22, 16)} width={11} height={16} rx={3} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={1} />
          <rect x={x + 60} y={ry(14, 20)} width={12} height={20} fill={brazo ? MARCA : '#38bdf8'} />
          <rect x={x + 16} y={ry(24, 12)} width={56} height={12} rx={2} fill={brazo ? MARCA : '#38bdf8'} stroke={brazo ? MARCA_BORDE : '#0284c7'} strokeWidth={1} />
          <rect x={x + 58} y={ry(5, 9)} width={16} height={9} rx={3} fill="#6d3fa0" />
          <text x={x + 43} y={ty(33, 6)} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={brazo ? '#2b1f00' : '#fff'}>brazo</text>
          <text x={x + 29} y={ty(17, 9)} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={TINTA}>{v.vasija}</text>
        </g>
        {/* tubing (casillero «Tubing-Bushing»): la pieza BLANCA entre el brazo y
            la manguera (Brayan, 20-12: «un tubing de color blanco») */}
        <g {...pieza('tubing', v.vasija)}>
          <rect x={x + 2} y={ry(41, 49)} width={37} height={49} {...zona(tubing)} />
          <rect x={x + 20.5} y={ry(36, 20)} width={11} height={20} rx={3} fill={tubing ? MARCA : '#fff'} stroke={tubing ? MARCA_BORDE : TINTA} strokeWidth={1.6} />
          <text x={x + 20.5} y={ty(84, 6)} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={tubing ? '#2b1f00' : GRIS}>tubing</text>
        </g>
        {/* manguera de tubing: AMARILLA, como en el plano de Planificación.
            Marcada, lleva borde oscuro y el recuadro pintado. */}
        <g {...pieza('manguera', v.vasija)}>
          <rect x={x + 41} y={ry(41, 49)} width={42} height={49} {...zona(manguera)} />
          <text x={x + 62} y={ty(84, 6)} textAnchor="middle" fontSize={8} fontWeight={800} fill={manguera ? '#2b1f00' : GRIS}>manguera</text>
        </g>
        {manguera && <path d={hose} fill="none" stroke={MARCA_BORDE} strokeWidth={7} strokeLinecap="round" pointerEvents="none" />}
        <path d={hose} fill="none" stroke={AMARILLO} strokeWidth={manguera ? 4 : 3.6} strokeLinecap="round" pointerEvents="none" />
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${ANCHO} ${alto}`} className="insp-vasija insp-manifold" role="group" aria-label={`Diagrama del manifold ${manifold}`}>
      {vasijas.map(celda)}
      {/* la barra del manifold, con una te por cada brazo */}
      <g {...pieza('manifold', '')}>
        <rect x={0} y={yt} width={ANCHO} height={BARRA} rx={3} fill={barra ? MARCA : AZUL} stroke={barra ? MARCA_BORDE : '#1e3a8a'} strokeWidth={1.5} />
        {[...new Set(vasijas.map((v) => v.brazo))].map((b) => (
          <rect key={b} x={b * CELDA + 56} y={yt - 4} width={20} height={BARRA + 8} rx={2} fill={barra ? MARCA : '#1d4ed8'} stroke={barra ? MARCA_BORDE : '#1e3a8a'} strokeWidth={1} />
        ))}
        {/* el rótulo va en los tramos libres entre una te y la otra */}
        <text x={108.5} y={yt + BARRA / 2 + 4.3} textAnchor="middle" fontSize={12} fontWeight={800} fill={barra ? '#2b1f00' : '#fff'}>manifold</text>
        <text x={193.5} y={yt + BARRA / 2 + 4.3} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={barra ? '#2b1f00' : '#fff'}>{manifold}</text>
      </g>
    </svg>
  )
}
