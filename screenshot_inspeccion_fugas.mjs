// Prueba de la inspección de fugas digital con Supabase SIMULADO (nada llega a
// la base real): registra por diagrama, firman dos mantenedores, verifica el
// supervisor y baja la pauta BHP llena.
//   node screenshot_inspeccion_fugas.mjs <pauta_en_blanco.pdf>
import { chromium } from 'playwright'
import { createServer } from 'vite'
import fs from 'node:fs'

const PAUTA = process.argv[2]
if (!PAUTA || !fs.existsSync(PAUTA)) { console.log('Falta la ruta de la pauta en blanco (PDF).'); process.exit(1) }
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const ahora = Math.floor(Date.now() / 1000)
const usuario = { id: 'u-prueba', email: 'prueba@unitedpipeline-sa.com', aud: 'authenticated', role: 'authenticated' }
const tablas = { fuga_firmas: [], fuga_verificaciones: [], fuga_plantillas: [], avance_item: [] }
const escrituras = []
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true })
await ctx.addInitScript(() => {
  localStorage.setItem('united_quien_soy', 'Daniel Leon')
  localStorage.setItem('united_modo', 'editar')
})
await ctx.route('**://*.supabase.co/**', async (r) => {
  const req = r.request(), url = decodeURIComponent(req.url()), m = req.method()
  const json = (b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) })
  if (url.includes('/auth/v1/token')) return json({ access_token: 'falso', token_type: 'bearer', expires_in: 3600, expires_at: ahora + 3600, refresh_token: 'r', user: usuario })
  if (url.includes('/auth/v1/user')) return json(usuario)
  if (url.includes('/rpc/es_supervisor') || url.includes('/rpc/es_editor_plan')) return json(true)
  if (url.includes('/rpc/')) return json(false)
  if (m === 'GET' && url.includes('/supervisores')) return json([{ nombre: 'Richard Rojas' }])
  const tabla = Object.keys(tablas).find((t) => url.includes('/rest/v1/' + t))
  if (m === 'GET') {
    let filas = tabla ? tablas[tabla] : []
    const sem = url.match(/semana=eq\.([^&]+)/)?.[1]
    if (sem) filas = filas.filter((f) => f.semana === sem)
    return json(filas)
  }
  if (m === 'HEAD') return json([])
  const cuerpo = req.postData() ?? ''
  if (tabla && tabla !== 'avance_item') {
    const p = JSON.parse(cuerpo)
    for (const f of (Array.isArray(p) ? p : [p])) {
      const clave = tabla === 'fuga_verificaciones' ? 'semana' : 'id'
      const i = tablas[tabla].findIndex((x) => x[clave] === f[clave])
      const fila = { firmado_en: new Date().toISOString(), ...f }
      if (i >= 0) tablas[tabla][i] = fila; else tablas[tabla].push(fila)
    }
    escrituras.push(`${m} ${tabla} ${cuerpo.length > 200 ? cuerpo.slice(0, 120) + `… (${cuerpo.length} car.)` : cuerpo}`)
  } else if (tabla === 'avance_item') tablas.avance_item.push(JSON.parse(cuerpo))
  return json([], 201)
})
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('ERROR DE PÁGINA:', e.message))
const espera = (ms = 350) => page.waitForTimeout(ms)
const vasija = async (id) => { await page.locator('.hidro-plano svg text', { hasText: new RegExp(`^${id}$`) }).first().click(); await espera(250) }
const opcion = (n) => page.locator('.modal .insp-opciones button', { hasText: new RegExp(`^${n}$`) })
const listo = async () => { await page.getByRole('button', { name: 'Listo' }).click(); await espera(200) }
const rack = async (n) => { await page.locator('.hidro-racks button').nth(n - 1).click(); await espera(300) }
const plano = async (n) => { await page.locator('.insp-planos button', { hasText: n }).click(); await espera(400) }
const firmarLienzo = async () => {
  const c = await page.locator('.firma-lienzo').boundingBox()
  await page.mouse.move(c.x + 30, c.y + c.height * 0.6); await page.mouse.down()
  for (let i = 1; i <= 24; i++) await page.mouse.move(c.x + 30 + i * 11, c.y + c.height * (0.5 + 0.3 * Math.sin(i / 2.2)))
  await page.mouse.up(); await espera(150)
}

