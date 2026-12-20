// El diagrama de UNA vasija, para marcar la fuga tocando la pieza (Brayan,
// 20-12: «que aparezca un diagrama de la vasija para identificar todos esos
// puntos que vamos a marcar»). Sale del dibujo que ya usa el módulo de fugas
// del outage (`Fugas.tsx`), con lo que le faltaba para la pauta: pitting de
// vasija y tapa (solo racks 10, 11 y 12).
//
// El CENTRO cambia según el lado (Brayan, 20-12): en alimentación va el tapón
// y no hay americana; en descarga va la americana EN VEZ del tapón.
//
// En DESCARGA el norte va a la izquierda: el rack se mira desde el otro
// extremo, igual que el plano, que va espejado.
import { MARCA, MARCA_BORDE, PLOMO, PLOMO_BORDE } from './rackLayout'
import { AZUL, VERDE } from './PlanoRack'
import type { LadoPieza } from './fugasInsp'

const CX = 170, CY = 112
const GRIS = '#64748b', TINTA = '#334155'

export default function DiagramaVasija({ descarga, conTapa, hay, tocar }: {
  descarga: boolean
  /** La tapa solo existe en los racks 10, 11 y 12. */
  conTapa: boolean
  hay: (cod: string, lado: LadoPieza) => boolean
  tocar: (cod: string, lado: LadoPieza) => void
}) {
  const izq: LadoPieza = descarga ? 'N' : 'S'
  const der: LadoPieza = descarga ? 'S' : 'N'
  const nombre = (l: LadoPieza) => (l === 'N' ? 'NORTE' : 'SUR')
  const pieza = (cod: string, lado: LadoPieza = '') => ({
    onClick: () => tocar(cod, lado), style: { cursor: 'pointer' } as const,
    'data-pieza': cod + (lado ? '-' + lado : ''), role: 'button' as const,
  })
  const color = (on: boolean, base = PLOMO, borde = PLOMO_BORDE) => ({ fill: on ? MARCA : base, stroke: on ? MARCA_BORDE : borde })

  const victaulic = (x: number, lado: LadoPieza) => {
    const on = hay('victaulic', lado)
    return (
      <g {...pieza('victaulic', lado)}>
        <rect x={x - 26} y={CY - 24} width={52} height={84} fill="transparent" />
        <rect x={x - 13} y={CY - 10} width={26} height={6} rx={2} {...color(on)} strokeWidth={1} />
        <rect x={x - 13} y={CY + 6} width={26} height={6} rx={2} {...color(on)} strokeWidth={1} />
        <rect x={x - 9} y={CY - 20} width={18} height={41} rx={4} {...color(on)} strokeWidth={2} />
        <text x={x} y={CY + 39} textAnchor="middle" fontSize={10} fontWeight={700} fill={GRIS}>victaulic</text>
        <text x={x} y={CY + 53} textAnchor="middle" fontSize={12} fontWeight={800} fill={on ? MARCA_BORDE : TINTA}>{nombre(lado)}</text>
      </g>
    )
  }
  // `fuera` = hacia dónde se aleja de la vasija (-1 izquierda, 1 derecha): el
  // rótulo va por fuera del anillo verde, para que no se monte sobre él
  const sideport = (x: number, lado: LadoPieza, fuera: -1 | 1) => {
    const on = hay('sideport', lado)
    return (
      <g {...pieza('sideport', lado)}>
        <rect x={fuera < 0 ? x - 50 : x - 14} y={CY - 40} width={64} height={62} fill="transparent" />
        <rect x={x - 8} y={CY - 13} width={16} height={26} rx={3} {...color(on, '#eef2f7', '#94a3b8')} strokeWidth={2} />
        <text x={x + fuera * 27} y={CY - 19} textAnchor="middle" fontSize={10} fontWeight={700} fill={on ? MARCA_BORDE : GRIS}>sideport</text>
      </g>
    )
  }
  const pitting = hay('pitting', ''), tapa = hay('tapa', ''), canastillo = hay('canastillo', ''), tapon = hay('tapon', ''), americana = hay('americana', '')

  return (
    <svg viewBox="0 0 340 196" className="insp-vasija" role="group" aria-label="Diagrama de la vasija">
      {/* spool entre vasijas */}
      <rect x={0} y={CY - 4.5} width={340} height={9} fill={AZUL} />
      {victaulic(38, izq)}
      {victaulic(302, der)}

      {/* cuerpo de la vasija: tocar el anillo verde = pitting */}
      <circle cx={CX} cy={CY} r={72} fill="#fff" stroke={pitting ? MARCA : VERDE} strokeWidth={10} />
      <g {...pieza('pitting')}>
        <circle cx={CX} cy={CY} r={72} fill="none" stroke="transparent" strokeWidth={20} pointerEvents="stroke" />
        <rect x={CX - 62} y={3} width={124} height={24} rx={12} fill={pitting ? MARCA : '#f1f5f9'} stroke={pitting ? MARCA_BORDE : '#cbd5e1'} strokeWidth={1.2} />
        <text x={CX} y={19.5} textAnchor="middle" fontSize={11} fontWeight={800} fill={pitting ? '#2b1f00' : TINTA}>pitting de vasija</text>
      </g>

      {/* tapa (cabezal): solo donde existe */}
      {conTapa && (
        <g {...pieza('tapa')}>
          <circle cx={CX} cy={CY} r={56} fill="none" stroke={tapa ? MARCA : '#eef1f4'} strokeWidth={21} />
          <text x={CX} y={CY + 61} textAnchor="middle" fontSize={11} fontWeight={800} fill={tapa ? '#2b1f00' : '#94a3b8'}>tapa</text>
        </g>
      )}

      {sideport(CX - 72, izq, -1)}
      {sideport(CX + 72, der, 1)}

      {/* canastillo (anillo interior) */}
      <g {...pieza('canastillo')}>
        <circle cx={CX} cy={CY} r={37} fill="#fff" stroke={canastillo ? MARCA : '#dfe6ee'} strokeWidth={13} />
        <text x={CX} y={CY - 33} textAnchor="middle" fontSize={10} fontWeight={800} fill={canastillo ? '#2b1f00' : GRIS}>canastillo</text>
      </g>

      {/* el centro: tapón en alimentación, americana en descarga */}
      {descarga ? (
        <g {...pieza('americana')}>
          <circle cx={CX} cy={CY} r={30} fill="transparent" />
          <path d={`M ${CX - 29} ${CY} l 14.5 -25 h 29 l 14.5 25 l -14.5 25 h -29 z`} {...color(americana, '#f8fafc', '#94a3b8')} strokeWidth={2.5} />
          <text x={CX} y={CY + 3.3} textAnchor="middle" fontSize={9} fontWeight={800} fill={TINTA}>americana</text>
        </g>
      ) : (
        <g {...pieza('tapon')}>
          <circle cx={CX} cy={CY} r={24} {...color(tapon, '#f8fafc', '#94a3b8')} strokeWidth={2.5} />
          <text x={CX} y={CY + 4.5} textAnchor="middle" fontSize={12} fontWeight={800} fill={TINTA}>tapón</text>
        </g>
      )}
    </svg>
  )
}
