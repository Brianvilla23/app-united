// «Bicapa Planta 0» en Planificación: satélite de Puerto Coloso → fila de bicapas →
// esquema de cada bicapa con sus válvulas → ficha, fotos y seguimiento; y el modelo 3D.
// Brayan, 09-12-2026: «súbelo al link de la app united y le pones bicapa planta 0».
//
// Las dos pantallas (2D y 3D) son páginas propias que se arman fuera de la app
// (OneDrive\Escritorio\Claude\Planta0_Bicapas_3D y el prototipo de Planta 0). Como el
// repositorio es público, NO van en /public: quedan en el bucket privado `adjuntos`
// (solo editores de planificación) y aquí se abren en un marco. Lo que se registra
// (seguimiento y fotos) va a la base por `window.planta0Api`.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { quienSoy } from './identidad'
import { uuid } from './util'
import { enlaceAdjunto, subirAdjunto, traerAdjuntos } from './adjuntos'

const BUCKET = 'adjuntos'
const ARCHIVOS = { '2d': 'planta0/bicapas.html', '3d': 'planta0/bicapa3d.html' } as const
type Pantalla = keyof typeof ARCHIVOS

export interface EventoValvula {
  bicapa: number
  rom: string
  tipo: string
  fecha: string
  ot: string
  quien: string
  nota: string
}

interface Planta0Api {
  eventos: () => Promise<EventoValvula[]>
  registrar: (e: EventoValvula) => Promise<void>
  fotos: (bicapa: number, rom: string) => Promise<string[]>
  subirFoto: (bicapa: number, rom: string, archivo: File) => Promise<void>
  abrir3d: (bicapa: number) => void
  volver: () => void
}
declare global { interface Window { planta0Api?: Planta0Api } }

async function traerEventos(): Promise<EventoValvula[]> {
  const { data, error } = await supabase.from('planta0_valvula_eventos')
    .select('bicapa, rom, tipo, fecha, ot, quien, nota').order('fecha', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []).map((r) => ({
    bicapa: Number(r.bicapa), rom: String(r.rom), tipo: String(r.tipo ?? ''), fecha: String(r.fecha ?? ''),
    ot: String(r.ot ?? ''), quien: String(r.quien ?? ''), nota: String(r.nota ?? ''),
  }))
}

/** Baja una de las páginas del bucket privado y la deja lista para el marco. */
async function bajarPagina(p: Pantalla): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).download(ARCHIVOS[p])
  if (error || !data) return null
  return URL.createObjectURL(new Blob([await data.text()], { type: 'text/html' }))
}

export default function PanelPlanta0() {
  const [urls, setUrls] = useState<Partial<Record<Pantalla, string>>>({})
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'faltan'>('cargando')
  const [pantalla, setPantalla] = useState<{ p: Pantalla; n?: number }>({ p: '2d' })
  const [cargandoArchivos, setCargandoArchivos] = useState('')
  const [verCarga, setVerCarga] = useState(false)
  const marco = useRef<HTMLIFrameElement>(null)

  const cargar = useCallback(async () => {
    setEstado('cargando')
    const [a, b] = await Promise.all([bajarPagina('2d'), bajarPagina('3d')])
    setUrls((viejas) => { Object.values(viejas).forEach((u) => u && URL.revokeObjectURL(u)); return { '2d': a ?? undefined, '3d': b ?? undefined } })
    setEstado(a ? 'listo' : 'faltan')
  }, [])
  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => () => { Object.values(urls).forEach((u) => u && URL.revokeObjectURL(u)) }, [urls])

  // lo que las páginas del marco usan para leer y guardar en la base
  useEffect(() => {
    window.planta0Api = {
      eventos: traerEventos,
      registrar: async (e) => {
        const { error } = await supabase.from('planta0_valvula_eventos').insert({
          id: uuid(), bicapa: e.bicapa, rom: e.rom, tipo: e.tipo, fecha: e.fecha || null,
          ot: e.ot ?? '', quien: e.quien || quienSoy(), nota: e.nota ?? '', creado_por: quienSoy(),
        })
        if (error) throw new Error(error.message)
      },
      fotos: async (bicapa, rom) => {
        const lista = await traerAdjuntos('planta0_valvula', `${bicapa}-${rom}`)
        return Promise.all(lista.filter((a) => a.tipo.startsWith('image/')).map((a) => enlaceAdjunto(a.ruta)))
      },
      subirFoto: (bicapa, rom, archivo) => subirAdjunto('planta0_valvula', `${bicapa}-${rom}`, archivo, quienSoy(), uuid),
      abrir3d: (n) => setPantalla({ p: '3d', n }),
      volver: () => setPantalla({ p: '2d' }),
    }
    return () => { delete window.planta0Api }
  }, [])

  /** Carga única de las dos páginas (las deja Claude en el OneDrive de Brayan). */
  const subirPaginas = async (lista: FileList | null) => {
    if (!lista || lista.length === 0) return
    setCargandoArchivos('Subiendo…')
    try {
      for (const f of Array.from(lista)) {
        const p: Pantalla | null = /3d/i.test(f.name) ? '3d' : /bicapas|planta0/i.test(f.name) ? '2d' : null
        if (!p) throw new Error(`«${f.name}» no es una de las dos páginas (Prueba_Planta0_Bicapas.html y Bicapa_3D.html).`)
        await supabase.storage.from(BUCKET).remove([ARCHIVOS[p]])
        const { error } = await supabase.storage.from(BUCKET).upload(ARCHIVOS[p], f, { contentType: 'text/html', upsert: false })
        if (error) throw new Error(error.message)
      }
      setCargandoArchivos(''); setVerCarga(false); await cargar()
    } catch (e) {
      setCargandoArchivos(e instanceof Error ? e.message : String(e))
    }
  }

  const src = pantalla.p === '3d' ? (urls['3d'] ? `${urls['3d']}#n=${pantalla.n ?? 10}` : undefined) : urls['2d']

  return (
    <div className="planta0">
      {estado === 'cargando' && <p className="hint">Cargando Bicapa Planta 0…</p>}
      {(estado === 'faltan' || verCarga) && (
        <div className="planta0-carga">
          <b>{estado === 'faltan' ? 'Falta cargar las pantallas de Bicapa Planta 0' : 'Reemplazar las pantallas'}</b>
          <p className="hint">
            Son dos archivos que quedan en tu OneDrive: <b>Escritorio\Claude\App_United\Prueba_Planta0_Bicapas.html</b> y{' '}
            <b>Escritorio\Claude\Planta0_Bicapas_3D\Bicapa_3D.html</b>. Se guardan en el almacenamiento privado de la app:
            solo los ven los planificadores con sesión.
          </p>
          <label className="btn primary">
            Elegir los 2 archivos
            <input type="file" accept=".html,text/html" multiple hidden onChange={(e) => void subirPaginas(e.target.files)} />
          </label>
          {cargandoArchivos && <p className="hint">{cargandoArchivos}</p>}
        </div>
      )}
      {estado === 'listo' && src && (
        <>
          <iframe ref={marco} key={pantalla.p} className="planta0-marco" src={src} title="Bicapa Planta 0" allow="fullscreen" />
          <div className="planta0-pie">
            {pantalla.p === '3d' && <button className="btn sm" onClick={() => setPantalla({ p: '2d' })}>‹ Volver al esquema</button>}
            <button className="btn sm ghost" onClick={() => setVerCarga(!verCarga)}>Actualizar pantallas</button>
          </div>
        </>
      )}
    </div>
  )
}
