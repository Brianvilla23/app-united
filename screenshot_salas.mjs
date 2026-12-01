// Prueba de «Salas eléctricas» con Supabase SIMULADO: nada llega a la base real.
//   node screenshot_salas.mjs
import { chromium } from 'playwright'
import { createServer } from 'vite'
import zlib from 'node:zlib'

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const escrituras = []
const ahora = Math.floor(Date.now() / 1000)
const usuario = { id: 'u-prueba', email: 'prueba@unitedpipeline-sa.com', aud: 'authenticated', role: 'authenticated' }
const secciones = [
  { id: 'minuta', nombre: 'Minuta de la semana', tipo: 'fija', bajada: 'Lo pendiente', icono: '🗓️', orden: 10 },
  { id: 'salas', nombre: 'Salas eléctricas', tipo: 'fija', bajada: 'Trabajos, fotos y materiales por sala (EWS y PO)', icono: '⚡', orden: 35 },
]
const tablas = {
  salas_electricas: [
    { id: 'sala-ro1', nombre: 'Sala RO1', nota: 'Pendientes programados para semana +2 (W49).', orden: 10, activa: true },
    { id: 'sala-ro2', nombre: 'Sala RO2', nota: '', orden: 20, activa: true },
    { id: 'sala-16000', nombre: 'Sala 16000', nota: '', orden: 50, activa: true },
  ],
  sala_trabajos: [
    { id: 'a1', sala_id: 'sala-ro1', puerta: 'Puerta 1 sur', trabajo: 'Cambio de 8 pomeles; instalación de barra antipánico', estado: 'realizado', materiales: {}, nota: '', orden: 10 },
    { id: 'a2', sala_id: 'sala-ro1', puerta: 'Puerta 1 sur', trabajo: 'Cambio de chapa exterior y manilla acero', estado: 'pendiente', materiales: { chapa_ext: 1, manilla: 1 }, nota: '', orden: 11 },
    { id: 'a3', sala_id: 'sala-ro1', puerta: 'Puerta 2 norte', trabajo: 'Cambio de chapa, barra antipánico y manilla acero', estado: 'pendiente', materiales: { chapa_ext: 1, barra: 1, manilla: 1 }, nota: '', orden: 40 },
    { id: 'b1', sala_id: 'sala-ro2', puerta: 'Puerta 1 sur', trabajo: 'Cambio de 4 pomeles, chapa, barra antipánico y manilla acero', estado: 'realizado', materiales: {}, nota: '', orden: 10 },
    { id: 'c1', sala_id: 'sala-16000', puerta: 'Puertas', trabajo: 'Instalación de 2 chapas antipánico y 2 manillas acero', estado: 'pendiente', materiales: { chapa_anti: 2, manilla: 2 }, nota: '', orden: 10 },
  ],
  sala_materiales: [
    { id: 'chapa_ext', nombre: 'Chapa exterior', unidad: 'un', stock: 0, en_sercabol: 4, comentario: 'Pedir en OT', orden: 10 },
    { id: 'chapa_anti', nombre: 'Chapa antipánico', unidad: 'un', stock: 0, en_sercabol: 0, comentario: 'Sin stock', orden: 20 },
    { id: 'barra', nombre: 'Barra antipánico', unidad: 'un', stock: 9, en_sercabol: 0, comentario: '', orden: 30 },
    { id: 'manilla', nombre: 'Manilla acero', unidad: 'un', stock: 20, en_sercabol: 0, comentario: '', orden: 40 },
  ],
  adjuntos: [],
}
// un PNG de 2x2 de color para la "foto"
function png() {
  const tabla = []
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tabla[n] = c >>> 0 }
  const crc = (b) => { let x = 0xffffffff; for (const v of b) x = tabla[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0 }
  const chunk = (tipo, data) => {
    const l = Buffer.alloc(4); l.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(tipo), data])
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td))
    return Buffer.concat([l, td, c])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2
  const raw = Buffer.from([0, 200, 120, 40, 90, 90, 90, 0, 60, 60, 60, 200, 120, 40])
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const PNG = png()

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await ctx.addInitScript(() => {
  localStorage.setItem('united_quien_soy', 'PRUEBA Planificación')
  localStorage.setItem('united_modo', 'editar')
})
await ctx.route('**://*.supabase.co/**', async (r) => {
  const req = r.request(), url = req.url(), m = req.method()
  const json = (b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) })
  if (url.includes('/auth/v1/token')) return json({ access_token: 'falso', token_type: 'bearer', expires_in: 3600, expires_at: ahora + 3600, refresh_token: 'r', user: usuario })
  if (url.includes('/auth/v1/user')) return json(usuario)
  if (url.includes('/rpc/es_editor_plan')) return json(true)
  if (url.includes('/rpc/')) return json(false)
  if (url.includes('/storage/v1/object/sign/') && m === 'POST') return json({ signedURL: '/object/sign/adjuntos/x.png?token=t' })
  if (url.includes('/storage/v1/object/sign/')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG })
  if (url.includes('/storage/v1/object/')) { escrituras.push(`${m} storage`); return json({ Key: 'x' }) }
  if (m === 'GET' && url.includes('/plan_secciones')) return json(secciones)
  const tabla = Object.keys(tablas).find((t) => url.includes('/rest/v1/' + t))
  if (m === 'GET') return json(tabla ? tablas[tabla] : [])
  if (m === 'HEAD') return json([])
  const body = req.postData() ?? ''
  escrituras.push(`${m} ${tabla} ${body.slice(0, 160)}`)
  if (tabla && (m === 'POST' || m === 'PATCH')) {
    const p = JSON.parse(body)
    for (const f of (Array.isArray(p) ? p : [p])) {
      const i = tablas[tabla].findIndex((x) => x.id === f.id)
      if (i >= 0) tablas[tabla][i] = { ...tablas[tabla][i], ...f }; else tablas[tabla].push(f)
    }
  }
  if (tabla && m === 'DELETE') {
    const id = decodeURIComponent(url).match(/id=eq\.([^&]+)/)?.[1]
    tablas[tabla] = tablas[tabla].filter((x) => x.id !== id)
  }
  return json([], 201)
})
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('ERROR DE PÁGINA:', e.message))
const espera = (ms = 600) => page.waitForTimeout(ms)

