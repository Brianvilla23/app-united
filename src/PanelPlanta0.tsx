// «Bicapa Planta 0» en Planificación: satélite de Puerto Coloso → fila de bicapas →
// esquema de cada bicapa con sus válvulas → ficha, fotos y seguimiento; y el modelo 3D.
// Brayan, 09-12-2026: «súbelo al link de la app united y le pones bicapa planta 0».
//
// Brayan, 09-12: «que se pueda ver cualquier persona» → también hay link propio (#bicapas)
// que abre sin sesión, solo para ver; registrar y subir fotos sigue siendo desde Planificación.
//
// Las dos pantallas (2D y 3D) son páginas propias que se arman fuera de la app
// (OneDrive\Escritorio\Claude\Planta0_Bicapas_3D). No van en /public (el repositorio de
// GitHub es público): quedan en el bucket `planta0` de Supabase, que se lee sin sesión y
// solo los editores de planificación pueden reemplazar. Aquí se abren en un marco.
// Lo que se registra (seguimiento y fotos) va a la base por `window.planta0Api`.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { quienSoy } from './identidad'
import { uuid } from './util'
import { enlaceAdjunto, subirAdjunto, traerAdjuntos } from './adjuntos'
import { soyEditor } from './planDatos'

const BUCKET = 'planta0'
const ARCHIVOS = { '2d': 'bicapas.html', '3d': 'bicapa3d.html', '3d2': 'bicapa3d_e2.html' } as const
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
  registrar?: (e: EventoValvula) => Promise<void>
  fotos: (bicapa: number, rom: string) => Promise<string[]>
  subirFoto?: (bicapa: number, rom: string, archivo: File) => Promise<void>
  abrir3d: (bicapa: number) => void
  precargar3d?: (bicapa: number) => void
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

/** Baja una de las páginas del bucket (se lee sin sesión) y la deja lista para el marco. */
async function bajarPagina(p: Pantalla): Promise<string | null> {
  const url = supabase.storage.from(BUCKET).getPublicUrl(ARCHIVOS[p]).data.publicUrl
  try {
    const r = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    return URL.createObjectURL(new Blob([await r.text()], { type: 'text/html' }))
  } catch { return null }
}

