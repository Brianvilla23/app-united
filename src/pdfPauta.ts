// La pauta BHP con la información cargada. La pauta NO se toca (Brayan,
// 20-12): se abre el PDF original y solo se escribe dentro de sus casilleros
// —comentarios, TR, inicial, notificación— y en la tabla de firmas.
// Lo que no cabe en un casillero sigue en un anexo al final.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { ALTO_FILA, CAMPOS_PAUTA, COL, FIRMAS } from './pautaCampos'
import { ANEXO_MANGUERA, ITEMS, flangeDe, itemDe, type Firma, type Hallazgo, type Verificacion } from './fugasInsp'

// Lo que carga la app va en NEGRITA y NEGRO (Brayan, 20-12)
const NEGRO = rgb(0, 0, 0)

/** Helvetica del PDF es WinAnsi: se sacan los caracteres que no tiene. */
const limpio = (s: string) => s.replace(/[^\x20-\x7E\xA1-\xFF]/g, '')

const ordenUbic = (u: string) => {
  const m = /^([A-Z]+)(\d+)$/.exec(u)
  return m ? m[1].padEnd(3, ' ') + m[2].padStart(3, '0') : 'zz' + u
}

/** «ALIM: K3 (N), R5 (N/S) | DESC: L10» para un casillero. */
export function textoCasillero(hs: Hallazgo[]): string {
  const partes: string[] = []
  for (const [sector, rotulo] of [['alimentacion', 'ALIM'], ['descarga', 'DESC']] as const) {
    const porUbic = new Map<string, { lados: Set<string>; extra: Set<string> }>()
    for (const h of hs.filter((x) => x.sector === sector)) {
      const e = porUbic.get(h.ubicacion) ?? { lados: new Set<string>(), extra: new Set<string>() }
      if (h.lado) e.lados.add(h.lado)
      porUbic.set(h.ubicacion, e)
    }
    if (porUbic.size === 0) continue
    const lista = [...porUbic.entries()].sort((a, b) => ordenUbic(a[0]).localeCompare(ordenUbic(b[0]))).map(([u, e]) => {
      const lados = e.lados.size ? ` (${['N', 'S'].filter((l) => e.lados.has(l)).join('/')})` : ''
      const extra = e.extra.size ? ` ${[...e.extra].join(' ')}` : ''
      return nombreUbic(u) + lados + extra
    })
    partes.push(`${rotulo}: ${lista.join(', ')}`)
  }
  return partes.join(' | ')
}

function nombreUbic(u: string): string {
  if (u === 'FLANGE') return 'flange'
  const f = flangeDe(u)
  if (f) return `semi rack ${f.semiRack} ${f.pos}`
  const v = /^(alim|desc)-([AB])-(alta|baja)$/.exec(u)
  return v ? `semi rack ${v[2]}` : u
}

function partir(texto: string, font: PDFFont, tam: number, ancho: number): string[] {
  const lineas: string[] = []
  let actual = ''
  for (const palabra of texto.split(' ')) {
    const prueba = actual ? actual + ' ' + palabra : palabra
    if (font.widthOfTextAtSize(prueba, tam) <= ancho) actual = prueba
    else { if (actual) lineas.push(actual); actual = palabra }
  }
  if (actual) lineas.push(actual)
  return lineas
}

function centrado(page: PDFPage, texto: string, font: PDFFont, tam: number, x0: number, x1: number, yTop: number, alto: number) {
  const h = page.getHeight()
  const w = font.widthOfTextAtSize(texto, tam)
  page.drawRectangle({ x: x0 + 1, y: h - yTop - alto + 1, width: x1 - x0 - 2, height: alto - 2, color: rgb(1, 1, 1) })
  page.drawText(texto, { x: (x0 + x1) / 2 - w / 2, y: h - yTop - alto / 2 - tam * 0.35, size: tam, font, color: NEGRO })
}

export interface DatosPauta {
  plantilla: Uint8Array
  semana: string
  hallazgos: Hallazgo[]
  /** rack → quién lo dio por revisado */
  revisados: Map<number, { quien: string; fecha: number }>
  firmas: Firma[]
  verificacion: Verificacion | null
}

const fechaCorta = (iso: string | number) => new Date(iso).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric' })

