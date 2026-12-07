// Prueba del zoom NATIVO del levantamiento (07-12) en un celular simulado
// (Android Chrome, táctil) con Supabase SIMULADO: pellizca para acercar,
// arrastra para moverse, toca una pieza con zoom y revisa que se marque.
//   node screenshot_zoom_levantamiento.mjs
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const subidas = []
const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
})
await ctx.addInitScript(() => {
  localStorage.setItem('united_quien_soy', 'PRUEBA Mecánico')
  localStorage.setItem('united_modo', 'editar')
})
await ctx.route('**://*.supabase.co/**', async (r) => {
  const req = r.request()
  if (req.method() === 'GET' || req.method() === 'HEAD') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  if (req.postData()) subidas.push(req.postData())
  return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
})
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('ERROR DE PÁGINA:', e.message))
const cdp = await ctx.newCDPSession(page)
const escala = () => page.evaluate(() => ({ escala: +visualViewport.scale.toFixed(2), x: Math.round(visualViewport.pageLeft), y: Math.round(visualViewport.pageTop) }))
const meta = () => page.evaluate(() => document.querySelector('meta[name="viewport"]').content)

await page.goto('http://localhost:5199/', { waitUntil: 'load' })
await page.waitForTimeout(1200)
console.log('Meta en el menú:', await meta())
await page.goto('http://localhost:5199/#levantamiento', { waitUntil: 'load' })
await page.reload({ waitUntil: 'load' })
await page.waitForTimeout(1500)
console.log('Meta en el levantamiento:', await meta())
await page.locator('.hidro-racks button', { hasText: /^3$/ }).click()
await page.locator('.hidro-plano').scrollIntoViewIfNeeded()
await page.waitForTimeout(400)
const caja = await page.locator('.hidro-plano').boundingBox()
console.log('Plano:', Math.round(caja.width), 'x', Math.round(caja.height), 'px (pantalla 390)')
console.log('Antes de pellizcar:', await escala())
await page.screenshot({ path: 'shot_zoom_1_sin.png' })

// pellizco con dos dedos sobre el plano
await cdp.send('Input.synthesizePinchGesture', {
  x: caja.x + caja.width / 2, y: Math.max(200, caja.y + 150), scaleFactor: 3, relativeSpeed: 600, gestureSourceType: 'touch',
})
await page.waitForTimeout(800)
console.log('Después de pellizcar:', await escala())
await page.screenshot({ path: 'shot_zoom_2_con.png' })

// arrastrar con un dedo hacia la izquierda y hacia abajo (moverse libre)
await cdp.send('Input.synthesizeScrollGesture', {
  x: 200, y: 400, xDistance: -150, yDistance: -200, gestureSourceType: 'touch', speed: 800,
})
await page.waitForTimeout(800)
console.log('Después de arrastrar:', await escala())
await page.screenshot({ path: 'shot_zoom_3_movido.png' })

// tocar una pieza con zoom: la que esté al centro de lo que se ve
const n0 = subidas.length
const hit = await page.evaluate(() => {
  const vv = visualViewport
  const el = document.elementFromPoint(vv.offsetLeft + vv.width / 2, vv.offsetTop + vv.height / 2)
  const g = el?.closest('[data-mf]')
  return g ? g.getAttribute('data-mf') : el?.tagName
})
console.log('Al centro de la pantalla hay:', hit)
await page.touchscreen.tap(195, 422)
await page.waitForTimeout(800)
console.log('Toques guardados tras tocar con zoom:', subidas.length - n0, '·', (await page.locator('.hidro-ultimo').innerText().catch(() => '')).replace(/\s+/g, ' '))

// salir del levantamiento: el resto de la app vuelve a quedar sin zoom
await page.locator('.topbar button').first().click()
await page.waitForTimeout(800)
console.log('Meta al volver al menú:', await meta())
await browser.close(); await server.close()
