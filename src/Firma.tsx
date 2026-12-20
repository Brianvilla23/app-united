// Firma dibujada con el dedo (o el mouse). Devuelve un PNG chico, con fondo
// transparente, para estamparlo en la pauta.
//
// 20-12 (Brayan: «la firma no funciona»): en el iPhone no dibujaba. La pantalla
// de la inspección permite zoom y, con ella ampliada, el dedo arrastraba la
// página en vez de dejar el trazo. Ahora:
//  · se firma en una hoja a pantalla completa, sin zoom (`useSinZoomMientras`)
//    y pegada a lo que se ve (`HojaVisor`);
//  · el trazo se lee con los eventos de TOQUE del celular (touchstart /
//    touchmove, con `preventDefault`), que son los que no fallan en iOS; el
//    mouse queda para el computador.
import { useEffect, useRef, useState } from 'react'
import { HojaVisor } from './visor'
import { useSinZoomMientras } from './Hidrolatina'

const W = 640, H = 300

export default function Firma({ onListo, onCancelar, guardando = false, texto = 'Guardar firma', titulo = 'Firma' }: {
  onListo: (png: string) => void
  onCancelar?: () => void
  guardando?: boolean
  texto?: string
  /** De quién es la firma: «Firma de Daniel León». */
  titulo?: string
}) {
  useSinZoomMientras()
  const ref = useRef<HTMLCanvasElement>(null)
  const [trazos, setTrazos] = useState(0)
  /** Lo que ocupa el trazo, para recortar el blanco al guardar. */
  const caja = useRef({ x0: W, y0: H, x1: 0, y1: 0 })

  useEffect(() => {
    const lienzo = ref.current
    const ctx = lienzo?.getContext('2d')
    if (!lienzo || !ctx) return
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000000'; ctx.fillStyle = '#000000'

    let ultimo: { x: number; y: number } | null = null
    let dedo: number | null = null

    const punto = (clientX: number, clientY: number) => {
      const r = lienzo.getBoundingClientRect()
      const p = { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H }
      const c = caja.current
      c.x0 = Math.min(c.x0, p.x); c.y0 = Math.min(c.y0, p.y); c.x1 = Math.max(c.x1, p.x); c.y1 = Math.max(c.y1, p.y)
      return p
    }
    const empezar = (x: number, y: number) => {
      const p = punto(x, y)
      // el punto solo (un toque sin arrastrar) también deja marca
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill()
      ultimo = p
    }
    const seguir = (x: number, y: number) => {
      if (!ultimo) return
      const p = punto(x, y)
      ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(p.x, p.y); ctx.stroke()
      ultimo = p
    }
    const soltar = () => {
      if (!ultimo) return
      ultimo = null; dedo = null
      setTrazos((n) => n + 1)
    }

    // --- dedo
    const alTocar = (e: TouchEvent) => {
      e.preventDefault()
      if (dedo !== null) return
      const t = e.changedTouches[0]
      dedo = t.identifier
      empezar(t.clientX, t.clientY)
    }
    const alArrastrar = (e: TouchEvent) => {
      e.preventDefault()
      for (const t of Array.from(e.changedTouches)) if (t.identifier === dedo) seguir(t.clientX, t.clientY)
    }
    const alLevantar = (e: TouchEvent) => {
      e.preventDefault()
      if (Array.from(e.changedTouches).some((t) => t.identifier === dedo)) soltar()
    }
    // --- mouse (computador)
    const alBajar = (e: MouseEvent) => { if (e.button === 0) { e.preventDefault(); empezar(e.clientX, e.clientY) } }
    const alMover = (e: MouseEvent) => { if (dedo === null) seguir(e.clientX, e.clientY) }
    const alSubir = () => { if (dedo === null) soltar() }

    const activo = { passive: false } as const
    lienzo.addEventListener('touchstart', alTocar, activo)
    lienzo.addEventListener('touchmove', alArrastrar, activo)
    lienzo.addEventListener('touchend', alLevantar, activo)
    lienzo.addEventListener('touchcancel', alLevantar, activo)
    lienzo.addEventListener('mousedown', alBajar)
    window.addEventListener('mousemove', alMover)
    window.addEventListener('mouseup', alSubir)
    return () => {
      lienzo.removeEventListener('touchstart', alTocar)
      lienzo.removeEventListener('touchmove', alArrastrar)
      lienzo.removeEventListener('touchend', alLevantar)
      lienzo.removeEventListener('touchcancel', alLevantar)
      lienzo.removeEventListener('mousedown', alBajar)
      window.removeEventListener('mousemove', alMover)
      window.removeEventListener('mouseup', alSubir)
    }
  }, [])

  /** El PNG recortado al trazo: así la firma llena su casillero en la pauta. */
  const exportar = (): string => {
    const c = caja.current, m = 10
    const x = Math.max(0, Math.floor(c.x0 - m)), y = Math.max(0, Math.floor(c.y0 - m))
    const w = Math.max(20, Math.min(W, Math.ceil(c.x1 + m)) - x), h = Math.max(20, Math.min(H, Math.ceil(c.y1 + m)) - y)
    const t = document.createElement('canvas')
    t.width = w; t.height = h
    t.getContext('2d')!.drawImage(ref.current!, x, y, w, h, 0, 0, w, h)
    return t.toDataURL('image/png')
  }
  const limpiar = () => {
    ref.current!.getContext('2d')!.clearRect(0, 0, W, H)
    setTrazos(0)
    caja.current = { x0: W, y0: H, x1: 0, y1: 0 }
  }

  return (
    <HojaVisor centrada>
      <div className="modal firma-hoja">
        <div className="modal-head">
          <b>{titulo}</b>
          {onCancelar && <button className="modal-x" aria-label="Cerrar sin firmar" onClick={onCancelar}>✕</button>}
        </div>
        <small className="hint">Firma con el dedo dentro del recuadro.</small>
        <canvas ref={ref} width={W} height={H} className="firma-lienzo" aria-label="Dibuja tu firma aquí" />
        <div className="firma-botones">
          <button className="btn ghost" disabled={trazos === 0 || guardando} onClick={limpiar}>Borrar</button>
          <button className="btn primary" disabled={trazos === 0 || guardando} onClick={() => onListo(exportar())}>
            {guardando ? 'Guardando…' : texto}
          </button>
        </div>
      </div>
    </HojaVisor>
  )
}