export async function generarPauta(d: DatosPauta): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(d.plantilla)
  if (pdf.getPageCount() !== 11) throw new Error(`La pauta guardada tiene ${pdf.getPageCount()} páginas y se esperaban 11: revisa que sea la 10001171346 versión 2.`)
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold)
  const paginas = pdf.getPages()
  const [iniTR, iniI] = casillasIniciales(d.firmas.filter((f) => f.rol === 'mantenedor').sort((x, y) => x.puesto - y.puesto).map((f) => f.inicial))
  const sobrantes: { titulo: string; texto: string }[] = []

  for (const [p, rack, itemPauta, y] of CAMPOS_PAUTA) {
    const page = paginas[p]
    const h = page.getHeight()
    const cods = ITEMS.filter((i) => i.pauta === itemPauta).map((i) => i.cod)
    const hs = d.hallazgos.filter((x) => x.rack === rack && cods.includes(x.cod))
    if (hs.length === 0 && !d.revisados.has(rack)) continue // rack no inspeccionado: el casillero queda en blanco

    // en TR e I van las iniciales de quienes hicieron la actividad (Brayan, 20-12)
    if (iniTR) centrado(page, iniTR, negrita, 8, COL.tr[0], COL.tr[1], y, ALTO_FILA)
    if (iniI) centrado(page, iniI, negrita, 8, COL.inicial[0], COL.inicial[1], y, ALTO_FILA)
    const notif = d.verificacion?.notificaciones[`${rack}-${itemPauta}`]
    if (notif) centrado(page, limpio(notif), negrita, 8.5, COL.notif[0], COL.notif[1], y, ALTO_FILA)

    if (hs.length === 0) continue
    const texto = limpio(textoCasillero(hs))
    const ancho = COL.comentario[1] - COL.comentario[0] - 8
    const yCom = y + ALTO_FILA
    const escribir = (lineas: string[], tam: number) => {
      page.drawRectangle({ x: COL.comentario[0] + 1, y: h - yCom - ALTO_FILA + 1, width: COL.comentario[1] - COL.comentario[0] - 2, height: ALTO_FILA - 2, color: rgb(1, 1, 1) })
      const interlinea = tam + 0.6
      const y0 = h - yCom - (ALTO_FILA - lineas.length * interlinea) / 2 - tam * 0.85
      lineas.forEach((l, i) => page.drawText(l, { x: COL.comentario[0] + 4, y: y0 - i * interlinea, size: tam, font: negrita, color: NEGRO }))
    }
    let puesto = false
    // más chico que 6 puntos no se lee impreso
    for (const [tam, max] of [[7.5, 1], [7, 2], [6.2, 2]] as const) {
      const lineas = partir(texto, negrita, tam, ancho)
      if (lineas.length > max) continue
      escribir(lineas, tam); puesto = true
      break
    }
    if (!puesto) {
      // no cabe entero: van las fugas que caben (NO un total) y sigue en el anexo
      const cola = ' ... (sigue en anexo)'
      const piezas = texto.split(', ')
      let n = piezas.length
      let lineas: string[] = []
      while (n > 0) {
        lineas = partir(piezas.slice(0, n).join(', ') + cola, negrita, 6.2, ancho)
        if (lineas.length <= 2) break
        n--
      }
      escribir(lineas, 6.2)
      sobrantes.push({ titulo: `Rack ${String(rack).padStart(2, '0')} - ${limpio(itemPauta)}`, texto })
    }
  }

  // la manguera de tubing (MF14) no tiene casillero: va al anexo, por rack
  const mangueras = d.hallazgos.filter((x) => x.cod === 'manguera')
  for (const rack of [...new Set(mangueras.map((x) => x.rack))].sort((a, b) => a - b)) {
    sobrantes.push({
      titulo: `Rack ${String(rack).padStart(2, '0')} - Manguera de tubing (MF14, sin casillero en la pauta)`,
      texto: limpio(textoCasillero(mangueras.filter((x) => x.rack === rack))),
    })
  }

  // --- firmas (última página)
  const pf = paginas[FIRMAS.pagina]
  const hf = pf.getHeight()
  const filaFirma = async (i: number, f: Firma | undefined) => {
    if (!f) return
    const y = FIRMAS.filas[i]
    const base = hf - y - FIRMAS.alto / 2 - 3
    pf.drawText(limpio(f.nombre).slice(0, 34), { x: FIRMAS.nombre[0] + 3, y: base, size: 8.5, font: negrita, color: NEGRO })
    pf.drawText(limpio(f.inicial), { x: FIRMAS.inicial[0] + 12, y: base, size: 8.5, font: negrita, color: NEGRO })
    pf.drawText(fechaCorta(f.firmadoEn || Date.now()), { x: FIRMAS.fecha[0] + 12, y: base, size: 8.5, font: negrita, color: NEGRO })
    if (f.firma.startsWith('data:image/png')) {
      const img = await pdf.embedPng(f.firma)
      const maxW = FIRMAS.firma[1] - FIRMAS.firma[0] - 6, maxH = FIRMAS.alto - 2
      const esc = Math.min(maxW / img.width, maxH / img.height)
      const w = img.width * esc, al = img.height * esc
      pf.drawImage(img, { x: (FIRMAS.firma[0] + FIRMAS.firma[1]) / 2 - w / 2, y: hf - y - FIRMAS.alto + (FIRMAS.alto - al) / 2, width: w, height: al })
    }
  }
  for (let puesto = 1; puesto <= 4; puesto++) await filaFirma(puesto - 1, d.firmas.find((f) => f.rol === 'mantenedor' && f.puesto === puesto))
  await filaFirma(4, d.firmas.find((f) => f.rol === 'supervisor'))

  // --- anexo: solo si algo no cupo en su casillero
  if (sobrantes.length) {
    let page = pdf.addPage([595.32, 841.92])
    let y = 790
    page.drawText(`Anexo - Detalle de fugas (${d.semana})`, { x: 42, y, size: 11, font: negrita, color: NEGRO })
    y -= 12
    page.drawText('Lo que no cabe en su casillero o no tiene casillero en la pauta 10001171346. Generado por la App United con lo registrado en terreno.', { x: 42, y, size: 7.5, font, color: NEGRO })
    y -= 20
    for (const s of sobrantes) {
      const lineas = partir(s.texto, negrita, 8, 510)
      if (y - 14 - lineas.length * 10 < 50) { page = pdf.addPage([595.32, 841.92]); y = 790 }
      page.drawText(s.titulo, { x: 42, y, size: 9, font: negrita, color: NEGRO })
      y -= 12
      for (const l of lineas) { page.drawText(l, { x: 42, y, size: 8, font: negrita, color: NEGRO }); y -= 10 }
      y -= 8
    }
  }
  pdf.setTitle(`Pauta 10001171346 - Inspección de fugas ${d.semana}`)
  return pdf.save()
}

