// Catálogo del outage de un rack EWS: qué actividades hay, en qué orden van y
// con qué diagrama se marca cada una. Es el mismo para todos los racks de EWS
// (se levantó con el Rack 12 y el Rack 3 lo reusa tal cual, confirmado por
// Brayan el 22-09-2026); los racks van en `rackOutage.ts`.
//
// Fuente: hojas manuscritas de Brayan (29-07-2026) + planos de Planificación.
// El orden del array ES el orden de ejecución. Las marcadas `libre: true` se
// pueden hacer en cualquier momento sin frenar la secuencia.
import { TOTAL_VASIJAS, ordenSemiRacks } from './rackLayout'
import { MEMBRANAS_POR_VASIJA } from './membranas'
import type { DatosManifold, LadoRack } from './types'
import { ARQUETIPOS, ARQUETIPO_DE, type FilaTubing } from './manifoldDetalle'
import { ACTIVIDADES_P0 } from './actividadesP0'
import { esP0 } from './rackOutage'

export type TipoDiagrama =
  | 'oval'       // control de ovalamiento de sideport (2 por vasija)
  | 'manifold'   // los 40 manifolds (10 filas × 4)
  | 'tapa'       // plano de 295 con seguros y pernos
  | 'simple'     // plano de 295, se marca hecho / no hecho
  | 'fugas'      // plano de 295 marcando el componente que filtra
  | 'venteo'     // los 6 venteos del rack
  | 'malla'      // Rack 4 P0: las 4 mallas de protección de cada lado

// --- pruebas de presión: dónde puede aparecer una fuga ---
export type ComponentePrueba =
  | 'tapon' | 'tapa' | 'interconector' | 'venteo' | 'manifold' | 'stubend' | 'tubing'

export interface ComponentePruebaDef {
  codigo: ComponentePrueba
  nombre: string
  /** 'vasija' = hay uno por vasija · 'rack' = son piezas sueltas del rack. */
  donde: 'vasija' | 'rack'
  /** Lados donde existe la pieza. El manifold y su tubing solo van en descarga. */
  lados: LadoRack[]
  detalle: string
}

const AMBOS: LadoRack[] = ['alimentacion', 'descarga']

export const COMPONENTES_PRUEBA: ComponentePruebaDef[] = [
  { codigo: 'tapon', nombre: 'Tapón', donde: 'vasija', lados: AMBOS, detalle: 'Al centro de la tapa' },
  { codigo: 'tapa', nombre: 'Tapa', donde: 'vasija', lados: AMBOS, detalle: 'O-ring o sello de la tapa' },
  { codigo: 'interconector', nombre: 'Interconector', donde: 'vasija', lados: AMBOS, detalle: 'Unión entre membranas' },
  { codigo: 'venteo', nombre: 'Venteo', donde: 'rack', lados: AMBOS, detalle: 'Venteos del semi rack' },
  { codigo: 'manifold', nombre: 'Manifold', donde: 'vasija', lados: ['descarga'], detalle: 'Barra PVC o su brazo' },
  { codigo: 'stubend', nombre: 'Stub end', donde: 'vasija', lados: ['descarga'], detalle: 'Unión a la vasija' },
  { codigo: 'tubing', nombre: 'Tubing', donde: 'vasija', lados: ['descarga'], detalle: 'La manguerita del brazo' },
]

/** La de baja revisa lo básico; la de alta suma el manifold ya instalado. */
const EN_BAJA: ComponentePrueba[] = ['tapon', 'tapa', 'interconector', 'venteo']

export function componentesDe(
  actividad: string, lado: LadoRack, donde: 'vasija' | 'rack',
): ComponentePruebaDef[] {
  return COMPONENTES_PRUEBA.filter(
    (c) => (actividad === 'prueba_alta' || EN_BAJA.includes(c.codigo))
      && c.lados.includes(lado) && c.donde === donde,
  )
}

/** Venteos de un lado, en el orden de lectura de ese lado (en descarga, B antes que A). */
export function venteosDe(lado: LadoRack): Venteo[] {
  const orden = ordenSemiRacks(lado === 'descarga')
  return VENTEOS.filter((v) => v.lado === lado)
    .sort((a, b) => orden.indexOf(a.semiRack) - orden.indexOf(b.semiRack))
}