/** `soloVer`: el link para cualquier persona (sin sesión), sin registrar ni subir fotos. */
export default function PanelPlanta0({ soloVer = false }: { soloVer?: boolean }) {
  const [urls, setUrls] = useState<Partial<Record<Pantalla, string>>>({})
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'faltan'>('cargando')
  const [pantalla, setPantalla] = useState<{ p: Pantalla; n?: number }>({ p: '2d' })
  const [cargandoArchivos, setCargandoArchivos] = useState('')
  const [verCarga, setVerCarga] = useState(false)
  // El 3D de la etapa se carga ESCONDIDO apenas se abre un bicapa en el esquema: al tocar
  // «Ver en 3D» aparece al instante (Brayan, 09-12: «tiene que ser al instante»). El 2D nunca
  // se desmonta, así al volver queda donde estaba.
  const [etapa3d, setEtapa3d] = useState<'3d' | '3d2' | null>(null)
  const marco3d = useRef<HTMLIFrameElement>(null)
  const pantalla3d = (n: number): '3d' | '3d2' => (n >= 17 ? '3d2' : '3d')
  // Desde el menú (link para todos) un planificador con su sesión abierta también registra y
  // sube fotos: antes el menú siempre abría solo para mirar y Brayan no podía cargar la foto
  // de la válvula (18-12). Quién es planificador lo dice la base (`plan_editores` + RLS).
  const [editor, setEditor] = useState(false)
  useEffect(() => {
    if (!soloVer) return
    let vivo = true
    const revisar = () => { void soyEditor().then((e) => { if (vivo) setEditor(e) }).catch(() => { if (vivo) setEditor(false) }) }
    revisar()
    const { data: sub } = supabase.auth.onAuthStateChange(() => revisar())
    return () => { vivo = false; sub.subscription.unsubscribe() }
  }, [soloVer])
  const escribe = !soloVer || editor

  const cargar = useCallback(async () => {
    setEstado('cargando')
    const [a, b, c] = await Promise.all([bajarPagina('2d'), bajarPagina('3d'), bajarPagina('3d2')])
    setUrls((viejas) => { Object.values(viejas).forEach((u) => u && URL.revokeObjectURL(u)); return { '2d': a ?? undefined, '3d': b ?? undefined, '3d2': c ?? undefined } })
    setEstado(a ? 'listo' : 'faltan')
  }, [])
  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => () => { Object.values(urls).forEach((u) => u && URL.revokeObjectURL(u)) }, [urls])

  // lo que las páginas del marco usan para leer y guardar en la base. Es UN solo objeto que
  // vive mientras el panel está abierto: las páginas lo toman al cargar, así que cuando la base
  // confirma que eres planificador se le agregan registrar/subirFoto al mismo objeto.
  const apiRef = useRef<Planta0Api | null>(null)
  if (!apiRef.current) {
    apiRef.current = {
      eventos: traerEventos,
      fotos: async (bicapa, rom) => {
        const lista = await traerAdjuntos('planta0_valvula', `${bicapa}-${rom}`)
        return Promise.all(lista.filter((a) => a.tipo.startsWith('image/')).map((a) => enlaceAdjunto(a.ruta)))
      },
      abrir3d: (n) => { setEtapa3d(pantalla3d(n)); setPantalla({ p: pantalla3d(n), n }) },
      precargar3d: (n) => setEtapa3d(pantalla3d(n)),
      volver: () => setPantalla({ p: '2d' }),
    }
  }
  useEffect(() => {
    window.planta0Api = apiRef.current ?? undefined
    return () => { delete window.planta0Api }
  }, [])
  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    if (escribe) {
      api.registrar = async (e) => {
        const { error } = await supabase.from('planta0_valvula_eventos').insert({
          id: uuid(), bicapa: e.bicapa, rom: e.rom, tipo: e.tipo, fecha: e.fecha || null,
          ot: e.ot ?? '', quien: e.quien || quienSoy(), nota: e.nota ?? '', creado_por: quienSoy(),
        })
        if (error) throw new Error(error.message)
      }
      api.subirFoto = (bicapa, rom, archivo) => subirAdjunto('planta0_valvula', `${bicapa}-${rom}`, archivo, quienSoy(), uuid)
    } else {
      delete api.registrar
      delete api.subirFoto
    }
  }, [escribe])

  /** Carga única de las dos páginas (las deja Claude en el OneDrive de Brayan). */
  const subirPaginas = async (lista: FileList | null) => {
    if (!lista || lista.length === 0) return
    setCargandoArchivos('Subiendo…')
    try {
      for (const f of Array.from(lista)) {
        const p: Pantalla | null = /3d.*e2/i.test(f.name) ? '3d2' : /3d/i.test(f.name) ? '3d' : /bicapas|planta0/i.test(f.name) ? '2d' : null
        if (!p) throw new Error(`«${f.name}» no es una de las pantallas (Prueba_Planta0_Bicapas.html, Bicapa_3D.html y Bicapa_3D_E2.html).`)
        await supabase.storage.from(BUCKET).remove([ARCHIVOS[p]])
        const { error } = await supabase.storage.from(BUCKET).upload(ARCHIVOS[p], f, { contentType: 'text/html', upsert: false, cacheControl: '60' })
        if (error) throw new Error(error.message)
      }
      setCargandoArchivos(''); setVerCarga(false); await cargar()
    } catch (e) {
      setCargandoArchivos(e instanceof Error ? e.message : String(e))
    }
  }

  const ver3d = pantalla.p !== '2d'
  // el 3D escondido no dibuja (no gasta batería); al mostrarlo se le pasa el número del bicapa
  useEffect(() => {
    const w = marco3d.current?.contentWindow as (Window & { __pausa3d?: boolean }) | null | undefined
    if (!w) return
    w.__pausa3d = !ver3d
    if (ver3d && pantalla.n) { try { w.location.hash = `n=${pantalla.n}` } catch { /* aún cargando */ } }
  }, [ver3d, pantalla.n, etapa3d])
  const src3d = etapa3d && urls[etapa3d] ? `${urls[etapa3d]}#n=${pantalla.n ?? (etapa3d === '3d2' ? 17 : 10)}` : undefined

  return (
    <div className="planta0">
      {estado === 'cargando' && <p className="hint">Cargando Bicapa Planta 0…</p>}
      {estado === 'faltan' && soloVer && (
        <p className="hint">Todavía no están cargadas las pantallas de Bicapa Planta 0. Las carga un planificador desde Planificación.</p>
      )}
      {!soloVer && (estado === 'faltan' || verCarga) && (
        <div className="planta0-carga">
          <b>{estado === 'faltan' ? 'Falta cargar las pantallas de Bicapa Planta 0' : 'Reemplazar las pantallas'}</b>
          <p className="hint">
            Son tres archivos que quedan en tu OneDrive: <b>Escritorio\Claude\App_United\Prueba_Planta0_Bicapas.html</b>,{' '}
            <b>Escritorio\Claude\Planta0_Bicapas_3D\Bicapa_3D.html</b> y <b>Bicapa_3D_E2.html</b> (misma carpeta). Quedan en el almacenamiento de la app (no en GitHub):
            cualquiera con el link de Bicapa Planta 0 las ve; solo planificación las reemplaza.
          </p>
          <label className="btn primary">
            Elegir los 3 archivos
            <input type="file" accept=".html,text/html" multiple hidden onChange={(e) => void subirPaginas(e.target.files)} />
          </label>
          {cargandoArchivos && <p className="hint">{cargandoArchivos}</p>}
        </div>
      )}
      {estado === 'listo' && urls['2d'] && (
        <>
          <div className="planta0-capas">
            <iframe className={'planta0-marco' + (ver3d ? ' atras' : '')} src={urls['2d']} title="Bicapa Planta 0" allow="fullscreen" />
            {src3d && (
              <iframe ref={marco3d} key={etapa3d} className={'planta0-marco planta0-3d' + (ver3d ? '' : ' escondido')} src={src3d}
                title="Bicapa Planta 0 en 3D" allow="fullscreen"
                onLoad={(e) => { const w = e.currentTarget.contentWindow as (Window & { __pausa3d?: boolean }) | null; if (w) w.__pausa3d = !ver3d }} />
            )}
          </div>
          <div className="planta0-pie">
            {ver3d && <button className="btn sm" onClick={() => setPantalla({ p: '2d' })}>‹ Volver al esquema</button>}
            {!soloVer && <button className="btn sm ghost" onClick={() => setVerCarga(!verCarga)}>Actualizar pantallas</button>}
            {!escribe && <small className="hint">Para registrar un cambio o subir una foto, entra por Planificación con tu correo.</small>}
          </div>
        </>
      )}
    </div>
  )
}
