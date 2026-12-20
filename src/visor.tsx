// Una hoja (recuadro) que se ve SIEMPRE a tamaño normal, aunque la pantalla
// esté ampliada con el pellizco.
//
// Brayan, 20-12: en la inspección de fugas se trabaja con el diagrama ampliado;
// al tocar una vasija el recuadro salía ampliado también (gigante, cortado) y
// había que alejarse para verlo: un movimiento de más. Acá el recuadro se ancla
// a lo que el celular está MOSTRANDO (`visualViewport`) y se achica por el
// mismo factor del zoom: se ve completo y, al cerrarlo, el diagrama sigue
// ampliado donde estaba.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Visor { x: number; y: number; w: number; h: number; s: number }

function leer(): Visor {
  const v = window.visualViewport
  if (!v) return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight, s: 1 }
  return { x: v.offsetLeft, y: v.offsetTop, w: v.width, h: v.height, s: v.scale || 1 }
}

export function useVisor(): Visor {
  const [v, setV] = useState(leer)
  useEffect(() => {
    const f = () => setV(leer())
    const vv = window.visualViewport
    vv?.addEventListener('resize', f)
    vv?.addEventListener('scroll', f)
    window.addEventListener('resize', f)
    window.addEventListener('orientationchange', f)
    f()
    return () => {
      vv?.removeEventListener('resize', f)
      vv?.removeEventListener('scroll', f)
      window.removeEventListener('resize', f)
      window.removeEventListener('orientationchange', f)
    }
  }, [])
  return v
}

/** La caja que cubre justo lo que se está viendo, a escala 1. */
export function estiloVisor(v: Visor): CSSProperties {
  return {
    position: 'fixed', left: 0, top: 0, right: 'auto', bottom: 'auto',
    width: v.w * v.s, height: v.h * v.s,
    transform: `translate(${v.x}px, ${v.y}px) scale(${1 / v.s})`, transformOrigin: '0 0',
  }
}

/** Fondo oscuro + hoja, pegados a lo que se ve. Va colgado de <body> para que
    ningún contenedor con `transform` lo descuadre. */
export function HojaVisor({ children, centrada = false }: { children: ReactNode; centrada?: boolean }) {
  const v = useVisor()
  return createPortal(
    <div className={'modal-overlay hoja-visor' + (centrada ? ' centrada' : '')} style={estiloVisor(v)}>{children}</div>,
    document.body,
  )
}