/** Piezas que se marcan una por una dentro de un manifold. */
export type ParteManifold = 'stubend' | 'manifold' | 'brazo' | 'tubing'

export const NOMBRE_PARTE: Record<ParteManifold, string> = {
  stubend: 'Stub end',
  manifold: 'Manifold',
  brazo: 'Brazo',
  tubing: 'Tubing',
}

/** Piezas del manifold que pueden filtrar en el levantamiento de fuga.
    Acá sí entra el brazo: en el outage no se registra, pero filtrar puede. */
export const PARTES_FUGA: ParteManifold[] = ['manifold', 'stubend', 'brazo', 'tubing']

/** Actividad y lado con que se guardan las fugas de manifold en `avance_item`.
    El rack va en su columna desde la migración 7. */
export const FUGA_MANIFOLD = 'fuga_manifold'

export interface Actividad {
  id: string
  nombre: string
  tipo: TipoDiagrama
  /** Lados sobre los que se ejecuta. */
  lados: LadoRack[]
  /** Sub-pasos dentro de la actividad, en orden. */
  pasos?: string[]
  /** Piezas del manifold que lleva esta actividad. Con `partes`, tocar un
      manifold abre su detalle en vez de marcarlo entero de una. */
  partes?: ParteManifold[]
  /** true = la actividad SACA la pieza. Lo marcado no se pinta verde sino
      plomo: verde dice "está puesto", y algo retirado justamente ya no está. */
  retira?: boolean
  /** true = cada vasija lleva sus 7 membranas con la serie escaneada, así que
      tocarla abre el detalle en vez de marcarla entera. No se escribe a mano:
      lo pone `actividadesDe` en los racks de `escaneoEnRacks`. */
  membranas?: boolean
  /** Racks donde el carguío se hace escaneando las 7 membranas. En el resto se
      marca la vasija cargada y nada más. */
  escaneoEnRacks?: number[]
  /** true = no forma parte de la cadena secuencial. */
  libre?: boolean
  /** true = es del rack completo, el lado no aplica (ej. las membranas). */
  sinLado?: boolean
  /** Racks donde aplica. Sin esto, va en todos. */
  racks?: number[]
  nota?: string
}

export const MANIFOLDS_POR_LADO = 40

/** Las actividades que van en el outage de ese rack. */
export function actividadesDe(rack: number): Actividad[] {
  // el Rack 4 de Planta 0 tiene su propio catálogo (`actividadesP0.ts`)
  if (esP0(rack)) return ACTIVIDADES_P0
  return ACTIVIDADES
    .filter((a) => !a.racks || a.racks.includes(rack))
    .map((a) => (a.escaneoEnRacks?.includes(rack) ? conEscaneo(a) : a))
}

/** El carguío con escáner: cada vasija abre sus 7 posiciones. */
function conEscaneo(a: Actividad): Actividad {
  return {
    ...a,
    membranas: true,
    pasos: ['Escanear de la posición 7 a la 1'],
    nota: 'Cada vasija lleva 7 membranas: 4 C6 al fondo y 3 C5 hacia el lado mar. Se escanean de la 7 a la 1.',
  }
}