await page.goto('http://localhost:5199/', { waitUntil: 'load' }); await espera(1200)
await page.getByRole('button', { name: /Planificación/ }).first().click(); await espera(500)
await page.locator('input[type=email], input').first().fill('prueba@unitedpipeline-sa.com')
await page.locator('input[type=password]').fill('clave-prueba')
await page.getByRole('button', { name: /Entrar|Ingresar/ }).click(); await espera(1200)

await page.locator('.menu-card', { hasText: 'Salas eléctricas' }).click(); await espera(900)
console.log('Inicio:', (await page.locator('.minuta-resumen').innerText()).replace(/\s+/g, ' '))
console.log('Tarjetas:', (await page.locator('.sala-card').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '))
await page.screenshot({ path: 'shot_salas_inicio.png', fullPage: true })

// agregar una sala nueva
await page.getByRole('button', { name: '+ Agregar sala eléctrica' }).click()
await page.locator('.plan-nueva input').fill('Sala eléctrica RO4')
await page.locator('.plan-nueva').getByRole('button', { name: 'Agregar' }).click(); await espera(800)
console.log('Salas ahora:', (await page.locator('.sala-card-top b').allInnerTexts()).join(' · '))

// abrir RO1: marcar realizado, agregar trabajo, subir foto
await page.locator('.sala-card', { hasText: 'Sala RO1' }).click(); await espera(800)
await page.locator('.sala-trabajo', { hasText: 'Cambio de chapa exterior y manilla' }).locator('.plan-check').click(); await espera(800)
console.log('Pestañas:', (await page.locator('.rack-tab').allInnerTexts()).join(' · '))
await page.getByRole('button', { name: '+ Agregar trabajo' }).click()
await page.locator('.sala-nuevo input').first().fill('Puerta 4 norte')
await page.locator('.sala-nuevo textarea').fill('Cambio de chapa exterior y manilla acero')
await page.getByRole('button', { name: 'Sumar Chapa exterior' }).click()
await page.getByRole('button', { name: 'Sumar Manilla acero' }).click()
await page.getByRole('button', { name: 'Sumar Manilla acero' }).click()
await page.screenshot({ path: 'shot_salas_nuevo.png', fullPage: true })
await page.getByRole('button', { name: 'Agregar trabajo' }).click(); await espera(800)
console.log('Materiales de la sala:', (await page.locator('.mat-chips').first().innerText()).replace(/\s+/g, ' '))
await page.locator('.sala-trabajo').last().getByRole('button', { name: 'Fotos y más' }).click(); await espera(400)
await page.locator('.sala-detalle input[type=file]').setInputFiles({ name: 'puerta.png', mimeType: 'image/png', buffer: PNG }); await espera(1500)
console.log('Fotos del trabajo:', await page.locator('.sala-detalle .foto-mini').count())
await page.screenshot({ path: 'shot_salas_sala.png', fullPage: true })

// materiales
await page.getByRole('button', { name: '‹ Todas las salas' }).click(); await espera(500)
await page.getByRole('button', { name: /Materiales: qué falta pedir/ }).click(); await espera(600)
console.log('Balance:', (await page.locator('.mat-tabla').first().locator('tbody tr').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '))
await page.screenshot({ path: 'shot_salas_materiales.png', fullPage: true })
console.log('Escrituras:'); for (const e of escrituras) console.log('  ', e)
await browser.close(); await server.close()
