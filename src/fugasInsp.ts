// Inspección de fugas semanal (pauta BHP 10001171346 «1W Mec Insp Vis Fugas
// Racks EWS»), digital. Brayan, 20-12-2026:
//  · registran los MECÁNICOS, tocando el diagrama: nada se escribe a mano;
//  · verifica el SUPERVISOR, y firman todos con el dedo;
//  · la pauta NO se toca: el PDF es el documento BHP original con la
//    información cargada en sus casilleros (`pdfPauta.ts`).
//
// El estándar (lo escrito manda; el modo de falla sale del componente):
//  · Piedmont ya no va: ahora es VICTAULIC (mismo MF3, mismo casillero);
//  · «Pitting de vasija» (MF11); la TAPA solo existe en los racks 10, 11 y 12;
//  · MF14 = Manguera de tubing; «Alta conductividad» no es fuga, es otro
//    parámetro que se anota aparte.
//
// Los hallazgos van en `avance_item` (viajan con la cola sin señal), una
// actividad por semana: `inspfuga:2026-W50`. Las firmas —que son una imagen de
// la firma de la persona— van a una tabla que solo leen supervisión y
// planificación (`sql/37`).
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { encolar } from './sync'
import { quienSoy } from './identidad'
import { supabase } from './supabase'
import { itemId, type ItemAvance, type LadoRack } from './types'
import { semanaDe } from './planDatos'
import { hoyISO, uuid } from './util'
import { MANIFOLDS, VENTEOS, vasijasDeManifold } from './actividades'

export const HASH_FUGAS = '#fugas'
export const esLinkFugas = (hash: string) => hash === HASH_FUGAS

export const RACKS_EWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
/** La tapa (MF9) solo va en los racks 10, 11 y 12 (Brayan, 20-12). */
export const RACKS_CON_TAPA = [10, 11, 12]

export type DondeSeMarca = 'vasija' | 'manifold' | 'rack'

export interface ItemPauta {
  cod: string
  /** Como se llama en la app y en la planilla. */
  nombre: string
  /** Como viene impreso en la pauta BHP (no se toca). */
  pauta: string
  /** Modo de falla. Vacío = no es fuga (otro parámetro). */
  mf: string
  donde: DondeSeMarca
  /** Tiene lado norte y sur. */
  lados?: boolean
}

export const ITEMS: ItemPauta[] = [
  { cod: 'tapon', nombre: 'Tapón', pauta: 'Tapón', mf: 'MF1', donde: 'vasija' },
  { cod: 'canastillo', nombre: 'Canastillo', pauta: 'Canastillo', mf: 'MF2', donde: 'vasija' },
  { cod: 'victaulic', nombre: 'Victaulic', pauta: 'Piedmont', mf: 'MF3', donde: 'vasija', lados: true },
  { cod: 'sideport', nombre: 'Sideport', pauta: 'Sideport', mf: 'MF4', donde: 'vasija', lados: true },
  { cod: 'americana', nombre: 'Americana', pauta: 'Americana', mf: 'MF5', donde: 'vasija' },
  { cod: 'brazo', nombre: 'Brazo', pauta: 'Brazo', mf: 'MF6', donde: 'manifold' },
  { cod: 'tubing', nombre: 'Tubing-Bushing', pauta: 'Tubing-Bushing', mf: 'MF7', donde: 'manifold' },
  { cod: 'manifold', nombre: 'Manifold', pauta: 'Manifold', mf: 'MF8', donde: 'manifold' },
  { cod: 'tapa', nombre: 'Tapa', pauta: 'Tapa', mf: 'MF9', donde: 'vasija' },
  { cod: 'flange', nombre: 'Flange', pauta: 'Flange', mf: 'MF10', donde: 'rack' },
  { cod: 'pitting', nombre: 'Pitting de vasija', pauta: 'Piting Vasija', mf: 'MF11', donde: 'vasija' },
  { cod: 'venteo_alta', nombre: 'Venteo alta', pauta: 'Venteo Alta', mf: 'MF12', donde: 'rack' },
  { cod: 'venteo_baja', nombre: 'Venteo baja', pauta: 'Venteo Baja', mf: 'MF13', donde: 'rack' },
  // El casillero existe en la pauta (no se toca), pero NO se marca en la app:
  // «el tapón de manifold debemos borrarlo porque no corresponde» (Brayan, 20-12).
  { cod: 'tapon_manifold', nombre: 'Tapón de manifold', pauta: 'Tapon Manifold', mf: '', donde: 'manifold' },
  // MF14 no tiene casillero en la pauta: va al ANEXO, identificada por rack
  // (Brayan, 20-12), y de ahí pasa a la base.
  { cod: 'manguera', nombre: 'Manguera de tubing', pauta: '', mf: 'MF14', donde: 'manifold' },
  // «Alta conductividad» (otro parámetro, no fuga) todavía no se incorpora.
]