export const ACTIVIDADES: Actividad[] = [
  {
    id: 'retiro_tapas_alim',
    nombre: 'Retiro de tapas · alimentación',
    tipo: 'tapa',
    lados: ['alimentacion'],
  },
  {
    id: 'codificacion',
    nombre: 'Codificación de manifold y tubing',
    tipo: 'manifold',
    lados: ['descarga'],
    pasos: ['Codificar manifold', 'Codificar stub end', 'Codificar tubing'],
    // El stub end se codifica igual que el resto: si no queda marcado, la pieza
    // vuelve sin saber a qué vasija iba (corrección de Brayan, 11-08).
    partes: ['manifold', 'stubend', 'tubing'],
    nota: 'Después de retirar las tapas de alimentación y antes de desarmar.',
  },
  {
    id: 'retiro_manifold',
    nombre: 'Retiro de manifold',
    tipo: 'manifold',
    lados: ['descarga'],
    // Al retirar solo se lleva la cuenta de los stub end: el manifold sale
    // entero y el tubing se cambia, así que lo que hay que dejar registrado es
    // que ningún stub end se quedó atrás.
    partes: ['stubend'],
    retira: true,
    nota: 'Se marca el stub end de cada vasija: el manifold queda retirado cuando están todos.',
  },
  {
    id: 'retiro_tapas_desc',
    nombre: 'Retiro de tapas · descarga',
    tipo: 'tapa',
    lados: ['descarga'],
    nota: 'Va después de retirar el manifold.',
  },
  {
    id: 'ovalamiento_sideport',
    nombre: 'Inspección interior Sideport',
    tipo: 'oval',
    lados: ['alimentacion', 'descarga'],
    libre: true,
    racks: [3, 6, 8],
    nota: 'Cada vasija tiene su sideport norte y su sur, en los dos lados. Se anota cómo está cada una, con su foto.',
  },
  {
    id: 'retiro_membrana',
    sinLado: true,
    nombre: 'Retiro de membrana',
    tipo: 'simple',
    lados: ['alimentacion'],
  },
  {
    id: 'limpieza_interior',
    nombre: 'Limpieza de vasija interior',
    tipo: 'simple',
    lados: ['alimentacion', 'descarga'],
  },
  {
    id: 'instalacion_tapas_desc',
    nombre: 'Instalación de tapas · descarga',
    tipo: 'tapa',
    lados: ['descarga'],
  },
  {
    id: 'carguio_membrana',
    sinLado: true,
    nombre: 'Carguío de membrana',
    tipo: 'simple',
    lados: ['alimentacion'],
    // 28-09-2026: en el Rack 3 las series se escanearon con la app de Axel
    // (escaner-membranas.pages.dev); el 18-10 sus 2.023 series se trajeron de la
    // base de Axel (sql/32), así que el Rack 3 se ve vasija por vasija.
    // 20-10-2026, Brayan: en el Rack 6 se saca el escaneo; solo se marcan las
    // vasijas cargadas y las aisladas (el escáner queda en el código: para
    // volverlo a un rack basta con sumarlo acá).
    escaneoEnRacks: [3],
    nota: 'Se marca la vasija cuando quedó cargada.',
  },
  {
    id: 'instalacion_tapas_alim',
    nombre: 'Instalación de tapas · alimentación',
    tipo: 'tapa',
    lados: ['alimentacion'],
    pasos: ['Graduación de shim (mm)', 'Instalación de tapa'],
    nota: 'Lleva tapón al centro y se anota el shim en milímetros.',
  },
  {
    id: 'cambio_venteo',
    nombre: 'Cambio de venteo de baja y alta',
    tipo: 'venteo',
    lados: ['alimentacion', 'descarga'],
    libre: true,
    nota: 'Se puede hacer en cualquier momento.',
  },
  {
    id: 'prueba_baja',
    nombre: 'Prueba de baja',
    tipo: 'fugas',
    lados: ['alimentacion', 'descarga'],
    nota: 'Fugas: tapón, tapa, interconector de membrana y venteo.',
  },
  {
    id: 'limpieza_exterior',
    nombre: 'Limpieza exterior de vasijas',
    tipo: 'simple',
    lados: ['alimentacion', 'descarga'],
  },
  {
    id: 'instalacion_manifold',
    nombre: 'Instalación de manifold',
    tipo: 'manifold',
    lados: ['descarga'],
    pasos: ['Stub end', 'Manifold completo', 'Tubing en cada brazo'],
    partes: ['stubend', 'manifold', 'tubing'],
    nota: 'En ese orden. El tubing es la manguerita del extremo del brazo.',
  },
  {
    id: 'prueba_alta',
    nombre: 'Prueba de alta',
    tipo: 'fugas',
    lados: ['alimentacion', 'descarga'],
    nota: 'Como la de baja, más manifold, stub end, tubing y venteo.',
  },
]

// Sacadas el 11-08-2026 por decisión de Brayan: "Chequeo general" (era control
// de calidad de americanas y manguera, libre) y "Entrega de rack" (retiro de
// membranas y house keeping). Ninguna tenía avance guardado. La prueba de alta
// cierra la secuencia.

/** Cuántos ítems tiene una actividad (para calcular su avance). Las vasijas
    aisladas (del carguío en adelante, ver `aisladas.ts`) salen del total. */
