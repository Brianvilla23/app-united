// Prueba de la inspección de fugas digital con Supabase SIMULADO (nada llega a
// la base real) y como CELULAR (pantalla táctil): registra por diagrama, firman
// dos mantenedores con el DEDO, verifica el supervisor y baja la pauta BHP.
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
// la pauta en blanco YA está cargada en la base (20-12): no se pide más
const tablas = {
  fuga_firmas: [], fuga_verificaciones: [], avance_item: [],
  fuga_plantillas: [{ id: '10001171346', pdf_base64: fs.readFileSync(PAUTA).toString('base64') }],
}
// una semana ANTERIOR que quedó a medias (sin el supervisor): la app debe avisar
// que quedó sin cerrar y no mezclarla con la de esta semana (21-12)
const semanaDe = (fecha) => {
  const d = new Date(fecha + 'T12:00:00'); const jueves = new Date(d)
  jueves.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const enero = new Date(jueves.getFullYear(), 0, 4)
  const iso = 1 + Math.round(((jueves.getTime() - enero.getTime()) / 86400000 - 3 + ((enero.getDay() + 6) % 7)) / 7)
  return 'W' + String(Math.max(1, iso - 1)).padStart(2, '0')
}
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hace7 = new Date(Date.now() - 7 * 864e5)
const ANTERIOR = `${local(hace7).slice(0, 4)}-${semanaDe(local(hace7))}`
tablas.avance_item.push(
  { actividad: `inspfuga:${ANTERIOR}`, lado: 'alimentacion', rack: 2, item: 'C4~canastillo~', hecho: true, datos: { quien: 'Pedro Soto', fecha: hace7.getTime() }, creado_por: 'Pedro Soto', created_at: hace7.toISOString() },
  { actividad: 'inspfuga_firma', lado: 'alimentacion', rack: 0, item: `${ANTERIOR}~1`, hecho: true, datos: { nombre: 'Pedro Soto', inicial: 'PS' }, creado_por: 'Pedro Soto', created_at: hace7.toISOString() },
)
const escrituras = []
let sinPermiso = false
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, hasTouch: true, isMobile: true })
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
  if (m === 'PATCH' && tabla === 'fuga_verificaciones') {
    const sem = url.match(/semana=eq\.([^&]+)/)?.[1]
    const filas = tablas[tabla].filter((f) => f.semana === sem)
    for (const f of filas) Object.assign(f, JSON.parse(cuerpo))
    escrituras.push(`PATCH ${tabla} ${sem} ${cuerpo}`)
    return json(sinPermiso ? [] : filas.map((f) => ({ semana: f.semana })))
  }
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
const page = await ctx.newPage(); page.setDefaultTimeout(120000)
const cdp = await ctx.newCDPSession(page)
page.on('pageerror', (e) => console.log('ERROR DE PÁGINA:', e.message))
const espera = (ms = 350) => page.waitForTimeout(ms)
const vasija = async (id) => { await page.locator('.hidro-plano svg text', { hasText: new RegExp(`^${id}$`) }).first().click(); await espera(250) }
const opcion = (n) => page.locator('.modal .insp-opciones button', { hasText: new RegExp(`^${n}$`) })
const pieza = (p) => page.locator(`.insp-vasija [data-pieza="${p}"]`)
const listo = async () => { await page.getByRole('button', { name: 'Listo' }).click(); await espera(200) }
const rack = async (n) => { await page.locator('.hidro-racks button').nth(n - 1).click(); await espera(300) }
const plano = async (n) => { await page.locator('.insp-planos button', { hasText: n }).click(); await espera(400) }
const ver = async (n) => { await page.locator('.insp-vistas button', { hasText: n }).click(); await espera(300) }
const meta = () => page.evaluate(() => document.querySelector('meta[name=viewport]').content.match(/user-scalable=\w+/)[0])
// la firma con el DEDO: toque real (no mouse), como en el celular
const firmarConDedo = async () => {
  const c = await page.locator('.firma-lienzo').boundingBox()
  const p = (i) => ({ x: Math.round(c.x + 30 + i * 11), y: Math.round(c.y + c.height * (0.5 + 0.3 * Math.sin(i / 2.2))) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p(0)] })
  for (let i = 1; i <= 24; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p(i)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await espera(200)
}
const tinta = () => page.evaluate(() => {
  const c = document.querySelector('.firma-lienzo'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++
  return n
})

await page.goto('http://localhost:5199/#fugas', { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await espera(1500)
console.log('Abre:', (await page.locator('.plano-titulo').first().innerText()).replace(/\s+/g, ' '))
console.log('¿Queda «Copiar el link»?', await page.getByRole('button', { name: /Copiar el link/ }).count() > 0)

// --- Rack 3, alimentación: entra mostrando un semi rack (el plano al doble)
await rack(3)
console.log('Vistas:', (await page.locator('.insp-vistas button').allInnerTexts()).join(' · '), '| a la vista:', (await page.locator('.hidro-plano svg text', { hasText: /^SEMI RACK/ }).allInnerTexts()).join(' / '),
  '| ancho de una vasija en pantalla:', Math.round((await page.locator('.hidro-plano svg circle').first().boundingBox()).width), 'px')
await page.screenshot({ path: 'shot_fugas_1_entrada.png' })
await vasija('R5')
console.log('Hoja de la vasija, lista:', (await page.locator('.modal .insp-opciones button').allInnerTexts()).join(' · '))
console.log('Hoja de la vasija, diagrama:', (await page.locator('.insp-vasija [data-pieza]').evaluateAll((g) => g.map((x) => x.getAttribute('data-pieza')))).join(' · '))
const hoja = await page.locator('.insp-hoja').boundingBox()
console.log('La hoja cabe completa en la pantalla:', hoja.y >= 0 && hoja.y + hoja.height <= 844.5, `(alto ${Math.round(hoja.height)} de 844)`)
// se marca tocando el DIAGRAMA
await pieza('victaulic-N').click(); await pieza('tapon').click(); await espera(200)
console.log('Marcado desde el diagrama:', (await page.locator('.modal .insp-opciones button.on').allInnerTexts()).join(' · '))
await page.screenshot({ path: 'shot_fugas_2_hoja_vasija.png' })
await pieza('tapon').click(); await listo()            // se quita tocando de nuevo
await ver('Semi rack B')
await vasija('K14'); await opcion('Sideport norte').click(); await opcion('Sideport sur').click(); await opcion('Tapón').click(); await listo()
// flanges: en el plano (negros) y en los botones de abajo
console.log('Flanges en el plano:', (await page.locator('.hidro-plano [data-flange]').evaluateAll((g) => g.map((x) => x.getAttribute('data-flange')))).join(' · '))
await page.locator('.hidro-plano [data-flange="FLANGE-B-medio"]').click(); await espera(200)
console.log('Flange marcado tocando el plano:', (await page.locator('.insp-flanges button.on').allInnerTexts()).map((x) => x.trim()).join(' · '))
await page.screenshot({ path: 'shot_fugas_3_flange.png' })

await plano('Descarga')
console.log('Descarga, orden de las vistas:', (await page.locator('.insp-vistas button').allInnerTexts()).join(' · '))
await ver('Todo')
console.log('Descarga completa:', (await page.locator('.hidro-plano svg text', { hasText: /^SEMI RACK/ }).allInnerTexts()).join(' / '), '| venteos:', (await page.locator('.insp-venteos button').allInnerTexts()).map((x) => x.trim()).join(' · '))
await vasija('L10')
console.log('Descarga, lista:', (await page.locator('.modal .insp-opciones button').allInnerTexts()).join(' · '), '| diagrama:', (await page.locator('.insp-vasija [data-pieza]').evaluateAll((g) => g.map((x) => x.getAttribute('data-pieza')))).join(' · '))
await pieza('americana').click(); await pieza('canastillo').locator('text').click(); await pieza('sideport-N').click(); await espera(150)
// en descarga el norte queda a la izquierda del diagrama
const xN = (await pieza('sideport-N').boundingBox()).x, xS = (await pieza('sideport-S').boundingBox()).x
console.log('Descarga: ¿norte a la izquierda en el diagrama?', xN < xS)
await page.screenshot({ path: 'shot_fugas_4_hoja_descarga.png' }); await listo()
await vasija('C16'); await opcion('Victaulic norte').click(); await opcion('Victaulic sur').click(); await listo()  // antes esta rompía el plano
await page.locator('.insp-venteos button').nth(1).click(); await espera(200)
await page.locator('.insp-flanges button', { hasText: 'Flange de abajo · A' }).click(); await espera(200)
await page.screenshot({ path: 'shot_fugas_5_descarga.png' })

await plano('Manifold')
await page.locator('[data-mf="BC2"]').click(); await espera(250)
const piezasMf = await page.locator('.insp-manifold [data-pieza]').evaluateAll((g) => g.map((x) => x.getAttribute('data-pieza')))
console.log('Diagrama del manifold BC2:', piezasMf.join(' · '))
console.log('Lista del manifold:', (await page.locator('.insp-piezas-mf .pieza-fila').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '))
const hojaMf = await page.locator('.insp-hoja').boundingBox()
console.log('La hoja del manifold cabe en la pantalla:', hojaMf.y >= 0 && hojaMf.y + hojaMf.height <= 844.5, `(alto ${Math.round(hojaMf.height)} de 844)`)
// se marca tocando el punto en el DIAGRAMA: un brazo, un bushing, una manguera y la barra
const deMf = (cod) => piezasMf.filter((x) => x.startsWith(cod + '-'))
for (const p of [deMf('brazo')[0], deMf('tubing')[1], deMf('manguera')[2], 'manifold']) {
  const zona = page.locator(`.insp-manifold [data-pieza="${p}"] rect`).first()
  const c = await zona.boundingBox()
  await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2); await espera(150)
}
const tam = await page.locator(`.insp-manifold [data-pieza="${deMf('tubing')[0]}"] rect`).first().boundingBox()
console.log('Zona de toque del tubing en pantalla:', Math.round(tam.width), 'x', Math.round(tam.height), 'px')
console.log('Marcado desde el diagrama del manifold:', (await page.locator('.insp-piezas-mf .pieza-fila').filter({ has: page.locator('.pieza-chip.fuga') }).evaluateAll((fs) => fs.map((f) => f.querySelector('b').textContent + ': ' + [...f.querySelectorAll('.pieza-chip.fuga')].map((c) => c.textContent).join('+')))).join(' | '))
await page.screenshot({ path: 'shot_fugas_6_hoja_manifold.png' }); await listo()
console.log('En el plano, el manifold BC2 queda con:', await page.locator('[data-mf="BC2"] text').allInnerTexts(), '| lista del rack:', (await page.locator('.mat-chip').allInnerTexts()).filter((x) => /Manifold/.test(x)).map((x) => x.replace(/\s*✕\s*/, '')).join(' | '))

// --- con la pantalla AMPLIADA (zoom 3) la hoja tiene que ocupar justo lo que se ve
await plano('Alimentación'); await ver('Semi rack A')
await page.evaluate(() => {
  const v = new EventTarget()
  Object.assign(v, { scale: 3, offsetLeft: 120, offsetTop: 200, width: 130, height: 281.33 })
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: v })
})
await vasija('F2')
const caja = await page.evaluate(() => { const r = document.querySelector('.hoja-visor').getBoundingClientRect(); const m = document.querySelector('.hoja-visor .modal').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, hojaDentro: m.left >= r.left - 0.5 && m.right <= r.right + 0.5 && m.top >= r.top - 0.5 && m.bottom <= r.bottom + 0.5 } })
console.log('Con zoom 3 mirando (120,200) 130×281 → la hoja ocupa', JSON.stringify(Object.fromEntries(Object.entries(caja).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v]))))
await opcion('Sideport norte').click(); await listo()
await page.evaluate(() => { delete window.visualViewport })
await page.getByRole('button', { name: /Dar por revisado el Rack 3/ }).click(); await espera(300)
console.log('Rack 3:', (await page.locator('.insp-lista').innerText()).replace(/\s+/g, ' '))

