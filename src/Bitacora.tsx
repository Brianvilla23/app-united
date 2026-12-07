// «Información» de una actividad como REGISTRO (07-12, Brayan): cada avance se
// escribe en su cuadro y al guardarlo queda ARRIBA con la fecha y la hora
// puestas solas («07-12 15:25 — …»). Lo ya escrito no se borra ni se corrige:
// «así nos queda como un registro». La base lo asegura también
// (sql/35_informacion_solo_suma.sql): un cambio que no conserve el texto
// anterior entero se rechaza.
//
// Se guarda en el mismo campo `nota` de siempre, con lo nuevo al principio: la
// entrega de turno, el Excel y «traer lo pendiente» se lo siguen llevando todo.
import { useState } from 'react'
import { cuandoComentario } from './comentarios'

export function sellar(texto: string, anterior: string, ahora = new Date()): string {
  const linea = `${cuandoComentario(ahora.toISOString())} — ${texto.trim()}`
  return anterior.trim() ? `${linea}\n\n${anterior}` : linea
}

const SELLO = /^(\d{2}-\d{2} \d{2}:\d{2}) — /

export default function Bitacora({ nota, onGuardar }: {
  nota: string
  onGuardar: (nueva: string) => Promise<void> | void
}) {
  const [nuevo, setNuevo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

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
        {nota.trim()
          ? nota.split('\n').map((l, i) => {
            const m = l.match(SELLO)
            return m
              ? <p key={i} className="con-fecha"><b>{m[1]}</b> {l.slice(m[0].length)}</p>
              : <p key={i}>{l || ' '}</p>
          })
          : <p className="hint">Todavía no hay avances.</p>}
      </div>
      <small className="hint">Lo más nuevo queda arriba. Lo ya escrito no se puede borrar: queda como registro.</small>
    </div>
  )
}
