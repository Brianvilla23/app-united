// El botón de atrás del teléfono, para toda la app.
//
// El problema que arregla: antes se guardaba UNA sola pantalla de retorno. Al
// entrar dos niveles (menú → outage → actividad) el segundo "atrás" volvía a la
// misma pantalla en la que ya estabas, y el tercero cerraba la app, porque las
// entradas del historial se acababan antes que las pantallas.
//
// Ahora cada pantalla y cada modal empuja UNA capa, y cada "atrás" cierra la de
// arriba. Los botones de cerrar de la app también pasan por acá (`volver()`),
// para que el gesto del teléfono y la ✕ hagan exactamente lo mismo y el
// historial no se desalinee.
const capas: (() => void)[] = []

/** Abre una pantalla o un modal: deja registrado cómo se cierra. */
export function empujarCapa(cerrar: () => void): void {
  capas.push(cerrar)
  window.history.pushState({ capas: capas.length }, '')
}

/** Cierra la capa de arriba. false = no quedaba ninguna (se sale de la app). */
export function cerrarCapaDeArriba(): boolean {
  const cerrar = capas.pop()
  if (!cerrar) return false
  cerrar()
  return true
}

/** El «atrás» lo pidió un botón de la app (la ✕), no el gesto del teléfono. */
let porBoton = false

/** Volver desde un botón de la app. Va por el historial a propósito. */
export function volver(): void {
  porBoton = true
  window.history.back()
}

/** ¿Se está escribiendo en un cuadro de texto? */
function escribiendo(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null
  if (!el) return null
  const tag = el.tagName
  const esTexto = tag === 'TEXTAREA' || el.isContentEditable
    || (tag === 'INPUT' && !['button', 'checkbox', 'radio', 'file', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type))
  return esTexto ? el : null
}

/** El «atrás» del teléfono (07-12, Brayan: en la Minuta, al borrar el título
    «se sale de inmediato»). La tecla de borrar está en el borde de la
    pantalla y un roce cuenta como el gesto de atrás, que cerraba la ficha con
    lo que se estaba escribiendo. Ahora, si se está escribiendo, ese primer
    «atrás» solo guarda el cuadro y baja el teclado; el siguiente sí cierra.
    La ✕ de la app cierra siempre. */
export function alVolverAtras(): void {
  const el = porBoton ? null : escribiendo()
  porBoton = false
  if (el && capas.length > 0) {
    window.history.pushState({ capas: capas.length }, '')
    el.blur()
    return
  }
  cerrarCapaDeArriba()
}

export function cuantasCapas(): number {
  return capas.length
}