await page.goto('http://localhost:5199/#fugas', { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await espera(1500)
console.log('Abre:', (await page.locator('.plano-titulo').first().innerText()).replace(/\s+/g, ' '))

// --- Rack 3
await rack(3)
await vasija('K14')
console.log('Opciones vasija Rack 3:', (await page.locator('.modal .insp-opciones button').allInnerTexts()).join(' · '))
await opcion('Sideport norte').click(); await opcion('Sideport sur').click(); await opcion('Tapón').click(); await listo()
await vasija('R5'); await opcion('Victaulic norte').click(); await listo()
await page.screenshot({ path: 'shot_fugas_1_alim.png' })
await plano('Descarga')
console.log('Título descarga:', (await page.locator('.plano-titulo').nth(1).innerText()).replace(/\s+/g, ' '), '| semi racks:', (await page.locator('.hidro-plano svg text', { hasText: /^SEMI RACK/ }).allInnerTexts()).join(' / '))
await vasija('L10'); await opcion('Americana').click(); await opcion('Canastillo').click(); await listo()
await vasija('L10'); await page.screenshot({ path: 'shot_fugas_2_hoja.png' }); await listo()
await page.screenshot({ path: 'shot_fugas_2_desc.png' })
await plano('Manifold')
await page.locator('[data-mf="BC2"]').click(); await espera(250)
console.log('Opciones manifold:', (await page.locator('.modal .insp-opciones button').allInnerTexts()).join(' · '))
await opcion('Brazo').click(); await opcion('Manguera de tubing').click(); await listo()
await plano('Descarga')
console.log('Venteos en descarga:', (await page.locator('.insp-venteos button').allInnerTexts()).map((x) => x.trim()).join(' · '))
await page.locator('.insp-venteos button').nth(1).click(); await espera(200)
await page.locator('.insp-opciones button', { hasText: 'Flange · lado descarga' }).click(); await espera(200)
await page.screenshot({ path: 'shot_fugas_3_venteos.png' })
await plano('Alimentación')
console.log('Venteos en alimentación:', (await page.locator('.insp-venteos button').allInnerTexts()).map((x) => x.trim()).join(' · '))
await page.getByRole('button', { name: /Dar por revisado el Rack 3/ }).click(); await espera(300)
console.log('Rack 3:', (await page.locator('.insp-lista').innerText()).replace(/\s+/g, ' '))

// --- Rack 8: muchas sideport, para que no quepan en el casillero (anexo)
await rack(8); await plano('Alimentación')
for (const f of 'DEFGHIJKLMNO') for (const c of [2, 5, 7]) { await vasija(f + c); await opcion('Sideport norte').click(); await opcion('Sideport sur').click(); await listo() }
await page.getByRole('button', { name: /Dar por revisado el Rack 8/ }).click(); await espera(200)
// --- Rack 10: la tapa existe solo en 10, 11 y 12
await rack(10); await vasija('F6')
console.log('¿Tapa en Rack 10?', await opcion('Tapa').count() === 1)
await opcion('Tapa').click(); await opcion('Pitting de vasija').click(); await listo()
await page.getByRole('button', { name: /Dar por revisado el Rack 10/ }).click(); await espera(200)
await rack(1); await page.getByRole('button', { name: /Dar por revisado el Rack 1$/ }).click(); await espera(200)
console.log('Estado:', (await page.locator('.insp-estado').innerText()).replace(/\s+/g, ' '))

// --- Firmas
await page.getByRole('button', { name: /Terminar: firmar y enviar/ }).click(); await espera(400)
console.log('Vista previa, Rack 03:', (await page.locator('.insp-previa details').nth(1).locator('tr.con').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '))
await page.locator('input[placeholder*="460175067"]').fill('460180001'); await page.locator('h3', { hasText: 'Firmas de los mantenedores' }).click(); await espera(300)
await ctx.setOffline(true)  // sin señal: la firma tiene que quedar igual
await page.locator('.insp-firma').nth(0).getByRole('button', { name: 'Firmar' }).click(); await espera(300)
await firmarLienzo(); await page.screenshot({ path: 'shot_fugas_4_firma.png', fullPage: true })
await page.getByRole('button', { name: 'Guardar firma' }).click(); await espera(700)
await page.locator('.insp-firma').nth(1).locator('input').fill('Ignacio Castro')
await page.locator('.insp-firma').nth(1).getByRole('button', { name: 'Firmar' }).click(); await espera(300)
await firmarLienzo(); await page.getByRole('button', { name: 'Guardar firma' }).click(); await espera(700)
console.log('Firmas SIN señal:', (await page.locator('.insp-firma.ok').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '), '| subidas hasta ahora:', tablas.fuga_firmas.length)
await page.locator('h3', { hasText: 'Vista previa' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: 'shot_fugas_4b_previa.png', fullPage: true })
await ctx.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event('online'))); await espera(4000)
console.log('Con señal de nuevo, firmas subidas:', tablas.fuga_firmas.length)
await page.getByRole('button', { name: 'Enviar al supervisor para verificar' }).click(); await espera(500)
await page.screenshot({ path: 'shot_fugas_5_enviada.png', fullPage: true })

// --- Supervisor
await page.getByRole('button', { name: /Soy el supervisor/ }).click(); await espera(600)
await page.locator('input[type=email], input[autocomplete=username]').first().fill('prueba@unitedpipeline-sa.com')
await page.locator('input[type=password]').fill('clave-prueba')
await page.getByRole('button', { name: /Entrar|Ingresar/ }).click(); await espera(1500)
console.log('¿Pide la pauta en blanco?', await page.locator('text=Falta cargar una vez la pauta').count() > 0)
await page.locator('input[type=file][accept="application/pdf"]').setInputFiles(PAUTA); await espera(1500)
await page.locator('.insp-aviso').first().fill('1000123456')
console.log('OT que ve el supervisor:', await page.locator('input[placeholder*="460175067"]').inputValue())
await page.screenshot({ path: 'shot_fugas_6_supervisor.png', fullPage: true })
console.log('¿PDF antes de firmar?', await page.getByRole('button', { name: /Descargar la pauta/ }).count() > 0)
await page.getByRole('button', { name: /^Firmar como/ }).click(); await espera(300)
await firmarLienzo(); await page.getByRole('button', { name: 'Verificar y firmar' }).click(); await espera(1200)
console.log('Estado final:', (await page.locator('.insp-estado').innerText()).replace(/\s+/g, ' '))
const [bajada] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Descargar la pauta/ }).click()])
await bajada.saveAs('prueba_pauta_fugas.pdf')
console.log('PDF:', bajada.suggestedFilename(), fs.statSync('prueba_pauta_fugas.pdf').size, 'bytes')
await page.screenshot({ path: 'shot_fugas_7_verificada.png', fullPage: true })
console.log('Hallazgos subidos:', tablas.avance_item.filter((x) => String(x.actividad).startsWith('inspfuga:') && x.hecho).length)
for (const e of escrituras) console.log('  ', e)
await browser.close(); await server.close()