/** Rótulo de lo que va al anexo por no tener casillero. */
export const ANEXO_MANGUERA = 'Manguera de tubing (anexo)'
export const itemDe = (cod: string) => ITEMS.find((i) => i.cod === cod)

/** El casillero de la pauta con el nombre que se usa hoy en terreno: el de
    «Piedmont» se llama «Victaulic» (Brayan, 21-12: «solamente hay que agregar
    que es victaulic», sin la palabra casillero). La pauta impresa no cambia. */
export function nombreCasillero(pauta: string): string {
  const it = ITEMS.find((i) => i.pauta === pauta)
  return it && it.cod !== 'tapon_manifold' && !it.cod.startsWith('venteo') ? it.nombre : pauta
}

/** Los ítems que se pueden marcar en una vasija de ese rack, por ese lado.
    En alimentación no hay americana; en descarga la americana va en vez del
    tapón (Brayan, 20-12). */
export function itemsDeVasija(rack: number, sector: LadoRack): ItemPauta[] {
  const noVa = sector === 'descarga' ? 'tapon' : 'americana'
  return ITEMS.filter((i) => i.donde === 'vasija' && i.cod !== noVa && (i.cod !== 'tapa' || RACKS_CON_TAPA.includes(rack)))
}
export const ITEMS_MANIFOLD = ITEMS.filter((i) => i.donde === 'manifold' && i.cod !== 'tapon_manifold')

/** Lo que se marca POR VASIJA dentro de un manifold: su brazo, su
    tubing-bushing y su manguera. La barra («manifold») es una por manifold.
    Así la ubicación sale del diagrama («el brazo de la L10»), no a mano. */
export const PIEZAS_POR_VASIJA = ITEMS_MANIFOLD.filter((i) => i.cod !== 'manifold')

const MANIFOLD_DE_VASIJA = new Map<string, string>(
  MANIFOLDS.flatMap((m) => vasijasDeManifold(m.id).map((v) => [v.vasija, m.id] as [string, string])),
)

/** A qué manifold pertenece un hallazgo de manifold; null si es de otra cosa.
    La barra se guarda con el id del manifold («LM2»); el brazo, el tubing y la
    manguera, con el de su vasija («L10»). */
export function manifoldDe(h: { ubicacion: string; cod: string }): string | null {
  if (ITEMS.find((i) => i.cod === h.cod)?.donde !== 'manifold') return null
  return h.cod === 'manifold' ? h.ubicacion : MANIFOLD_DE_VASIJA.get(h.ubicacion) ?? h.ubicacion
}

/** Flange del colector: «FLANGE-A-medio» → { semiRack: 'A', pos: 'medio' }.
    El «FLANGE» a secas es de la primera versión (un solo botón por lado). */
export function flangeDe(ubicacion: string): { semiRack: string; pos: string } | null {
  const m = /^FLANGE-([AB])-(medio|abajo)$/.exec(ubicacion)
  return m ? { semiRack: m[1], pos: m[2] } : null
}

// ------------------------------------------------------------------ semana

/** «2026-W50»: la semana como la numera United (una atrás de la ISO). */
export function semanaInspeccion(fecha = hoyISO()): string {
  return `${fecha.slice(0, 4)}-${semanaDe(fecha)}`
}

/** Cada inspección es de SU semana: al empezar la semana nueva (lunes) la app
    parte en blanco y la anterior queda guardada con su pauta. */
