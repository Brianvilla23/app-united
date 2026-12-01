// Salas eléctricas (EWS y PO): cada sala con sus trabajos —pendientes y
// realizados—, las fotos y los materiales que hacen falta.
// Brayan, 30-11-2026. Parte con su planilla «Trabajos salas electricas EWS - PO».
// Tablas en sql/34_salas_electricas.sql; solo editores de planificación.
import { supabase } from './supabase'

export interface Sala {
  id: string
  nombre: string
  nota: string
  orden: number
  activa: boolean
}

export type EstadoTrabajo = 'pendiente' | 'realizado'

export interface TrabajoSala {
  id: string
  salaId: string
  /** Puerta, tablero o equipo donde se hace. */
  puerta: string
  trabajo: string
  estado: EstadoTrabajo
  /** id del material → cantidad. */
  materiales: Record<string, number>
  nota: string
  orden: number
}

export interface Material {
  id: string
  nombre: string
  unidad: string
  stock: number
  enSercabol: number
  comentario: string
  orden: number
}

// ------------------------------------------------------------------ salas

export async function traerSalas(): Promise<Sala[]> {
  const { data, error } = await supabase.from('salas_electricas').select('*').order('orden')
  if (error) throw new Error(error.message)
  return (data ?? []).map((r) => ({
    id: String(r.id), nombre: String(r.nombre ?? ''), nota: String(r.nota ?? ''),
    orden: Number(r.orden ?? 100), activa: r.activa !== false,
  }))
}

export async function guardarSala(s: Sala, quien: string): Promise<void> {
  const { error } = await supabase.from('salas_electricas').upsert({
    id: s.id, nombre: s.nombre, nota: s.nota, orden: s.orden, activa: s.activa,
    creado_por: quien, actualizado_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

// --------------------------------------------------------------- trabajos

function aTrabajo(r: Record<string, unknown>): TrabajoSala {
  const m = (r.materiales && typeof r.materiales === 'object') ? r.materiales as Record<string, unknown> : {}
  const materiales: Record<string, number> = {}
  for (const [k, v] of Object.entries(m)) if (Number(v) > 0) materiales[k] = Number(v)
  return {
    id: String(r.id), salaId: String(r.sala_id), puerta: String(r.puerta ?? ''),
    trabajo: String(r.trabajo ?? ''), estado: r.estado === 'realizado' ? 'realizado' : 'pendiente',
    materiales, nota: String(r.nota ?? ''), orden: Number(r.orden ?? 100),
  }
}

/** Todos los trabajos (de todas las salas): son pocos y así el inicio suma los materiales. */
export async function traerTrabajos(): Promise<TrabajoSala[]> {
  const { data, error } = await supabase.from('sala_trabajos').select('*').order('orden')
  if (error) throw new Error(error.message)
  return (data ?? []).map(aTrabajo)
}

export async function guardarTrabajo(t: TrabajoSala, quien: string): Promise<void> {
  const { error } = await supabase.from('sala_trabajos').upsert({
    id: t.id, sala_id: t.salaId, puerta: t.puerta, trabajo: t.trabajo, estado: t.estado,
    materiales: t.materiales, nota: t.nota, orden: t.orden,
    creado_por: quien, actualizado_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

export async function borrarTrabajo(id: string): Promise<void> {
  const { error } = await supabase.from('sala_trabajos').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// -------------------------------------------------------------- materiales

export async function traerMateriales(): Promise<Material[]> {
  const { data, error } = await supabase.from('sala_materiales').select('*').order('orden')
  if (error) throw new Error(error.message)
  return (data ?? []).map((r) => ({
    id: String(r.id), nombre: String(r.nombre ?? ''), unidad: String(r.unidad ?? 'un'),
    stock: Number(r.stock ?? 0), enSercabol: Number(r.en_sercabol ?? 0),
    comentario: String(r.comentario ?? ''), orden: Number(r.orden ?? 100),
  }))
}

export async function guardarMaterial(m: Material): Promise<void> {
  const { error } = await supabase.from('sala_materiales').upsert({
    id: m.id, nombre: m.nombre, unidad: m.unidad, stock: m.stock, en_sercabol: m.enSercabol,
    comentario: m.comentario, orden: m.orden, actualizado_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

/** Lo que piden los trabajos PENDIENTES, sumado por material. */
export function requeridos(trabajos: TrabajoSala[]): Record<string, number> {
  const suma: Record<string, number> = {}
  for (const t of trabajos) {
    if (t.estado !== 'pendiente') continue
    for (const [k, v] of Object.entries(t.materiales)) suma[k] = (suma[k] ?? 0) + v
  }
  return suma
}

/** Planilla con el balance y los trabajos de todas las salas. */
export async function bajarExcelSalas(salas: Sala[], trabajos: TrabajoSala[], materiales: Material[]): Promise<void> {
  const mod = await import('exceljs')
  const ExcelJS = (mod as unknown as { default?: typeof import('exceljs') }).default ?? mod
  const wb = new ExcelJS.Workbook()
  const negrita = { bold: true }

  const hb = wb.addWorksheet('Balance materiales')
  hb.addRow(['Material', 'Unidad', 'Requerido (pendientes)', 'Stock', 'En Sercabol', 'Falta pedir', 'Comentario']).font = negrita
  const req = requeridos(trabajos)
  for (const m of materiales) {
    const r = req[m.id] ?? 0
    hb.addRow([m.nombre, m.unidad, r, m.stock, m.enSercabol, Math.max(0, r - m.stock - m.enSercabol), m.comentario])
  }
  hb.columns.forEach((c, i) => { c.width = i === 0 ? 26 : i === 6 ? 50 : 14 })

  const ht = wb.addWorksheet('Trabajos por sala')
  ht.addRow(['Sala', 'Puerta / equipo', 'Estado', 'Trabajo', ...materiales.map((m) => m.nombre), 'Nota']).font = negrita
  for (const s of salas) {
    for (const t of trabajos.filter((x) => x.salaId === s.id)) {
      ht.addRow([s.nombre, t.puerta, t.estado === 'realizado' ? 'Realizado' : 'Pendiente', t.trabajo,
        ...materiales.map((m) => t.materiales[m.id] ?? ''), t.nota])
    }
  }
  ht.columns.forEach((c, i) => { c.width = i === 3 ? 55 : i < 3 ? 20 : 14 })

  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `Salas electricas ${new Date().toLocaleDateString('es-CL').replace(/\//g, '-')}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
