// Dónde está cada casillero de la pauta BHP 10001171346 v2 (11 páginas A4).
// Sacado del PDF original con PyMuPDF (20-12-2026): [página, rack, ítem como
// viene impreso, y del borde superior del casillero en puntos desde arriba].
// Si BHP cambia la versión del documento, hay que volver a sacar este mapa.
export type CampoPauta = [pagina: number, rack: number, item: string, y: number]

export const CAMPOS_PAUTA: CampoPauta[] = [
  [0, 1, "Tapón", 501.2], [0, 1, "Canastillo", 537.7], [0, 1, "Piedmont", 574.2], [0, 1, "Sideport", 610.8],
  [0, 1, "Americana", 647.3], [0, 1, "Brazo", 683.8], [0, 1, "Tubing-Bushing", 720.3], [0, 1, "Manifold", 756.8],
  [1, 1, "Tapa", 108.2], [1, 1, "Flange", 144.8], [1, 1, "Piting Vasija", 181.3], [1, 1, "Venteo Alta", 217.7],
  [1, 1, "Venteo Baja", 254.3], [1, 1, "Tapon Manifold", 290.7], [1, 2, "Tapón", 327.3], [1, 2, "Canastillo", 363.8],
  [1, 2, "Piedmont", 400.3], [1, 2, "Sideport", 436.8], [1, 2, "Americana", 473.3], [1, 2, "Brazo", 509.9],
  [1, 2, "Tubing-Bushing", 546.4], [1, 2, "Manifold", 582.9], [1, 2, "Tapa", 619.3], [1, 2, "Flange", 655.8],
  [1, 2, "Piting Vasija", 692.4], [1, 2, "Venteo Alta", 728.9], [2, 2, "Venteo Baja", 108.2], [2, 2, "Tapon Manifold", 144.8],
  [2, 3, "Tapón", 181.3], [2, 3, "Canastillo", 217.7], [2, 3, "Piedmont", 254.3], [2, 3, "Sideport", 290.7],
  [2, 3, "Americana", 327.3], [2, 3, "Brazo", 363.8], [2, 3, "Tubing-Bushing", 400.3], [2, 3, "Manifold", 436.8],
  [2, 3, "Tapa", 473.3], [2, 3, "Flange", 509.9], [2, 3, "Piting Vasija", 546.4], [2, 3, "Venteo Alta", 582.9],
  [2, 3, "Venteo Baja", 619.3], [2, 3, "Tapon Manifold", 655.8], [2, 4, "Tapón", 692.4], [2, 4, "Canastillo", 728.9],
  [3, 4, "Piedmont", 108.2], [3, 4, "Sideport", 144.8], [3, 4, "Americana", 181.3], [3, 4, "Brazo", 217.7],
  [3, 4, "Tubing-Bushing", 254.3], [3, 4, "Manifold", 290.7], [3, 4, "Tapa", 327.3], [3, 4, "Flange", 363.8],
  [3, 4, "Piting Vasija", 400.3], [3, 4, "Venteo Alta", 436.8], [3, 4, "Venteo Baja", 473.3], [3, 4, "Tapon Manifold", 509.9],
  [3, 5, "Tapón", 546.4], [3, 5, "Canastillo", 582.9], [3, 5, "Piedmont", 619.3], [3, 5, "Sideport", 655.8],
  [3, 5, "Americana", 692.4], [3, 5, "Brazo", 728.9], [4, 5, "Tubing-Bushing", 108.2], [4, 5, "Manifold", 144.8],
  [4, 5, "Tapa", 181.3], [4, 5, "Flange", 217.7], [4, 5, "Piting Vasija", 254.3], [4, 5, "Venteo Alta", 290.7],
  [4, 5, "Venteo Baja", 327.3], [4, 5, "Tapon Manifold", 363.8], [4, 6, "Tapón", 400.3], [4, 6, "Canastillo", 436.8],
  [4, 6, "Piedmont", 473.3], [4, 6, "Sideport", 509.9], [4, 6, "Americana", 546.4], [4, 6, "Brazo", 582.9],
  [4, 6, "Tubing-Bushing", 619.3], [4, 6, "Manifold", 655.8], [4, 6, "Tapa", 692.4], [4, 6, "Flange", 728.9],
  [5, 6, "Piting Vasija", 108.2], [5, 6, "Venteo Alta", 144.8], [5, 6, "Venteo Baja", 181.3], [5, 6, "Tapon Manifold", 217.7],
  [5, 7, "Tapón", 254.3], [5, 7, "Canastillo", 290.7], [5, 7, "Piedmont", 327.3], [5, 7, "Sideport", 363.8],
  [5, 7, "Americana", 400.3], [5, 7, "Brazo", 436.8], [5, 7, "Tubing-Bushing", 473.3], [5, 7, "Manifold", 509.9],
  [5, 7, "Tapa", 546.4], [5, 7, "Flange", 582.9], [5, 7, "Piting Vasija", 619.3], [5, 7, "Venteo Alta", 655.8],
  [5, 7, "Venteo Baja", 692.4], [5, 7, "Tapon Manifold", 728.9], [6, 8, "Tapón", 108.2], [6, 8, "Canastillo", 144.8],
  [6, 8, "Piedmont", 181.3], [6, 8, "Sideport", 217.7], [6, 8, "Americana", 254.3], [6, 8, "Brazo", 290.7],
  [6, 8, "Tubing-Bushing", 327.3], [6, 8, "Manifold", 363.8], [6, 8, "Tapa", 400.3], [6, 8, "Flange", 436.8],
  [6, 8, "Piting Vasija", 473.3], [6, 8, "Venteo Alta", 509.9], [6, 8, "Venteo Baja", 546.4], [6, 8, "Tapon Manifold", 582.9],
  [6, 9, "Tapón", 619.3], [6, 9, "Canastillo", 655.8], [6, 9, "Piedmont", 692.4], [6, 9, "Sideport", 728.9],
  [7, 9, "Americana", 108.2], [7, 9, "Brazo", 144.8], [7, 9, "Tubing-Bushing", 181.3], [7, 9, "Manifold", 217.7],
  [7, 9, "Tapa", 254.3], [7, 9, "Flange", 290.7], [7, 9, "Piting Vasija", 327.3], [7, 9, "Venteo Alta", 363.8],
  [7, 9, "Venteo Baja", 400.3], [7, 9, "Tapon Manifold", 436.8], [7, 10, "Tapón", 473.3], [7, 10, "Canastillo", 509.9],
  [7, 10, "Piedmont", 546.4], [7, 10, "Sideport", 582.9], [7, 10, "Americana", 619.3], [7, 10, "Brazo", 655.8],
  [7, 10, "Tubing-Bushing", 692.4], [7, 10, "Manifold", 728.9], [8, 10, "Tapa", 108.2], [8, 10, "Flange", 144.8],
  [8, 10, "Piting Vasija", 181.3], [8, 10, "Venteo Alta", 217.7], [8, 10, "Venteo Baja", 254.3], [8, 10, "Tapon Manifold", 290.7],
  [8, 11, "Tapón", 327.3], [8, 11, "Canastillo", 363.8], [8, 11, "Piedmont", 400.3], [8, 11, "Sideport", 436.8],
  [8, 11, "Americana", 473.3], [8, 11, "Brazo", 509.9], [8, 11, "Tubing-Bushing", 546.4], [8, 11, "Manifold", 582.9],
  [8, 11, "Tapa", 619.3], [8, 11, "Flange", 655.8], [8, 11, "Piting Vasija", 692.4], [8, 11, "Venteo Alta", 728.9],
  [9, 11, "Venteo Baja", 108.2], [9, 11, "Tapon Manifold", 144.8], [9, 12, "Tapón", 181.3], [9, 12, "Canastillo", 217.7],
  [9, 12, "Piedmont", 254.3], [9, 12, "Sideport", 290.7], [9, 12, "Americana", 327.3], [9, 12, "Brazo", 363.8],
  [9, 12, "Tubing-Bushing", 400.3], [9, 12, "Manifold", 436.8], [9, 12, "Tapa", 473.3], [9, 12, "Flange", 509.9],
  [9, 12, "Piting Vasija", 546.4], [9, 12, "Venteo Alta", 582.9], [9, 12, "Venteo Baja", 619.3], [9, 12, "Tapon Manifold", 655.8],
]

