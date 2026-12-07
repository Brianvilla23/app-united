// «Información» de una actividad como REGISTRO (07-12, Brayan): cada avance se
// escribe en su cuadro y al guardarlo queda ARRIBA con la fecha y la hora
// puestas solas («07-12 15:25 — …»). Lo ya escrito no se corrige: «así nos
// queda como un registro». Pero un avance con fecha SÍ se puede borrar si fue
// un error (07-12: «si me equivoco lo elimino»), con confirmación. El texto
// antiguo, sin fecha, no se borra.
//
// La base lo asegura: sql/35 rechaza un cambio a `nota` que no conserve el
// texto anterior entero, y sql/36 (`borrar_avance`) es la única puerta para
// sacar UN avance con fecha.
//
// Se guarda en el mismo campo `nota` de siempre, con lo nuevo al principio: la
// entrega de turno, el Excel y «traer lo pendiente» se lo siguen llevando todo.
import { useState } from 'react'
import { supabase } from './supabase'
import { cuandoComentario } from './comentarios'
import { useBorrador } from './borrador'

/** Un avance ocupa un solo bloque: sin líneas en blanco adentro, para poder
    separarlo después de los demás (van separados por una línea en blanco). */
export function sellar(texto: string, anterior: string, ahora = new Date()): string {
  const limpio = texto.trim().replace(/\n\s*\n+/g, '\n')
  const linea = `${cuandoComentario(ahora.toISOString())} — ${limpio}`
  return anterior.trim() ? `${linea}\n\n${anterior}` : linea
}

const SELLO = /^(\d{2}-\d{2} \d{2}:\d{2}) — /

/** Los avances con fecha (arriba) y el texto antiguo (abajo, tal cual). */
export function separar(nota: string): { avances: string[]; antiguo: string } {
  const partes = nota.split('\n\n')
  let i = 0
  while (i < partes.length && SELLO.test(partes[i])) i++
  return { avances: partes.slice(0, i), antiguo: partes.slice(i).join('\n\n') }
}

export async function borrarAvance(
  tabla: 'minuta_tareas' | 'plan_seccion_items', id: string, bloque: string,
): Promise<void> {
  const { error } = await supabase.rpc('borrar_avance', { p_tabla: tabla, p_id: id, p_bloque: bloque })
  if (error) throw new Error(error.message)
}

export default function Bitacora({ clave, nota, onGuardar, onBorrar }: {
  /** Para recordar lo que se estaba escribiendo si se sale sin agregarlo. */
  clave: string
  nota: string
  onGuardar: (nueva: string) => Promise<void> | void
  /** Saca un avance con fecha (el bloque entero, tal como está en `nota`). */
  onBorrar: (bloque: string) => Promise<void>
}) {
  const [nuevo, setNuevo] = useBorrador('avance:' + clave)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [porBorrar, setPorBorrar] = useState<number | null>(null)
  const { avances, antiguo } = separar(nota)

  const agregar = async () => {
    const t = nuevo.trim()
    if (!t) return
    setGuardando(true); setError('')
    try {
      await onGuardar(sellar(t, nota))
      setNuevo('')
    } catch (e) {
      setError(e instanceof Error
        ? `No se guardó: ${e.message} Cierra y vuelve a abrir la actividad (puede que otra persona haya agregado algo recién).`
        : 'No se guardó el avance.')
    } finally {
      setGuardando(false)
    }
  }

  const borrar = async (bloque: string) => {
    setPorBorrar(null); setError('')
    try { await onBorrar(bloque) } catch (e) {
      setError(e instanceof Error ? `No se pudo borrar: ${e.message}` : 'No se pudo borrar.')
    }
  }

  return (
    <div className="bitacora">
      <div className="bitacora-nuevo">
        <textarea
          rows={2} value={nuevo}
          placeholder="Escribe el avance (la fecha y la hora se ponen solas)"
          onChange={(e) => setNuevo(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void agregar() }}
        />
        <button className="btn sm primary" disabled={!nuevo.trim() || guardando} onClick={() => void agregar()}>
          {guardando ? 'Guardando…' : 'Agregar avance'}
        </button>
      </div>
      {error && <p className="memb-aviso">{error}</p>}
      <div className="bitacora-registro" aria-label="Registro de la información">
        {avances.length === 0 && !antiguo.trim() && <p className="hint">Todavía no hay avances.</p>}
        {avances.map((b, i) => {
          const m = b.match(SELLO)!
          return (
            <div key={i + b} className="avance">
              <p className="con-fecha"><b>{m[1]}</b> {b.slice(m[0].length)}</p>
              {porBorrar === i ? (
                <div className="borrar-confirma" style={{ margin: '6px 0 0' }}>
                  <span>¿Borrar este avance?</span>
                  <button className="btn sm peligro" onClick={() => void borrar(b)}>Sí, borrar</button>
                  <button className="btn sm ghost" onClick={() => setPorBorrar(null)}>No</button>
                </div>
              ) : (
                <button className="avance-x" aria-label="Borrar este avance" onClick={() => setPorBorrar(i)}>🗑</button>
              )}
            </div>
          )
        })}
        {antiguo.trim() && (
          <div className="antiguo">
            {antiguo.split('\n').map((l, i) => <p key={i}>{l || ' '}</p>)}
          </div>
        )}
      </div>
      <small className="hint">Lo más nuevo queda arriba. Si un avance fue un error, bórralo con 🗑.</small>
    </div>
  )
}
