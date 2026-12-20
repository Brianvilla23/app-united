// Firma dibujada con el dedo (o el mouse). Devuelve un PNG chico, con fondo
// transparente, para estamparlo en la pauta.
import { useEffect, useRef, useState } from 'react'

const W = 600, H = 220

export default function Firma({ onListo, onCancelar, guardando = false, texto = 'Guardar firma' }: {
  onListo: (png: string) => void
  onCancelar?: () => void
  guardando?: boolean
  texto?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const dibujando = useRef(false)
  const [trazos, setTrazos] = useState(0)

  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f5c'
  }, [])

  /** Lo que ocupa el trazo, para recortar el blanco al guardar. */
  const caja = useRef({ x0: W, y0: H, x1: 0, y1: 0 })
  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const p = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
    const c = caja.current
    c.x0 = Math.min(c.x0, p.x); c.y0 = Math.min(c.y0, p.y); c.x1 = Math.max(c.x1, p.x); c.y1 = Math.max(c.y1, p.y)
    return p
  }
  /** El PNG recortado al trazo: así la firma llena su casillero en la pauta. */
  const exportar = (): string => {
    const c = caja.current, m = 10
    const x = Math.max(0, c.x0 - m), y = Math.max(0, c.y0 - m)
    const w = Math.max(20, Math.min(W, c.x1 + m) - x), h = Math.max(20, Math.min(H, c.y1 + m) - y)
    const t = document.createElement('canvas')
    t.width = w; t.height = h
    t.getContext('2d')!.drawImage(ref.current!, x, y, w, h, 0, 0, w, h)
    return t.toDataURL('image/png')
  }
  const empezar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const ctx = ref.current!.getContext('2d')!
    const p = punto(e)
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.1, p.y + 0.1); ctx.stroke()
    dibujando.current = true
  }
  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujando.current) return
    e.preventDefault()
    const ctx = ref.current!.getContext('2d')!
    const p = punto(e)
    ctx.lineTo(p.x, p.y); ctx.stroke()
  }
  const soltar = () => {
    if (!dibujando.current) return
    dibujando.current = false
    setTrazos((n) => n + 1)
  }
  const limpiar = () => {
    ref.current!.getContext('2d')!.clearRect(0, 0, W, H)
    setTrazos(0)
    caja.current = { x0: W, y0: H, x1: 0, y1: 0 }
  }

  return (
    <div className="firma">
      <canvas
        ref={ref} width={W} height={H} className="firma-lienzo" aria-label="Dibuja tu firma aquí"
        onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onPointerLeave={soltar}
      />
      <small className="hint">Firma con el dedo dentro del recuadro.</small>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn sm primary" disabled={trazos === 0 || guardando} onClick={() => onListo(exportar())}>
          {guardando ? 'Guardando…' : texto}
        </button>
        <button className="btn sm ghost" disabled={trazos === 0} onClick={limpiar}>Borrar y firmar de nuevo</button>
        {onCancelar && <button className="btn sm ghost" onClick={onCancelar}>Cancelar</button>}
      </div>
    </div>
  )
}