// --- Rack 8: muchas sideport, para que no quepan en el casillero (anexo)
await rack(8); await plano('Alimentación')
for (const f of 'DEFGHIJKLMNO') for (const c of [2, 5, 7]) { await vasija(f + c); await opcion('Sideport norte').click(); await opcion('Sideport sur').click(); await listo() }
await page.getByRole('button', { name: /Dar por revisado el Rack 8/ }).click(); await espera(200)
// --- Rack 10: la tapa existe solo en 10, 11 y 12
await rack(10); await vasija('F6')
console.log('¿Tapa en Rack 10?', await opcion('Tapa').count() === 1 && await pieza('tapa').count() === 1)
await pieza('tapa').locator('text').click(); await pieza('pitting').locator('text').click(); await espera(150)
console.log('Rack 10, marcado:', (await page.locator('.modal .insp-opciones button.on').allInnerTexts()).join(' · '))
await page.screenshot({ path: 'shot_fugas_7_hoja_tapa.png' }); await listo()
await page.getByRole('button', { name: /Dar por revisado el Rack 10/ }).click(); await espera(200)
await rack(1); await vasija('F6'); console.log('¿Tapa en Rack 1?', await opcion('Tapa').count() + await pieza('tapa').count() > 0); await listo()
await page.getByRole('button', { name: /Dar por revisado el Rack 1$/ }).click(); await espera(200)
console.log('Estado:', (await page.locator('.insp-estado').innerText()).replace(/\s+/g, ' '))