export function itemsDe(a: Actividad, aisladas = 0, totalVasijas = TOTAL_VASIJAS): number {
  // las mallas del Rack 4 P0: 4 por lado
  if (a.tipo === 'malla') return 4 * a.lados.length
  const vasijas = totalVasijas - aisladas
  // el ovalamiento se mide en sideport: 2 por vasija en cada lado
  if (a.tipo === 'oval') return a.lados.length * totalVasijas * 2
  // el carguío se mide en membranas y no en vasijas: son 7 por vasija y cada
  // una es trabajo que se registra por separado
  if (a.membranas) return vasijas * MEMBRANAS_POR_VASIJA
  if (a.tipo === 'venteo') return VENTEOS.filter((v) => a.lados.includes(v.lado)).length
  // la prueba revisa las vasijas del lado más los venteos de ese lado
  if (a.tipo === 'fugas') {
    // el Rack 4 P0 no tiene venteos
    return a.lados.reduce((n, l) => n + vasijas + (a.id.startsWith('p0_') ? 0 : venteosDe(l).length), 0)
  }
  // con piezas, el ítem es la pieza y no el manifold: instalar los 295 stub end
  // es trabajo real y tiene que verse en la barra
  if (a.partes) {
    const porVasija = a.partes.filter((p) => p !== 'manifold').length
    return a.lados.length * (piezasPorLado(a.partes) - aisladas * porVasija)
  }
  const porLado = a.tipo === 'manifold' ? MANIFOLDS_POR_LADO : vasijas
  return porLado * a.lados.length
}

/** Piezas que suman los 40 manifolds de un lado para estas partes. */
export function piezasPorLado(partes: ParteManifold[]): number {
  return MANIFOLDS.reduce((n, m) => n + resumirManifold(m.id, partes, {}).total, 0)
}

/** Diagramas ya construidos. El resto se muestra pero todavía no se puede abrir. */
// 'fugas' NO se enlaza al módulo de fugas existente: ese es del rack completo
// y marca otros componentes. Las pruebas de baja y alta llevan diagrama propio.
export const TIPOS_LISTOS: TipoDiagrama[] = ['tapa', 'venteo', 'simple', 'manifold', 'fugas', 'oval', 'malla']

// --- los 6 venteos del rack ---
// 2 en alimentación (uno por semi rack, al medio), 2 en descarga, y 2 más
// de baja presión también en descarga (uno por semi rack).
export interface Venteo {
  id: string
  lado: LadoRack
  semiRack: 'A' | 'B'
  presion: 'alta' | 'baja'
}

export const VENTEOS: Venteo[] = [
  { id: 'alim-A-alta', lado: 'alimentacion', semiRack: 'A', presion: 'alta' },
  { id: 'alim-B-alta', lado: 'alimentacion', semiRack: 'B', presion: 'alta' },
  { id: 'desc-A-alta', lado: 'descarga', semiRack: 'A', presion: 'alta' },
  { id: 'desc-B-alta', lado: 'descarga', semiRack: 'B', presion: 'alta' },
  { id: 'desc-A-baja', lado: 'descarga', semiRack: 'A', presion: 'baja' },
  { id: 'desc-B-baja', lado: 'descarga', semiRack: 'B', presion: 'baja' },
]

/** Actividad bloqueada: falta terminar alguna secuencial anterior. */
export function estaBloqueada(i: number, avance: (id: string) => number, lista: Actividad[] = ACTIVIDADES): boolean {
  const a = lista[i]
  if (!a || a.libre) return false
  return lista.slice(0, i).some((prev) => !prev.libre && avance(prev.id) < 100)
}

// --- layout de los 40 manifolds ---
// 10 filas (cada manifold cubre dos filas de vasijas) × 4 columnas.
// Las columnas 1 y 4 van en los extremos; 2 y 3 al centro, pegadas al hueco.
// Verificado contra "Manifold pvc lado descarga enumerados.pdf".
export const FILAS_MANIFOLD = ['A', 'BC', 'DE', 'FG', 'HI', 'JK', 'LM', 'NO', 'PQ', 'RS'] as const

export interface CeldaManifold { fila: string; col: number; id: string }

export const MANIFOLDS: CeldaManifold[] = FILAS_MANIFOLD.flatMap((f) =>
  [1, 2, 3, 4].map((c) => ({ fila: f, col: c, id: `${f}${c}` })),
)

