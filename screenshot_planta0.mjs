// Prueba de «Bicapa Planta 0» con Supabase SIMULADO: nada llega a la base real.
//   node screenshot_planta0.mjs
// 1) sin las pantallas en el bucket → aparece la carga; se suben las 2 páginas;
// 2) se abre el bicapa 10, se registra un cambio en la válvula I y se abre el 3D.
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'
import fs from 'node:fs'

const P2D = 'C:/Users/braya/OneDrive/Escritorio/Claude/App_United/Prueba_Planta0_Bicapas.html'
const P3D = 'C:/Users/braya/OneDrive/Escritorio/Claude/Planta0_Bicapas_3D/Bicapa_3D.html'
const P3D2 = 'C:/Users/braya/OneDrive/Escritorio/Claude/Planta0_Bicapas_3D/Bicapa_3D_E2.html'
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const escrituras = []
const ahora = Math.floor(Date.now() / 1000)
const usuario = { id: 'u-prueba', email: 'prueba@unitedpipeline-sa.com', aud: 'authenticated', role: 'authenticated' }
const secciones = [
  { id: 'minuta', nombre: 'Minuta de la semana', tipo: 'fija', bajada: 'Lo pendiente', icono: '🗓️', orden: 10 },
  { id: 'bicapas', nombre: 'Bicapa Planta 0', tipo: 'fija', bajada: 'Filtros 10 al 21: válvulas, fotos, seguimiento y modelo 3D', icono: '🛢️', orden: 36 },
]
const bucket = {}   // ruta → contenido subido
const eventos = []
// WebKit de Playwright no entrega el cuerpo de una subida de archivo: ahí se parte con las pantallas ya cargadas
const WK = process.env.MOTOR === 'webkit'
if (WK) Object.assign(bucket, { 'bicapas.html': fs.readFileSync(P2D), 'bicapa3d.html': fs.readFileSync(P3D), 'bicapa3d_e2.html': fs.readFileSync(P3D2) })

const browser = process.env.MOTOR === 'webkit' ? await webkit.launch() : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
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
  const obj = url.match(/\/storage\/v1\/object\/(?:public\/)?planta0\/([^?]+)/)
  if (obj && m === 'GET') return bucket[obj[1]] ? r.fulfill({ status: 200, contentType: 'text/html', body: bucket[obj[1]] }) : json({ statusCode: '404', error: 'not_found', message: 'Object not found' }, 400)
  if (obj && m === 'POST') { bucket[obj[1]] = req.postDataBuffer(); escrituras.push(`subida ${obj[1]} ${bucket[obj[1]].length} bytes`); return json({ Key: obj[1] }) }
  if (url.includes('/storage/v1/object/planta0') && m === 'DELETE') return json([])
  if (url.includes('/storage/v1/object/')) return json([])
  if (m === 'GET' && url.includes('/plan_secciones')) return json(secciones)
  if (url.includes('/rest/v1/planta0_valvula_eventos')) {
    if (m === 'GET') return json(eventos)
    const p = JSON.parse(req.postData() ?? '{}'); eventos.push(p); escrituras.push(`evento ${JSON.stringify(p).slice(0, 140)}`); return json([], 201)
  }
  if (m === 'GET') return json([])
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

await page.locator('.menu-card', { hasText: 'Bicapa Planta 0' }).click(); await espera(1200)
if (!WK) {
console.log('Sin pantallas:', (await page.locator('.planta0-carga').innerText()).split('\n')[0])
await page.screenshot({ path: 'shot_planta0_carga.png' })
await page.locator('.planta0-carga input[type=file]').setInputFiles([
  { name: 'Prueba_Planta0_Bicapas.html', mimeType: 'text/html', buffer: fs.readFileSync(P2D) },
  { name: 'Bicapa_3D.html', mimeType: 'text/html', buffer: fs.readFileSync(P3D) },
  { name: 'Bicapa_3D_E2.html', mimeType: 'text/html', buffer: fs.readFileSync(P3D2) },
]); await espera(2500)
}
const f = page.frameLocator('iframe[title="Bicapa Planta 0"]')
console.log('Marco:', await f.locator('#modo-datos').innerText())
await f.locator('.pin-bicapa').click(); await espera(3600)
await page.screenshot({ path: 'shot_planta0_fila.png' })
await f.locator('.fila-foto .num-bicapa[aria-label="Bicapa 10"]').click(); await espera(1600)
await f.locator('.nom[data-r="I"]').click(); await espera(800)
await f.locator('#nuevo input[name=ot]').fill('46012345')
await f.locator('#nuevo input[name=quien]').fill('Cuadrilla mecánica')
await f.locator('#nuevo textarea').fill('Cambio de válvula por nueva')
await f.locator('#nuevo button[type=submit]').click(); await espera(1500)
console.log('Seguimiento en la ficha:', (await f.locator('.hist').innerText()).replace(/\s+/g, ' '))
await page.screenshot({ path: 'shot_planta0_ficha.png' })
await f.locator('#cerrar').click(); await espera(8000) // tiempo de mirar el esquema: el 3D se precarga
const t3 = Date.now(); await f.locator('#ver3d').click()
await page.frameLocator('.planta0-3d').locator('.etq').first().waitFor({ state: 'visible', timeout: 60000 })
console.log('3D visible en ms:', Date.now() - t3)
console.log('3D:', await page.frameLocator('.planta0-3d').locator('#titulo3d').innerText())
await page.screenshot({ path: 'shot_planta0_3d.png', timeout: 120000 })
// link para cualquier persona: sin sesión, solo ver
const p2 = await ctx.newPage()
await p2.goto('http://localhost:5199/#bicapas', { waitUntil: 'load' }); await p2.waitForTimeout(2500)
const f2 = p2.frameLocator('iframe[title="Bicapa Planta 0"]')
await p2.screenshot({ path: 'shot_planta0_publico0.png' }); console.log('Pantalla pública:', (await p2.locator('main').innerText()).slice(0, 200).replace(/\s+/g, ' '))
await f2.locator('.pin-bicapa').click(); await p2.waitForTimeout(3600)
await f2.locator('.fila-foto .num-bicapa[aria-label="Bicapa 10"]').click(); await p2.waitForTimeout(1600)
await f2.locator('.nom[data-r="I"]').click(); await p2.waitForTimeout(800)
console.log('Link público — seguimiento visible:', (await f2.locator('.hist').innerText()).replace(/\s+/g, ' '))
console.log('Link público — formulario oculto:', await f2.locator('#nuevo').isHidden(), '· botón de foto:', await f2.locator('.foto-mas').count())
await p2.screenshot({ path: 'shot_planta0_publico.png' })
console.log('Escrituras:'); for (const e of escrituras) console.log('  ', e)
await browser.close(); await server.close()