// --- Firmas
await page.getByRole('button', { name: /Terminar: firmar y enviar/ }).click(); await espera(400)
console.log('Vista previa, Rack 03:', (await page.locator('.insp-previa details').nth(1).locator('tr.con').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '))
console.log('Sin cuenta, ¿se ofrece el PDF en el paso 2?', await page.getByRole('button', { name: /Ver la pauta llena/ }).count() > 0)
await page.locator('input[placeholder*="460175067"]').fill('460180001'); await page.locator('h3', { hasText: 'Firmas de los mantenedores' }).click(); await espera(300)
await ctx.setOffline(true)  // sin señal: la firma tiene que quedar igual
console.log('Zoom antes de firmar:', await meta())
await page.locator('.insp-firma').nth(0).getByRole('button', { name: 'Firmar' }).click(); await espera(300)
console.log('Zoom mientras se firma:', await meta(), '| título:', await page.locator('.firma-hoja .modal-head b').innerText())
await firmarConDedo()
console.log('Firma con el DEDO → pixeles con tinta:', await tinta(), '| «Guardar firma» habilitado:', await page.getByRole('button', { name: 'Guardar firma' }).isEnabled())
await page.screenshot({ path: 'shot_fugas_8_firma.png' })
await page.getByRole('button', { name: 'Borrar', exact: true }).click(); await espera(150)
console.log('Tras «Borrar»:', await tinta(), 'pixeles')
await firmarConDedo(); await page.getByRole('button', { name: 'Guardar firma' }).click(); await espera(700)
console.log('Zoom al cerrar la firma:', await meta())
await page.locator('.insp-firma').nth(1).locator('input').fill('Ignacio Castro')
await page.locator('.insp-firma').nth(1).getByRole('button', { name: 'Firmar' }).click(); await espera(300)
await firmarConDedo(); await page.getByRole('button', { name: 'Guardar firma' }).click(); await espera(700)
console.log('Firmas SIN señal:', (await page.locator('.insp-firma.ok').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '), '| subidas hasta ahora:', tablas.fuga_firmas.length)
await ctx.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event('online'))); await espera(4000)
console.log('Con señal de nuevo, firmas subidas:', tablas.fuga_firmas.length, '| tamaño de cada firma:', tablas.fuga_firmas.map((f) => String(f.firma).length + ' car.').join(', '))
await page.getByRole('button', { name: 'Enviar al supervisor para verificar' }).click(); await espera(500)

// --- Supervisor
await page.getByRole('button', { name: /Soy el supervisor/ }).click(); await espera(600)
await page.locator('input[type=email], input[autocomplete=username]').first().fill('prueba@unitedpipeline-sa.com')
await page.locator('input[type=password]').fill('clave-prueba')
await page.getByRole('button', { name: /Entrar|Ingresar/ }).click(); await espera(1500)
console.log('¿Pide cargar la pauta en blanco?', await page.locator('text=Falta cargar una vez la pauta').count() > 0)
console.log('Firmas que ve el supervisor:', (await page.locator('.insp-firmaron small').allInnerTexts()).join(' | '))
await page.locator('.insp-aviso').first().fill('1000123456')
console.log('OT que ve el supervisor:', await page.locator('input[placeholder*="460175067"]').inputValue())
console.log('Casilleros en la tabla de avisos:', (await page.locator('.mat-tabla td b').allInnerTexts()).filter((t) => !/^\d+$/.test(t)).join(' · '))
console.log('Línea de TR e I:', (await page.locator('p.hint', { hasText: 'TR' }).first().innerText()).replace(/\s+/g, ' '))
// el nombre del supervisor se escribe (21-12)
await page.locator('.insp-supervisor-nombre').fill('Juan Pérez Soto')
// trabajo adicional: 6 filas → 4 en la tabla de la pauta y 2 en el anexo
const TRABAJOS = [
  ['Rack 05 - Flange', 'Perno suelto en flange medio', 'Alta', 'S', 'Reapretar pernos y cambiar empaquetadura', '10009998881'],
  ['Rack 02 - Victaulic', 'Corrosión en la abrazadera norte de la vasija C4, con pérdida de pintura y óxido avanzado en todo el contorno, se ve desde la pasarela del semi rack B', 'Media', 'N', 'Limpiar, aplicar anticorrosivo y evaluar cambio de la abrazadera completa en la próxima detención programada del rack', ''],
  ['Rack 07 - Manifold', 'Soporte del manifold BC2 doblado', 'Baja', 'S', 'Enderezar o cambiar soporte', ''],
  ['Rack 09 - Tapa', 'Tapa sin identificación', 'Baja', 'N', 'Rotular tapa', ''],
  ['Rack 11 - Brazo', 'Brazo con vibración', 'Media', 'S', 'Revisar abrazaderas', '10009998885'],
  ['Escalera rack 12', 'Peldaño suelto', 'Alta', 'S', 'Soldar peldaño', ''],
]
for (let i = 0; i < TRABAJOS.length; i++) {
  const [item, dano, prio, etiq, trab, notif] = TRABAJOS[i]
  await page.getByRole('button', { name: '+ Agregar trabajo adicional' }).click(); await espera(150)
  const t = page.locator('.insp-trabajo').nth(i)
  if (i === 0) { await t.scrollIntoViewIfNeeded(); await t.screenshot({ path: 'shot_fugas_11a_trabajo_vacio.png' }) }
  await t.locator('input[list]').fill(item)
  await t.locator('textarea').nth(0).fill(dano)
  await t.locator('.seg').nth(0).getByRole('button', { name: prio }).click()
  await t.locator('.seg').nth(1).getByRole('button', { name: etiq === 'S' ? 'Sí' : 'No' }).click()
  await t.locator('textarea').nth(1).fill(trab)
  if (notif) await t.locator('input[inputmode=numeric]').fill(notif)
}
console.log('Trabajos adicionales en pantalla:', await page.locator('.insp-trabajo').count(), '| aviso del anexo:', await page.locator('text=del trabajo 5 en adelante').count() > 0)
// quitar pide confirmación
await page.locator('.insp-trabajo').nth(5).getByRole('button', { name: 'Quitar' }).click()
console.log('Al tocar Quitar pregunta:', await page.locator('.insp-trabajo-quitar').count() > 0)
await page.locator('.insp-trabajo-quitar').getByRole('button', { name: 'No' }).click()
// el borrador no se pierde al salir del paso 3 y volver
await page.locator('.insp-pasos button').nth(1).click(); await espera(400)
await page.locator('.insp-pasos button').nth(2).click(); await espera(800)
console.log('Al volver al paso 3 siguen:', await page.locator('.insp-trabajo').count(), 'trabajos | 2° daño:', (await page.locator('.insp-trabajo textarea').nth(2).inputValue()).slice(0, 30), '| nombre del supervisor:', await page.locator('.insp-supervisor-nombre').inputValue(), '| 1er N° de aviso:', await page.locator('.insp-aviso').first().inputValue())
await page.locator('.insp-trabajo').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: 'shot_fugas_11_trabajo_adicional.png' })
// la pauta llena se puede mirar ANTES de firmar: sale como borrador
const [borrador] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Ver la pauta llena/ }).click()])
await borrador.saveAs('prueba_pauta_fugas_borrador.pdf')
console.log('Antes de firmar el supervisor:', borrador.suggestedFilename(), fs.statSync('prueba_pauta_fugas_borrador.pdf').size, 'bytes')
const sup = () => page.locator('.insp-supervisor')
console.log('Sector del supervisor, antes:', (await sup().innerText()).replace(/\s+/g, ' '), '| ¿firma a la vista?', await sup().locator('img').count() > 0)
await page.screenshot({ path: 'shot_fugas_9_supervisor.png', fullPage: true })
await page.locator('.insp-supervisor-vacia').click(); await espera(300)   // se firma tocando el recuadro
await firmarConDedo(); await page.getByRole('button', { name: 'Verificar y firmar' }).click(); await espera(1200)
console.log('Sector del supervisor, después:', (await sup().innerText()).replace(/\s+/g, ' '), '| ¿firma a la vista?', await sup().locator('img').count() > 0)
await sup().scrollIntoViewIfNeeded(); await page.screenshot({ path: 'shot_fugas_10_supervisor_firmado.png' })
const v = tablas.fuga_verificaciones[0] ?? {}
console.log('Guardado en la verificación: por', v.verificado_por, '| trabajos', (v.trabajos ?? []).length, '|', (v.trabajos ?? []).map((t) => `${t.item}/${t.prioridad}/${t.etiquetado}/${t.notificacion || '—'}`).join(' · '))
console.log('Firma del supervisor guardada con el nombre:', tablas.fuga_firmas.filter((f) => f.rol === 'supervisor').map((f) => `${f.nombre} (${f.inicial})`).join(', '))
console.log('Estado final:', (await page.locator('.insp-estado').innerText()).replace(/\s+/g, ' '))
const [bajada] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Descargar la pauta/ }).click()])
await bajada.saveAs('prueba_pauta_fugas.pdf')
console.log('PDF:', bajada.suggestedFilename(), fs.statSync('prueba_pauta_fugas.pdf').size, 'bytes')
// --- REABRIR (22-12): «el punto está bloqueado, no se puede hacer modificaciones»
const limpio = async (l) => (await l.innerText()).replace(/\s+/g, ' ')
const cuenta = async () => (await page.locator('.insp-estado b').first().innerText())
await page.locator('.insp-pasos button').nth(0).click(); await espera(500); await rack(6)
const antes = await cuenta()
await page.locator('.insp-venteos button').first().click(); await espera(400)
console.log('Cerrada, al tocar un punto:', await limpio(page.locator('.modal')), '| fugas antes/después:', antes, await cuenta())
await page.screenshot({ path: 'shot_fugas_14_punto_bloqueado.png' })
await page.locator('.modal-x').click(); await espera(300)
await vasija('R5'); console.log('Cerrada, dentro de la vasija avisa:', await page.locator('.modal .insp-bloqueada').count() > 0)
await page.locator('.modal .insp-bloqueada').getByRole('button', { name: 'Reabrir para corregir' }).click(); await espera(900)
const cajaPregunta = await page.locator('.borrar-confirma').first().boundingBox()
console.log('Confirmación al reabrir:', await limpio(page.locator('.borrar-confirma').first()), '| ¿a la vista?', cajaPregunta.y > 40 && cajaPregunta.y + cajaPregunta.height < 844, `(y ${Math.round(cajaPregunta.y)} a ${Math.round(cajaPregunta.y + cajaPregunta.height)})`)
await page.screenshot({ path: 'shot_fugas_15_reabrir.png' })
sinPermiso = true; const copia = JSON.stringify(tablas.fuga_verificaciones)
await page.getByRole('button', { name: 'Sí, reabrir' }).click(); await espera(900)
console.log('Sin permiso en la base:', await limpio(page.locator('p.memb-aviso').first()))
sinPermiso = false; tablas.fuga_verificaciones.splice(0, 99, ...JSON.parse(copia))
await page.getByRole('button', { name: 'Sí, reabrir' }).click(); await espera(1200)
console.log('Al reabrir vuelve arriba:', await page.evaluate(() => document.body.scrollTop) === 0)
console.log('Reabierta:', await limpio(page.locator('.insp-estado')), '|', await limpio(page.locator('p.memb-aviso').first()))
await rack(6); await page.locator('.insp-venteos button').first().click(); await espera(400)
console.log('Fugas después de tocar el mismo punto:', await cuenta(), '| ¿sale el aviso de bloqueo?', await page.locator('.insp-bloqueada').count() > 0)
await page.evaluate(() => { document.body.scrollTo(0, 0); window.scrollTo(0, 0) }); await page.screenshot({ path: 'shot_fugas_16_reabierta.png' })
await page.locator('.insp-pasos button').nth(2).click(); await espera(1000)
console.log('Paso 3 reabierta, supervisor:', await limpio(sup()), '| ¿firma vieja a la vista?', await sup().locator('img').count() > 0,
  '| nombre:', await page.locator('.insp-supervisor-nombre').inputValue(), '| avisos:', (await page.locator('.insp-aviso').evaluateAll((x) => x.map((i) => i.value || '—'))).join(','), '| trabajos:', await page.locator('.insp-trabajo').count())