// --- geometría del plano real de manifolds ---
// El diagrama que se muestra en la app ES el plano de Planificación
// ("Manifold pvc lado descarga enumerados.pdf") recortado a x 55-715, y 55-712,
// que es el recorte donde entran las 40 etiquetas completas.
// Sobre esa imagen van las zonas tocables, una por manifold.
export const PLANO_MF = { ancho: 660, alto: 657 }

/** y del centro de cada fila, ya trasladada al recorte. */
const Y_FILA: Record<string, number> = {
  A: 75, BC: 118, DE: 174, FG: 227, HI: 280, JK: 347, LM: 401, NO: 454, PQ: 512, RS: 564,
}

// Las dos columnas verdes del plano están en x 217-237 y 533-552 (originales).
// Cada barra va entre el borde del dibujo y su columna verde.
const X_COL: Record<number, [number, number]> = {
  1: [37, 162],   // 92-217 en el PDF (borde izq → columna verde B)
  2: [182, 303],  // 237-358 (columna verde B → centro)
  3: [350, 478],  // 405-533 (centro → columna verde A)
  4: [497, 627],  // 552-682 (columna verde A → borde der)
}

/**
 * A qué vasija le corresponde cada pieza del manifold.
 *
 * El plano de manifolds es LADO DESCARGA: de izquierda a derecha corren las
 * posiciones 1-16 y la vasija de la posición p es la columna 17-p (por eso el
 * Semi Rack B queda a la izquierda, igual que en el plano de tapas espejado).
 * Cada manifold cubre 4 posiciones y, si su fila son dos letras, la de arriba
 * es la primera. Verificado contra el PDF: los 295 stub end, los 295 brazos y
 * los 295 tubing caen exactamente sobre las 295 vasijas del rack.
 */
export function vasijaDeParte(manifold: string, brazo: number, fila: FilaTubing): string {
  const letras = manifold.slice(0, -1)
  const col = Number(manifold.slice(-1))
  const columna = 17 - ((col - 1) * 4 + brazo + 1)
  const letra = letras.length === 1 ? letras : fila === 'arriba' ? letras[0] : letras[1]
  return `${letra}${columna}`
}

export interface VasijaDeManifold { vasija: string; brazo: number; fila: FilaTubing }

/** Las vasijas que cuelgan de un manifold, leídas como el plano: brazo por
    brazo de izquierda a derecha y, dentro de cada uno, la de arriba primero. */
export function vasijasDeManifold(manifold: string): VasijaDeManifold[] {
  return ARQUETIPOS[ARQUETIPO_DE[manifold]].tubing
    .map((z) => ({ vasija: vasijaDeParte(manifold, z.brazo, z.fila), brazo: z.brazo, fila: z.fila }))
    .sort((a, b) => a.brazo - b.brazo || (a.fila === 'arriba' ? -1 : 1))
}

export interface ResumenManifold { total: number; hechas: number; completo: boolean }

/** Cuántas piezas lleva el manifold en esta actividad y cuántas van puestas. */
export function resumirManifold(
  manifold: string, partes: ParteManifold[], datos: DatosManifold,
  /** Vasijas aisladas: no llevan stub end ni tubing, así que no cuentan. */
  aisladas: ReadonlySet<string> = new Set(),
): ResumenManifold {
  const vasijas = vasijasDeManifold(manifold).map((v) => v.vasija).filter((v) => !aisladas.has(v))
  let total = 0, hechas = 0
  for (const parte of partes) {
    if (parte === 'manifold') {
      total += 1
      if (datos.manifold) hechas += 1
      continue
    }
    // se cruza contra las vasijas reales: así un dato viejo no infla el avance
    total += vasijas.length
    hechas += vasijas.filter((v) => datos[parte]?.includes(v)).length
  }
  return { total, hechas, completo: total > 0 && hechas === total }
}

export interface ZonaManifold { id: string; x: number; y: number; w: number; h: number }

export const ZONAS_MANIFOLD: ZonaManifold[] = MANIFOLDS.map((m) => {
  const [x0, x1] = X_COL[m.col]
  const yc = Y_FILA[m.fila]
  return { id: m.id, x: x0, y: yc - 19, w: x1 - x0, h: 38 }
})