/** Columnas de un casillero (x en puntos). La fila de arriba mide 18,3 y trae
    Notificación · TR · Inicial; la de abajo, Comentarios a todo el ancho. */
export const COL = { notif: [164.8, 392.8], tr: [393.1, 477.2], inicial: [477.5, 561.5], comentario: [164.8, 561.5] } as const
export const ALTO_FILA = 18.3

/** Tabla de firmas de la última página. */
export const FIRMAS = {
  pagina: 10,
  /** y superior de Mantenedor 1..4 y Supervisor; cada fila mide 21 */
  filas: [314.3, 335.2, 356.1, 377, 398],
  alto: 20.9,
  nombre: [118.5, 290], inicial: [292, 342], firma: [343.5, 475], fecha: [477, 561],
} as const

/** «TRABAJO ADICIONAL IDENTIFICADO» de la última página (medido con PyMuPDF,
    21-12-2026): 4 filas de 29,2 puntos. Lo que pase de 4 sigue en el anexo. */
export const TRABAJO_ADICIONAL = {
  pagina: 10,
  /** la banda gris del título, para avisar que sigue en el anexo */
  banda: { x: [400, 556], y: [90.6, 111.1] },
  filas: [155.3, 184.8, 214.2, 243.6],
  alto: 29.2,
  col: {
    item: [37.2, 136.8], dano: [137.1, 256.7], prioridad: [257.0, 311.7],
    etiquetado: [311.9, 360.8], trabajo: [361.0, 483.6], notificacion: [483.8, 561.5],
  },
} as const
