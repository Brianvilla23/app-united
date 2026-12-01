// Fotos de un trabajo o de una sala, en miniatura: se sacan con la cámara del
// celular (o se eligen de la galería), se achican antes de subir para que no
// pesen y se abren en grande al tocarlas. Van al bucket privado `adjuntos`.
import { useCallback, useEffect, useState } from 'react'
import { quienSoy } from './identidad'
import { uuid } from './util'
import {
  borrarAdjunto, enlaceAdjunto, subirAdjunto, traerAdjuntos,
  type Adjunto, type AmbitoAdjunto,
} from './adjuntos'

/** Achica la foto a 1600 px de lado como máximo (JPEG): una foto de celular
    pasa de ~5 MB a ~300 KB y se sigue leyendo bien. */
async function achicar(archivo: File): Promise<File> {
  if (!archivo.type.startsWith('image/') || archivo.type === 'image/gif') return archivo
  try {
    const bmp = await createImageBitmap(archivo)
    const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    if (escala === 1 && archivo.size < 900_000) return archivo
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala)
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height)
    const blob: Blob | null = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82))
    if (!blob) return archivo
    return new File([blob], archivo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return archivo
  }
}

export default function Fotos({ ambito, objetoId }: {
  ambito: AmbitoAdjunto
  objetoId: string
}) {
  const [fotos, setFotos] = useState<(Adjunto & { url?: string })[]>([])
  const [subiendo, setSubiendo] = useState(0)
  const [error, setError] = useState('')
  const [porBorrar, setPorBorrar] = useState<string | null>(null)
  const [grande, setGrande] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    try {
      const lista = await traerAdjuntos(ambito, objetoId)
      const conUrl = await Promise.all(lista.map(async (a) => ({
        ...a, url: a.tipo.startsWith('image/') ? await enlaceAdjunto(a.ruta).catch(() => undefined) : undefined,
      })))
      setFotos(conUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron leer las fotos.')
    }
  }, [ambito, objetoId])

  useEffect(() => { void cargar() }, [cargar])

  const subir = async (archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return
    setError('')
    const lista = [...archivos]
    setSubiendo(lista.length)
    try {
      for (const a of lista) {
        await subirAdjunto(ambito, objetoId, await achicar(a), quienSoy(), uuid)
        setSubiendo((n) => n - 1)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo subir.')
    } finally {
      setSubiendo(0)
      await cargar()
    }
  }

  const abrir = async (a: Adjunto & { url?: string }) => {
    if (a.url) { setGrande(a.url); return }
    try { window.open(await enlaceAdjunto(a.ruta), '_blank') } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir.')
    }
  }

  return (
    <div>
      {error && <p className="memb-aviso">{error}</p>}
      <div className="fotos-grilla">
        {fotos.map((a) => (
          <div key={a.id} className="foto-mini">
            {a.url
              ? <img src={a.url} alt={a.nombre} onClick={() => void abrir(a)} />
              : <button className="foto-doc" onClick={() => void abrir(a)}>📄<span>{a.nombre}</span></button>}
            {porBorrar === a.id ? (
              <div className="foto-borrar">
                <button className="btn sm peligro" onClick={() => { setPorBorrar(null); void borrarAdjunto(a).then(cargar) }}>Borrar</button>
                <button className="btn sm ghost" onClick={() => setPorBorrar(null)}>No</button>
              </div>
            ) : (
              <button className="foto-x" aria-label="Borrar la foto" onClick={() => setPorBorrar(a.id)}>✕</button>
            )}
          </div>
        ))}
        <label className="foto-mas">
          {subiendo > 0 ? `Subiendo ${subiendo}…` : <>📷<span>Agregar fotos</span></>}
          <input type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => { void subir(e.target.files); e.target.value = '' }} />
        </label>
      </div>
      {grande && (
        <div className="foto-grande" onClick={() => setGrande(null)}>
          <img src={grande} alt="" />
          <span>Toca para cerrar</span>
        </div>
      )}
    </div>
  )
}