export function semanasAnteriores(n = 8, fecha = hoyISO()): string[] {
  const out: string[] = []
  const d = new Date(fecha + 'T12:00:00')
  for (let k = 1; k <= n; k++) {
    const f = new Date(d); f.setDate(d.getDate() - 7 * k)
    const sem = semanaInspeccion(f.toISOString().slice(0, 10))
    if (!out.includes(sem)) out.push(sem)
  }
  return out
}

/** «lunes 28-12»: cuándo parte en blanco la inspección de la semana siguiente. */
export function proximoLunes(fecha = hoyISO()): string {
  const d = new Date(fecha + 'T12:00:00')
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7))
  return `lunes ${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export const actividadDe = (semana: string) => `inspfuga:${semana}`
const ACT_RACK = 'inspfuga_rack'
const ACT_FIRMA = 'inspfuga_firma'
const ACT_CIERRE = 'inspfuga_cierre'
const ACT_OT = 'inspfuga_ot'

// --------------------------------------------------------------- hallazgos

export type LadoPieza = 'N' | 'S' | ''

export interface Hallazgo {
  rack: number
  sector: LadoRack
  /** Vasija («K14»; también para el brazo, tubing y manguera de su manifold),
      manifold («BC2», solo la barra), venteo o flange. */
  ubicacion: string
  cod: string
  lado: LadoPieza
  quien: string
  fecha: number
}

/** `ubicacion~cod~lado` dentro del `item`. */
export const claveItem = (ubicacion: string, cod: string, lado: LadoPieza = '') => `${ubicacion}~${cod}~${lado}`

function aHallazgo(f: ItemAvance): Hallazgo | null {
  const [ubicacion, cod, lado] = f.item.split('~')
  if (!ubicacion || !cod || !itemDe(cod)) return null
  const d = f.datos as { quien?: string; fecha?: number }
  return { rack: f.rack, sector: f.lado, ubicacion, cod, lado: (lado as LadoPieza) || '', quien: d.quien ?? f.creadoPor, fecha: d.fecha ?? f.createdAt }
}

export function useHallazgos(semana: string): Hallazgo[] {
  const filas = useLiveQuery(
    () => db.items.where('actividad').equals(actividadDe(semana)).toArray(), [semana],
  )
  return (filas ?? []).filter((f) => f.hecho).map(aHallazgo).filter((h): h is Hallazgo => h !== null)
}

export async function hallazgosDe(semana: string): Promise<Hallazgo[]> {
  const filas = await db.items.where('actividad').equals(actividadDe(semana)).toArray()
  return filas.filter((f) => f.hecho).map(aHallazgo).filter((h): h is Hallazgo => h !== null)
}

async function guardar(actividad: string, lado: LadoRack, rack: number, item: string, hecho: boolean, extra: Record<string, unknown> = {}) {
  const yo = quienSoy()
  const datos = { ...extra, quien: yo, fecha: Date.now() }
  await db.items.put({
    id: itemId(actividad, lado, rack, item), actividad, lado, rack, item,
    hecho, datos, creadoPor: yo, createdAt: Date.now(), sincronizado: false,
  })
  await encolar('item_upsert', { actividad, lado, rack, item, hecho, datos, creado_por: yo })
}

export function marcarFuga(
  semana: string, rack: number, sector: LadoRack, ubicacion: string, cod: string, lado: LadoPieza, hay: boolean,
): Promise<void> {
  return guardar(actividadDe(semana), sector, rack, claveItem(ubicacion, cod, lado), hay)
}

/** El venteo de la pauta según el del diagrama del outage. */
export const codVenteo = (id: string) => (VENTEOS.find((v) => v.id === id)?.presion === 'baja' ? 'venteo_baja' : 'venteo_alta')

// ------------------------------------------------- rack revisado y cierre

export interface EstadoRonda {
  /** rack → quién lo dio por revisado. */
  revisados: Map<number, { quien: string; fecha: number }>
  /** puesto (1-4) → mantenedor que ya firmó. */
  firmas: Map<number, { nombre: string; inicial: string; fecha: number }>
  enviada: { quien: string; fecha: number } | null
  /** N° de OT que anota el mantenedor. */
  ot: string
}

/** El ítem de rack revisado, cierre y OT es la semana; el de firma, «semana~puesto». */
const semanaDelItem = (item: string) => item.split('~')[0]

/** Lo que hay registrado en cada semana con datos (para no dejar ninguna
    «dando vuelta»): fugas marcadas, racks revisados, firmas y si se envió. */
export interface ResumenSemana { fugas: number; revisados: number; firmas: number; enviada: boolean }

export function useSemanasConDatos(): Map<string, ResumenSemana> {
  const filas = useLiveQuery(() => db.items.where('actividad').startsWith('inspfuga').toArray(), []) ?? []
  const m = new Map<string, ResumenSemana>()
  const de = (sem: string) => {
    let r = m.get(sem)
    if (!r) { r = { fugas: 0, revisados: 0, firmas: 0, enviada: false }; m.set(sem, r) }
    return r
  }
  for (const f of filas) {
    if (!f.hecho) continue
    if (f.actividad.startsWith('inspfuga:')) { if (itemDe(f.item.split('~')[1] ?? '')?.mf) de(f.actividad.slice(9)).fugas++; continue }
    const sem = semanaDelItem(f.item)
    if (f.actividad === ACT_RACK) de(sem).revisados++
    else if (f.actividad === ACT_FIRMA) de(sem).firmas++
    else if (f.actividad === ACT_CIERRE) de(sem).enviada = true
  }
  return m
}

export function useRonda(semana: string): EstadoRonda {
  const filas = useLiveQuery(
    () => db.items.where('actividad').anyOf([ACT_RACK, ACT_FIRMA, ACT_CIERRE, ACT_OT]).filter((f) => semanaDelItem(f.item) === semana).toArray(),
    [semana],
  ) ?? []
  const r: EstadoRonda = { revisados: new Map(), firmas: new Map(), enviada: null, ot: '' }
  for (const f of filas) {
    if (!f.hecho) continue
    const d = f.datos as { quien?: string; fecha?: number; nombre?: string; inicial?: string; ot?: string }
    if (f.actividad === ACT_OT) { r.ot = d.ot ?? ''; continue }
    const marca = { quien: d.quien ?? f.creadoPor, fecha: d.fecha ?? f.createdAt }
    if (f.actividad === ACT_RACK) r.revisados.set(f.rack, marca)
    else if (f.actividad === ACT_CIERRE) r.enviada = marca
    else if (f.actividad === ACT_FIRMA) {
      const puesto = Number(f.item.split('~')[1])
      if (puesto >= 1 && puesto <= 4) r.firmas.set(puesto, { nombre: d.nombre ?? '', inicial: d.inicial ?? '', fecha: marca.fecha })
    }
  }
  return r
}

export const marcarRevisado = (semana: string, rack: number, si: boolean) =>
  guardar(ACT_RACK, 'alimentacion', rack, semana, si)

export const enviarAVerificar = (semana: string, si: boolean) =>
  guardar(ACT_CIERRE, 'alimentacion', 0, semana, si)

export const guardarOt = (semana: string, ot: string) =>
  guardar(ACT_OT, 'alimentacion', 0, semana, true, { ot: ot.trim() })

/** Iniciales de los mantenedores que firmaron, en orden de puesto. */
export function inicialesDe(ronda: EstadoRonda): string[] {
  return [...ronda.firmas.entries()].sort((a, b) => a[0] - b[0]).map(([, f]) => f.inicial).filter(Boolean)
}

export function iniciales(nombre: string): string {
  return nombre.trim().split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).join('').slice(0, 4)
}

// ------------------------------------------------------------------ firmas

export interface Firma {
  rol: 'mantenedor' | 'supervisor'
  puesto: number
  nombre: string
  inicial: string
  /** PNG en data URL. */
  firma: string
  firmadoEn: string
  /** Con qué cuenta se firmó: la pone la base, no el celular (vacía para los
      mantenedores, que firman sin cuenta). */
  cuenta: string
}

/** Guarda la firma dibujada. Funciona SIN señal (Brayan, 20-12: «para que no
    los limite nada»): la imagen queda en la cola de subida y sube sola a la
    tabla protegida. En el celular queda la marca de que ese puesto ya firmó. */
export async function guardarFirmaMantenedor(semana: string, puesto: number, nombre: string, firma: string): Promise<void> {
  const inicial = iniciales(nombre)
  await encolar('fuga_firma', {
    id: uuid(), semana, rol: 'mantenedor', puesto, nombre: nombre.trim(), inicial, firma,
    firmado_en: new Date().toISOString(),
  })
  await guardar(ACT_FIRMA, 'alimentacion', 0, `${semana}~${puesto}`, true, { nombre: nombre.trim(), inicial })
}

export const quitarFirmaMantenedor = (semana: string, puesto: number) =>
  guardar(ACT_FIRMA, 'alimentacion', 0, `${semana}~${puesto}`, false)

/** Solo supervisión y planificación: la última firma de cada puesto. */
export async function traerFirmas(semana: string): Promise<Firma[]> {
  const { data, error } = await supabase.from('fuga_firmas').select('*').eq('semana', semana).order('firmado_en')
  if (error) throw new Error(error.message)
  const ultimo = new Map<string, Firma>()
  for (const r of data ?? []) {
    ultimo.set(`${r.rol}-${r.puesto}`, {
      rol: r.rol, puesto: Number(r.puesto), nombre: String(r.nombre ?? ''), inicial: String(r.inicial ?? ''),
      firma: String(r.firma ?? ''), firmadoEn: String(r.firmado_en ?? ''), cuenta: String(r.cuenta ?? ''),
    })
  }
  return [...ultimo.values()]
}

// ------------------------------------------------------------ verificación

/** Una fila de «Trabajo adicional identificado» (última página de la pauta).
    La llena el supervisor; puede agregar todas las que necesite (Brayan, 21-12:
    «si hay más de 4 observaciones no se podría agregar»): las 4 primeras van
    en la tabla y las demás siguen en el anexo. Sin filas, no se agrega nada. */
export interface TrabajoAdicional {
  item: string
  dano: string
  prioridad: '' | 'Alta' | 'Media' | 'Baja'
  etiquetado: '' | 'S' | 'N'
  trabajo: string
  notificacion: string
}

export const trabajoVacio = (): TrabajoAdicional => ({ item: '', dano: '', prioridad: '', etiquetado: '', trabajo: '', notificacion: '' })

/** Una fila cuenta si tiene algo escrito en el ítem, el daño o el trabajo. */
export const trabajoConDatos = (t: TrabajoAdicional) => !!(t.item.trim() || t.dano.trim() || t.trabajo.trim())

function trabajoDe(x: unknown): TrabajoAdicional {
  const o = (x ?? {}) as Record<string, unknown>
  const txt = (k: string) => String(o[k] ?? '').trim()
  const pr = txt('prioridad'), et = txt('etiquetado')
  return {
    item: txt('item'), dano: txt('dano'), trabajo: txt('trabajo'), notificacion: txt('notificacion'),
    prioridad: pr === 'Alta' || pr === 'Media' || pr === 'Baja' ? pr : '',
    etiquetado: et === 'S' || et === 'N' ? et : '',
  }
}

export interface Verificacion {
  semana: string
  ot: string
  /** `rack-casillero de la pauta` → N° de notificación (aviso). */
  notificaciones: Record<string, string>
  trabajos: TrabajoAdicional[]
  verificadoPor: string
  verificadoEn: string
  /** Cerrada SIN pauta porque no se hizo (supervisor o Planificación). */
  anulada: boolean
  /** La reabrieron para corregir: los puntos se pueden cambiar y la pauta
      firmada antes ya no vale, hasta que el supervisor firme de nuevo. */
  reabierta: boolean
  reabiertaPor: string
  reabiertaEn: string
}

/** ¿La semana está cerrada? (verificada o anulada, y nadie la reabrió) */
export const estaCerrada = (v: Verificacion | null | undefined): v is Verificacion => !!v && !v.reabierta

const aVerificacion = (data: Record<string, unknown>): Verificacion => ({
  semana: String(data.semana ?? ''), ot: String(data.ot ?? ''), notificaciones: (data.notificaciones ?? {}) as Record<string, string>,
  trabajos: Array.isArray(data.trabajos) ? data.trabajos.map(trabajoDe).filter(trabajoConDatos) : [],
  verificadoPor: String(data.verificado_por ?? ''), verificadoEn: String(data.verificado_en ?? ''),
  anulada: !!data.anulada,
  reabierta: !!data.reabierta, reabiertaPor: String(data.reabierta_por ?? ''), reabiertaEn: String(data.reabierta_en ?? ''),
})

export async function traerVerificacion(semana: string): Promise<Verificacion | null> {
  const { data, error } = await supabase.from('fuga_verificaciones').select('*').eq('semana', semana).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? { ...aVerificacion(data), semana } : null
}

/** Las verificaciones de varias semanas (para saber cuáles quedaron sin cerrar). */
export async function traerVerificaciones(semanas: string[]): Promise<Map<string, Verificacion>> {
  const m = new Map<string, Verificacion>()
  if (semanas.length === 0) return m
  const { data, error } = await supabase.from('fuga_verificaciones').select('*').in('semana', semanas)
  if (error) throw new Error(error.message)
  for (const r of data ?? []) { const v = aVerificacion(r); if (semanas.includes(v.semana)) m.set(v.semana, v) }
  return m
}

/** Cierra SIN pauta una inspección que no se hizo (quedó a medias y no se va
    a terminar), para que no quede dando vuelta. Solo supervisor o Planificación. */
export async function anularInspeccion(semana: string, nombre: string): Promise<void> {
  const { error } = await supabase.from('fuga_verificaciones').upsert({
    semana, ot: '', notificaciones: {}, trabajos: [], anulada: true, reabierta: false,
    verificado_por: nombre.trim(), verificado_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

/** Vuelve a dejar editable una semana ya cerrada (Brayan, 22-12: «el punto está
    bloqueado, ahora no se puede hacer modificaciones»). Solo supervisor o
    Planificación. No borra nada: la OT, los avisos y el trabajo adicional
    quedan para la nueva firma. */
export async function reabrirInspeccion(semana: string, nombre: string): Promise<void> {
  const { data, error } = await supabase.from('fuga_verificaciones').update({
    reabierta: true, anulada: false, reabierta_por: nombre.trim(), reabierta_en: new Date().toISOString(),
  }).eq('semana', semana).select('semana')
  if (error) throw new Error(error.message)
  // sin permiso la base no da error: simplemente no cambia ninguna fila
  if (!data?.length) throw new Error('No se pudo reabrir: tu cuenta no tiene permiso de supervisor ni de Planificación.')
}

export async function verificar(
  semana: string, ot: string, notificaciones: Record<string, string>, nombre: string, firma: string,
  trabajos: TrabajoAdicional[] = [],
): Promise<void> {
  const { error: e1 } = await supabase.from('fuga_firmas').insert({
    id: uuid(), semana, rol: 'supervisor', puesto: 1, nombre: nombre.trim(), inicial: iniciales(nombre), firma,
  })
  if (e1) throw new Error(e1.message)
  const { error } = await supabase.from('fuga_verificaciones').upsert({
    semana, ot: ot.trim(), notificaciones, verificado_por: nombre.trim(), verificado_en: new Date().toISOString(),
    trabajos: trabajos.map(trabajoDe).filter(trabajoConDatos), anulada: false, reabierta: false,
  })
  if (error) throw new Error(error.message)
}

// --------------------------------------------------- la pauta en blanco

const ID_PAUTA = '10001171346'

export async function traerPlantilla(): Promise<Uint8Array | null> {
  const { data, error } = await supabase.from('fuga_plantillas').select('pdf_base64').eq('id', ID_PAUTA).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data?.pdf_base64) return null
  const bin = atob(String(data.pdf_base64))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

/** Planificación sube UNA vez el PDF en blanco de la pauta. No va dentro de
    la app publicada: es un documento controlado de BHP. */
export async function subirPlantilla(archivo: File, quien: string): Promise<void> {
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const { error } = await supabase.from('fuga_plantillas').upsert({
    id: ID_PAUTA, pdf_base64: btoa(bin), subido_por: quien, subido_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}
