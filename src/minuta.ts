// La minuta de la semana: lo pendiente, lo que se está haciendo y lo cerrado.
//
// ⚠️ La semana de planificación **va de martes a lunes**, no es la semana
// corrida. Por eso todo se guarda contra el MARTES de inicio: el número de
// semana se calcula solo para mostrarlo.
import { supabase } from './supabase'
import { semanaISO } from './planSemana'
import { hoyISO } from './util'

export type EstadoMinuta = 'pendiente' | 'en_curso' | 'lista'

export const ESTADOS_MINUTA: { codigo: EstadoMinuta; nombre: string; corto: string }[] = [
  { codigo: 'pendiente', nombre: 'Pendiente', corto: '·' },
  { codigo: 'en_curso', nombre: 'En curso', corto: '→' },
  { codigo: 'lista', nombre: 'Lista', corto: '✓' },
]

export interface TareaMinuta {
  id: string
  inicio: string
  titulo: string
  estado: EstadoMinuta
  proyectoId: string | null
  nota: string
  orden: number
  vieneDe: string | null
  /** Para cuándo tiene que estar. */
  cierre: string | null
  /** A quién se le pidió o con quién se coordina. */
  correo: string
  /** Con padre = subtarea de esa tarea. */
  padreId: string | null
  /** 'observacion' = lo que se deja escrito para nuestra entrega de turno.
      Es una tarea más: tiene la misma ficha (archivos, subtareas, cierre). */
  tipo: 'tarea' | 'observacion'
}


/** El martes de la semana a la que pertenece una fecha (martes → lunes). */
export function martesDe(fecha: string): string {
  const d = new Date(fecha + 'T12:00:00')
  // 0 dom, 1 lun, 2 mar … : cuántos días hay que retroceder hasta el martes
  const atras = (d.getDay() + 5) % 7
  d.setDate(d.getDate() - atras)
  return d.toISOString().slice(0, 10)
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(fecha + 'T12:00:00')
  d.setDate(d.getDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** Los 7 días de la semana, de martes a lunes. */
export function diasDeLaSemana(inicio: string): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(inicio, i))
}

/** "Martes 22-09 → lunes 28-09 · W38". El formato va a mano y no con Intl:
    es-CL devuelve "22-9" aunque se le pida mes de dos dígitos. */
function diaMes(fecha: string): string {
  const [, m, d] = fecha.split('-')
  return `${d}-${m}`
}

export function rotuloSemana(inicio: string): string {
  return `Martes ${diaMes(inicio)} → lunes ${diaMes(sumarDias(inicio, 6))} · W${semanaISO(inicio)}`
}

export function esSemanaDeHoy(inicio: string): boolean {
  return inicio === martesDe(hoyISO())
}

// ------------------------------------------------------------------- base

function aTarea(r: Record<string, unknown>): TareaMinuta {
  return {
    id: String(r.id),
    inicio: String(r.inicio),
    titulo: String(r.titulo ?? ''),
    estado: (r.estado as EstadoMinuta) ?? 'pendiente',
    proyectoId: (r.proyecto_id as string | null) ?? null,
    nota: (r.nota as string | null) ?? '',
    orden: Number(r.orden ?? 0),
    vieneDe: (r.viene_de as string | null) ?? null,
    cierre: (r.cierre as string | null) ?? null,
    correo: (r.correo as string | null) ?? '',
    padreId: (r.padre_id as string | null) ?? null,
    tipo: (r.tipo as 'tarea' | 'observacion' | null) ?? 'tarea',
  }
}

export async function traerMinuta(inicio: string): Promise<TareaMinuta[]> {
  const { data, error } = await supabase.from('minuta_tareas')
    .select('*').eq('inicio', inicio).order('orden')
  if (error) throw new Error(error.message)
  return (data ?? []).map(aTarea)
}

/** Las semanas que ya tienen minuta, de la más nueva a la más vieja. */
export async function traerSemanas(): Promise<string[]> {
  const { data, error } = await supabase.from('minuta_tareas').select('inicio')
  if (error) throw new Error(error.message)
  return [...new Set((data ?? []).map((r) => String(r.inicio)))].sort().reverse()
}

/** Cambia SOLO los campos que se tocaron.
    ⚠️ Mandar la tarea entera hace que dos cambios casi juntos se pisen: al
    salir del texto de la información con una fecha recién puesta, el segundo
    guardado manda la copia vieja y borra la fecha. */