const [b2] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Ver la pauta llena/ }).click()])
await b2.saveAs('prueba_pauta_fugas_reabierta.pdf'); console.log('PDF mientras está reabierta:', b2.suggestedFilename())
await page.locator('.insp-supervisor-vacia').click(); await espera(300)
await firmarConDedo(); await page.getByRole('button', { name: 'Verificar y firmar' }).click(); await espera(1200)
const [b3] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Descargar la pauta/ }).click()])
await b3.saveAs('prueba_pauta_fugas_corregida.pdf')
console.log('Firmada de nuevo:', b3.suggestedFilename(), '|', await limpio(page.locator('.insp-estado')), '| en la base: reabierta', tablas.fuga_verificaciones.find((f) => !f.anulada)?.reabierta, '| firmas de supervisor guardadas:', tablas.fuga_firmas.filter((f) => f.rol === 'supervisor').length)
// con cuenta, el paso 2 también ofrece la pauta
await page.locator('.insp-pasos button').nth(1).click(); await espera(500)
console.log('Con cuenta, ¿se ofrece el PDF en el paso 2?', await page.getByRole('button', { name: /pauta.*PDF/ }).count() > 0)
// --- la semana anterior que quedó sin cerrar
await page.evaluate(() => { document.body.scrollTo(0, 0); window.scrollTo(0, 0) }); await espera(300)
const pend = page.locator('.insp-pendiente')
console.log('Aviso de semana sin cerrar:', await pend.count() ? (await pend.first().innerText()).replace(/\s+/g, ' ') : 'NO APARECE')
await page.screenshot({ path: 'shot_fugas_12_pendiente.png' })
await pend.first().getByRole('button', { name: /Abrir la/ }).click(); await espera(900)
console.log('Al abrirla:', (await page.locator('.insp-anterior').innerText()).replace(/\s+/g, ' '), '| estado:', (await page.locator('.insp-estado').innerText()).replace(/\s+/g, ' '))
console.log('¿Se mezcla con esta semana? fugas que muestra:', (await page.locator('.insp-estado b').first().innerText()))
await page.locator('.insp-pasos button').nth(2).click(); await espera(900)
await page.getByRole('button', { name: /Anular esta inspección/ }).click(); await espera(200)
console.log('Confirmación al anular:', (await page.locator('.borrar-confirma').last().innerText()).replace(/\s+/g, ' '))
await page.getByRole('button', { name: 'Sí, anular' }).click(); await espera(1200)
console.log('Después de anular:', (await page.locator('.insp-estado .insp-chip').innerText()), '|', (await page.locator('p.memb-aviso').first().innerText()).replace(/\s+/g, ' '))
// una anulada por error también se reabre
await page.locator('.insp-pasos button').nth(2).click(); await espera(500)
await page.getByRole('button', { name: 'Reabrir para corregir' }).click(); await espera(200)
await page.getByRole('button', { name: 'Sí, reabrir' }).click(); await espera(1200)
console.log('Anulada y reabierta:', await limpio(page.locator('.insp-estado')))
await page.getByRole('button', { name: /Volver a esta semana/ }).click(); await espera(1000)
console.log('Reabierta de otra semana, ¿vuelve el aviso de sin cerrar?', await page.locator('.insp-pendiente').count() > 0)
await page.locator('.insp-pendiente').first().getByRole('button', { name: /Abrir la/ }).click(); await espera(900)
await page.locator('.insp-pasos button').nth(2).click(); await espera(900)
await page.getByRole('button', { name: /Anular esta inspección/ }).click(); await espera(200)
await page.getByRole('button', { name: 'Sí, anular' }).click(); await espera(1200)
await page.getByRole('button', { name: /Volver a esta semana/ }).click(); await espera(1000)
console.log('Al volver, ¿sigue el aviso de semana sin cerrar?', await page.locator('.insp-pendiente').count() > 0)
console.log('Cierre de esta semana:', (await page.locator('p.entrega-ok', { hasText: 'parte en blanco' }).first().innerText()).replace(/\s+/g, ' '))
await page.locator('.insp-semanas summary').click(); await espera(200)
console.log('Semanas anteriores:', (await page.locator('.insp-semanas').innerText()).replace(/\s+/g, ' '))
await page.evaluate(() => { document.body.scrollTo(0, 0); window.scrollTo(0, 0) }); await page.screenshot({ path: 'shot_fugas_13_cerrada.png' })
console.log('Hallazgos subidos:', tablas.avance_item.filter((x) => String(x.actividad).startsWith('inspfuga:') && x.hecho).length)
for (const e of escrituras) console.log('  ', e)
await browser.close(); await server.close()