/** Qué va en los casilleros TR e I: las iniciales de quienes hicieron la
    actividad. Con dos personas, una en cada casillero; con una sola, la misma
    en los dos; con tres o cuatro, se reparten. */
export function casillasIniciales(iniciales: string[]): [string, string] {
  const ini = iniciales.filter(Boolean)
  if (ini.length === 0) return ['', '']
  if (ini.length === 1) return [ini[0], ini[0]]
  return [ini.filter((_, i) => i % 2 === 0).join('/'), ini.filter((_, i) => i % 2 === 1).join('/')]
}

export function nombrePauta(semana: string): string {
  return `Inspeccion de fugas Racks EWS ${semana} - pauta 10001171346.pdf`
}

/** Cuántos casilleros de la pauta quedan con fuga, para el resumen. */
export function resumenPorCasillero(hs: Hallazgo[]): { rack: number; pauta: string; n: number; texto: string }[] {
  const grupos = new Map<string, Hallazgo[]>()
  for (const h of hs) {
    const it = itemDe(h.cod)
    if (!it) continue
    const casillero = it.pauta || (h.cod === 'manguera' ? ANEXO_MANGUERA : '')
    if (!casillero) continue
    const k = `${h.rack}|${casillero}`
    grupos.set(k, [...(grupos.get(k) ?? []), h])
  }
  return [...grupos.entries()].map(([k, lista]) => {
    const [rack, pauta] = k.split('|')
    return { rack: Number(rack), pauta, n: lista.length, texto: textoCasillero(lista) }
  }).sort((a, b) => a.rack - b.rack || a.pauta.localeCompare(b.pauta))
}