export async function cambiarCampos(
  id: string,
  cambio: Partial<Pick<TareaMinuta, 'titulo' | 'estado' | 'proyectoId' | 'nota' | 'cierre' | 'correo' | 'orden'>>,
  quien: string,
): Promise<void> {
  const fila: Record<string, unknown> = { actualizado_en: new Date().toISOString(), creado_por: quien }
  if (cambio.titulo !== undefined) fila.titulo = cambio.titulo
  if (cambio.estado !== undefined) fila.estado = cambio.estado
  if (cambio.proyectoId !== undefined) fila.proyecto_id = cambio.proyectoId
  if (cambio.nota !== undefined) fila.nota = cambio.nota
  if (cambio.cierre !== undefined) fila.cierre = cambio.cierre
  if (cambio.correo !== undefined) fila.correo = cambio.correo
  if (cambio.orden !== undefined) fila.orden = cambio.orden
  const { error } = await supabase.from('minuta_tareas').update(fila).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function guardarTarea(t: TareaMinuta, quien: string): Promise<void> {
  const { error } = await supabase.from('minuta_tareas').upsert({
    id: t.id, inicio: t.inicio, titulo: t.titulo, estado: t.estado,
    proyecto_id: t.proyectoId, nota: t.nota, orden: t.orden, viene_de: t.vieneDe,
    cierre: t.cierre, correo: t.correo, padre_id: t.padreId, tipo: t.tipo,
    creado_por: quien, actualizado_en: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

export async function borrarTarea(id: string): Promise<void> {
  const { error } = await supabase.from('minuta_tareas').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Trae a esta semana lo que quedó sin cerrar en la anterior. */
/** Cierra la semana: todo lo que NO quedó listo —con sus subtareas, su
    información y sus archivos— pasa a la semana siguiente, para el contraturno.
    Se MUEVE, no se copia: así no se pierden las subtareas ni los archivos, que
    cuelgan del id de la tarea. Lo que quedó listo se queda en su semana.
    Devuelve cuántas actividades pasaron. */
export async function cerrarSemana(inicio: string, quien: string): Promise<number> {
  const siguiente = sumarDias(inicio, 7)
  const [estas, esas] = await Promise.all([traerMinuta(inicio), traerMinuta(siguiente)])
  const abiertas = estas.filter((t) => !t.padreId && t.estado !== 'lista')
  let orden = esas.filter((t) => !t.padreId).length
  for (const t of abiertas) {
    orden += 1
    const { error } = await supabase.from('minuta_tareas').update({
      inicio: siguiente, orden, viene_de: inicio,
      creado_por: quien, actualizado_en: new Date().toISOString(),
    }).eq('id', t.id)
    if (error) throw new Error(error.message)
    // sus subtareas se van con ella, listas o no: son parte de la misma tarea
    const { error: e2 } = await supabase.from('minuta_tareas')
      .update({ inicio: siguiente }).eq('padre_id', t.id)
    if (e2) throw new Error(e2.message)
  }
  return abiertas.length
}

/** Pasa TODO lo de una actividad a otra: subtareas, archivos y la información.
    Se usa cuando la misma actividad quedó repetida en dos semanas: se junta en
    la de destino y la otra se borra, ya vacía. */
async function juntarEn(origen: TareaMinuta, destino: TareaMinuta, quien: string): Promise<void> {
  const { error: e1 } = await supabase.from('minuta_tareas')
    .update({ padre_id: destino.id, inicio: destino.inicio }).eq('padre_id', origen.id)
  if (e1) throw new Error(e1.message)
  const { error: e2 } = await supabase.from('adjuntos')
    .update({ objeto_id: destino.id }).eq('ambito', 'minuta').eq('objeto_id', origen.id)
  if (e2) throw new Error(e2.message)
  // la información no se pisa: si la vieja dice algo que la nueva no, se suma
  // DEBAJO (lo más nuevo arriba; la base exige que lo ya escrito siga entero)
  const vieja = origen.nota.trim()
  const nueva = destino.nota
  if (vieja && !nueva.includes(vieja)) {
    await cambiarCampos(destino.id, { nota: nueva.trim() ? `${nueva}

${vieja}` : vieja }, quien)
  }
  if (!destino.cierre && origen.cierre) await cambiarCampos(destino.id, { cierre: origen.cierre }, quien)
  if (!destino.correo && origen.correo) await cambiarCampos(destino.id, { correo: origen.correo }, quien)
  await borrarTarea(origen.id)
}

/** «Traer lo que quedó abierto la semana pasada».
 *
 * 🔴 25-11-2026: antes esto COPIABA la actividad con un id nuevo y dejaba la
 * original abierta en la semana anterior. Las subtareas y los archivos cuelgan
 * del id, así que se quedaban atrás, y el mismo compromiso aparecía abierto en
 * cada semana (uno llegó a estar 8 veces). Ahora se MUEVE, igual que «Cerrar la
 * semana»: la actividad es una sola y viaja con todo lo suyo.
 * Si en esta semana ya hay una con el mismo nombre, se juntan en la de acá. */
export async function arrastrarPendientes(inicio: string, quien: string): Promise<number> {
  const anterior = sumarDias(inicio, -7)
  const [previas, actuales] = await Promise.all([traerMinuta(anterior), traerMinuta(inicio)])
  const quedaron = previas.filter((t) => t.estado !== 'lista' && !t.padreId)
  const madres = actuales.filter((t) => !t.padreId)
  const porTitulo = new Map(madres.map((t) => [t.titulo.trim().toLowerCase(), t]))
  let orden = madres.length
  for (const t of quedaron) {
    const ya = porTitulo.get(t.titulo.trim().toLowerCase())
    if (ya) { await juntarEn(t, ya, quien); continue }
    orden += 1
    const { error } = await supabase.from('minuta_tareas').update({
      inicio, orden, viene_de: anterior, creado_por: quien, actualizado_en: new Date().toISOString(),
    }).eq('id', t.id)
    if (error) throw new Error(error.message)
    // sus subtareas se van con ella, listas o no: son parte de la misma tarea
    const { error: e2 } = await supabase.from('minuta_tareas').update({ inicio }).eq('padre_id', t.id)
    if (e2) throw new Error(e2.message)
    // si la semana pasada venía repetida, la segunda se junta en esta
    porTitulo.set(t.titulo.trim().toLowerCase(), { ...t, inicio, orden })
  }
  return quedaron.length
}

export function resumir(tareas: TareaMinuta[]): Record<EstadoMinuta, number> {
  const r: Record<EstadoMinuta, number> = { pendiente: 0, en_curso: 0, lista: 0 }
  for (const t of tareas) r[t.estado] += 1
  return r
}

