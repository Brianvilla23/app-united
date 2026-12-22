# App United — Estado del proyecto
_Última actualización: 13-10-2026_

> 👉 **Para retomar: leer primero `TRASPASO_OUTAGE_RACK3.md`.** El Rack 12
> cerró y el outage del **Rack 3** (también de EWS, no de Planta 0) ya está
> abierto en la app: ver la sección 10. Ahí están las trampas que ya costaron
> caro.

App móvil (PWA) para los supervisores de la Planta Desaladora United, Coloso.
Funciona offline en planta y se instala en el celular sin tienda de apps.

## 🔗 Accesos

| Qué | Dónde |
|---|---|
| **App online** | https://brianvilla23.github.io/app-united/ y https://app-united.pages.dev/ — las dos se publican solas desde `main` |
| Código | https://github.com/Brianvilla23/app-united (cuenta Brianvilla23) |
| Proyecto local | `C:\Users\braya\Desktop\app_united\` |
| Arrancar en local | doble-click `iniciar.bat` → http://localhost:5173 |

---

## ✅ Módulos terminados

### 1. Nuevo aviso
Formulario + genera **PDF = informe técnico para la OT** (folio `AV-AAAA-####`).
Campos: título, tipo (correctivo/preventivo/inspección/emergencia), prioridad,
zona (16 sectores de planta), equipo, descripción con "mejorar redacción" y dictado
por voz, modo de falla → sugiere materiales con código SAP, dotación, horas,
materiales, detención sí/no, fecha, fotos/video, correo de respaldo (siempre con
copia a brayan.villalobos.c@gmail.com).

### 2. Levantamiento de andamio
Acta + PDF (folio `AND-AAAA-####`). Lugar, uso, temporalidad (por días / solo por
el trabajo), cantidad de cuerpos, fecha, **tarjeta de andamio** (verde o roja —
la amarilla se sacó el 11-08-2026; el tipo la conserva para no romper actas
viejas ya guardadas —, inspeccionado por, próxima inspección), foto del andamio + foto de la tarjeta,
"¿se generó el subsecuente?" sí/no.

### 3. Diagrama de fugas
**Una hoja por rack** (23-09-2026, pedido de Brayan): el selector R1-R12 arriba
y, debajo, los tres planos del rack — **Alimentación · Descarga · Manifold**.
Antes eran "Vasijas / Manifold" y el plano de vasijas estaba fijo en
alimentación; el semi rack A/B salió de acá (sigue en el plano de tapas del
outage, que es donde se usa para leer). El título dice el rack con su planta:
"RACK 1 EWS".

⚠️ **Las fugas se guardan por lado.** La base lo soportaba desde la migración 2
(`marcas_fuga.lado` en la llave), pero la app marcaba todo como alimentación;
ahora la marca lleva su lado también en el celular (Dexie v15, que reescribe
las locales como alimentación, que es lo que eran).

**Manifold (11-08-2026)**: el plano de los 40 manifolds, marcando dónde filtra
en vez de qué se avanzó. Se toca un manifold → detalle con sus piezas → se
marca barra, stub end, **brazo** o tubing. Acá el brazo SÍ se registra: en el
outage no se marca, pero filtrar puede. En el plano general el manifold con
fuga queda amarillo con el número de piezas que filtran. Reusa el detalle del
outage con `modo="fuga"`. Se guarda en `avance_item` con
`actividad='fuga_manifold'`; el rack va en su **columna** desde la migración 7
(antes viajaba dentro del `item`, como `7-DE1`, porque la tabla no la tenía).

**Comentario por rack (11-08-2026)**: caja de texto libre al pie del
levantamiento, una por rack, para las anomalías que no caben en ninguna
casilla del diagrama. Queda firmada con quién y cuándo, y sincroniza para toda
la cuadrilla. También va en `avance_item` (`actividad='comentario_rack'`, con
su columna `rack`) y **no** en una tabla nueva a propósito: la cola de
subida se procesa en orden y se detiene al primer error, así que una tabla que
falte en Supabase dejaría trancados también los avisos y las tapas.

**Vasijas**: réplica fiel del plano "Vasijas lado Alimentación enumeradas" (**295 vasijas**,
Semi Rack A cols 1-8 / B cols 9-16, filas A-S). Selector **R1–R12**.
Vista Semi Rack A / B / Todo (para que se lea bien en celular).
Se toca una vasija → detalle → se marca el componente con fuga (queda **amarillo**):
victaulic norte/sur, sideport norte/sur, tapón, canastillo.
Modelo de cañería fiel al plano: 1 victaulic entre vasijas contiguas, **spool**
(victaulic + tubo + victaulic) solo contra el **manifold central**, la cañería
no cruza el poste.

### 📐 Regla de orden en DESCARGA
En descarga el plano va espejado, así que el **Semi Rack B queda a la izquierda**
y se nombra y se lista **primero**: `B, A`. Vale para TODOS los diagramas de ese
lado — selectores de semi rack, bloques de venteos, listas y PDF. Sale de una
sola función, `ordenSemiRacks(espejo)` en `rackLayout.ts`; antes cada pantalla
tenía el orden escrito a mano y los selectores quedaban al revés del dibujo.
En alimentación sigue siendo `A, B`.

### 4. Estado de tapas
**Vive dentro del Outage** (11-08-2026): se saca del menú principal y de las
pestañas del levantamiento, porque ahí mostraba siempre el retiro de
alimentación — la actividad 1 del outage — y era el mismo dato dos veces. Se
entra por sus 4 actividades (retiro e instalación, por lado), cada una con su
propio registro. Mismo esquema del rack. **Solo 2 colores**: 🟠 ámbar = agripada/rodada · 🟢 verde = retirada.
Detalle = cabeza Protec realista: **3 seguros triples** (arcos) + **3 pernos parker**
(círculos 1-2-3), se tocan individualmente y quedan en ámbar; los sanos se atenúan.
Tocar el borde = tapa completa agripada. El color del rack se calcula solo.
**Data cargada**: turno noche 21/07/2026, OT 419375139, Rack 12
(K10 agripada; J4/J9/J12/J14/J16 pernos rodados; resto chequeado OK).

### 5. Extras
- **Guardados**: lista unificada de avisos y andamios, con descarga de PDF.
- **PDF de todo** (11-08-2026): cada diagrama tiene su botón `PDF`, con la
  misma regla que ya traía el de tapas — el papel sale del **mismo SVG que se
  ve en pantalla** (`svg2pdf`), no de una captura ni de un redibujo, así no se
  pueden desincronizar. `src/pdfDiagrama.ts` es el molde común: encabezado,
  diagrama, leyenda y una hoja 2 con el detalle y el comentario del rack.
  Hoja A3 apaisada para los planos de 295 vasijas (en A4 no se leen) y A4
  vertical para manifolds y venteos. Van **comprimidos**: sin eso el plano de
  manifolds pesaba 1,5 MB y no se manda por WhatsApp; comprimido queda en 96 KB.
  Los planos viven en un solo lugar cada uno — `PlanoRack`, `PlanoManifolds`,
  `PlanoVenteos` — y los usan pantalla y PDF.
- **Botón de atrás del teléfono** (arreglado 11-08-2026): cada pantalla y cada
  modal empuja **una capa** (`src/navegacion.ts`), y cada "atrás" cierra la de
  arriba. Antes se guardaba UNA sola pantalla de retorno: al entrar dos niveles
  (menú → outage → actividad) el segundo atrás se quedaba pegado y el tercero
  **cerraba la app**. Los botones ‹ y ✕ de la app también pasan por el
  historial (`volver()`), así el gesto del teléfono y los botones hacen lo mismo
  y no se desalinean. Los modales usan `useModal`, que engancha abrir/cerrar a
  la misma pila.
- **PWA instalable** + **auto-actualización** (revisa versión nueva cada 60 s y se
  actualiza sola). ⚠️ Cada celular debe tomar UNA vez la versión del 22-07 en
  adelante (abrir en incógnito o reinstalar); después ya se actualiza solo.

---

## 6. Trazabilidad — identidad, modo de uso e historial ✅

- **Modo de uso** (11-08-2026): al entrar, además del nombre se elige **Solo
  mirar** o **Registrar avance**, y queda guardado en ese celular
  (`united_modo`). En "solo mirar" se ve todo el avance y se descargan los PDF,
  pero no se puede tocar nada: sin botones de acción, el comentario del rack en
  solo lectura y las funciones de escritura cortadas por si acaso. La barra de
  identidad cambia de color para que se note. Se cambia con "cambiar", al lado
  del nombre.
  ⚠️ **Esto NO es seguridad**: no hay login y la clave de Supabase va dentro del
  JS publicado, así que quien sepa lo que hace escribe igual. Lo que evita es lo
  que pasa de verdad en planta — que alguien que entró a mirar el avance toque
  una vasija sin querer. Control de acceso real recién con el módulo de login
  (RLS por `auth.uid()` en vez de acceso libre al rol anon).

- **"¿Quién sos?"**: se pregunta el nombre la primera vez en cada celular
  (`src/identidad.ts`, guardado en localStorage). Antes de esto, TODO salía
  firmado como "B. Villalobos" porque estaba hardcodeado en 3 archivos.
  El nombre firma avisos, actas y cada marca; se cambia desde la barra superior.
- **Historial**: cada marca de tapa o fuga deja un registro
  (quién · qué vasija · qué hizo · cuándo). Se ve en un panel plegable
  al pie del diagrama, filtrado por rack, y sincroniza para toda la cuadrilla.
- Verificado end-to-end en local: nombre → marcar perno → registro correcto → panel.

---

## 7. Base compartida ✅ (25-07-2026, funcionando)

Se decidió quedarse con la **cuenta nueva** (`brayan.villalobos.castill@gmail.com`),
org **United** → proyecto **"Planta Desaladora"** = `egxgxejgcohzwuoqhald`.
NO se tocó `brayan-metas`. El proyecto `app-united` de la cuenta vieja queda
pausado y sin uso.

`sql/01_esquema.sql` ya corrió: existen `avisos`, `andamios`, `marcas_fuga`,
`estado_tapas`, `historial` + índice + políticas RLS. Es idempotente.

**Verificado end-to-end contra la base real:**
- Las 5 tablas leen y escriben con la clave anon (200/201).
- Los arrays `jsonb` hacen round-trip correcto (crítico para `pullTapas`).
- El outbox drenó solo: **Rack 12 sincronizado, 63 vasijas**, con K10 agripada
  y J4/J9/J12/J14/J16 con pernos rodados, OT 419375139.
- Marcar una tapa genera el registro de historial con el nombre correcto y sube.

_Los 126 items que había en el outbox eran seeds repetidos de sesiones previas;
los upserts los colapsaron a las 63 filas reales._

⚠️ **Nota de seguridad**: sin login, las políticas RLS dan acceso total al rol
`anon`, y esa clave va embebida en el JS publicado. Aceptable para un tool interno;
cuando exista el módulo de login hay que cambiarlas por políticas con `auth.uid()`.

---

## 8. Tapas v2 — colores, avance, PDF y lado descarga ✅ (27-07-2026)

- **Avance**: % de tapas extraídas sobre las **295 vasijas** del rack (no sobre las
  registradas). Al 27-07 va en **56,6 % — 167 de 295**.
- **6 colores, uno por estado** (antes eran 2). Si una tapa tiene varias
  fallas manda **la más grave**: aislada › tapa agripada › seguros › pernos ›
  pendiente de retiro.
- **Pendiente de retiro** 🟣 (11-08-2026): salieron los seguros triples y los
  pernos parker, pero la tapa sigue adentro. No es falla ni está retirada, así
  que no suma al avance. Se marca con el interruptor de abajo del esquema.
  **En el retiro ya no va la vasija aislada**: ese interruptor pasa a ser el de
  pendiente de retiro, y la aislada queda solo en la instalación.
  Verificado: 15 + 0 + 24 + 167 = 206 registros. El único con seguros también
  tiene la tapa agripada, por eso "Seguros triples" marca 0.
- **Tapas aisladas**: nuevo estado, se marca desde el detalle de la tapa.
- **PDF A4 vertical vectorial** (`src/pdfTapas.ts`, no es captura de pantalla),
  copiando el formato de la hoja de levantamiento que se usa en planta
  (referencia: foto "RACK 4 · LADO DESCARGA"): título arriba, el rack completo en
  UNA página con postes y cañerías, y la **leyenda abajo**. Hoja 2 = pendientes
  agrupados por tipo, en dos columnas.
- Colores: 🔵 aislada · 🔴 tapa agripada · 🟡 seguros · 🟠 pernos · 🟢 retirada.
- **Dos planos**: alimentación y descarga. Cada vasija tiene una tapa por extremo
  y son piezas distintas, así que **cada lado guarda sus propios registros**.
  El plano de descarga es el espejo: columnas 16→1 y Semi Rack B a la izquierda.
  Derivado y **verificado contra `Vasijas lado Descarga enumeradas.pdf`**,
  incluida la fila C que es la asimétrica (C16→C2, sin C1).
- **Sin selector de rack** en tapas: solo se interviene el Rack 12.
- En la app: título `RACK 12 · LADO X` arriba, leyenda abajo (con descripción y
  conteo), y la vista "Todo" ahora **entra completa** sin scroll horizontal.
  ⚠️ En celular de 375 px, "Todo" deja las vasijas en 9 px — sirve de panorama,
  no para leer. Para trabajar están las vistas Semi Rack A / B (18 px). El PDF es
  el formato legible de verdad.

### Migración de datos (hecha, sin pérdida)
- Respaldo previo en `respaldos/20260727_1652/` (206 tapas + 539 de historial).
- `sql/02_lado_y_aislada.sql` agrega `lado` y `aislada` y cambia la PK a
  (lado, rack, vasija). Solo **agrega** columnas con default; no reescribe filas.
- Post-migración verificado: 206 registros intactos, todos en `alimentacion`.
- Dexie v11 migra el celular preservando los datos (ojo: las migraciones
  anteriores usaban `.clear()`, esta **no**).

---

## 9. Outage Rack 12 — la secuencia completa ✅ (29-07 al 10-08-2026)

Pestaña propia con **las 14 actividades del outage en su orden de ejecución**
(fuente: hojas manuscritas de Brayan + planos de Planificación, en
`src/actividades.ts`). Cierra con la prueba de alta: el 11-08 se sacaron
"Chequeo general" y "Entrega de rack", que no tenían avance guardado.
Cada una muestra su avance y su diagrama; el candado
**avisa** el orden pero no lo impone, porque en terreno las cuadrillas se
traslapan y la app no puede impedir registrar lo ya hecho.

Todo el avance vive en **una sola tabla**, `avance_item` (`sql/03`), con
`datos jsonb` libre para lo particular de cada actividad. Agregar una actividad
es elegir su tipo en el catálogo, no programar una pantalla.

| Tipo de diagrama | Qué dibuja |
|---|---|
| `tapa` | plano de 295 con seguros y pernos (reusa el módulo de tapas) |

| `simple` | plano de 295, se toca y queda hecho |
| `manifold` | los 40 manifolds sobre el plano real |
| `venteo` | los 6 venteos del rack |
| `fugas` | pruebas de presión de baja y alta |

### Manifolds: el diagrama ES el plano
Redibujarlo a mano nunca iba a quedar idéntico, así que la app muestra el PDF
de Planificación recortado y cuantizado (`public/manifold_descarga.png`, 83 KB)
con las 40 zonas tocables encima. El SVG vectorial del plano pesaba 1,17 MB.

### Detalle de manifold: pieza por pieza ✅ (10-08)
Tocar un manifold abre su detalle: el recorte del plano ampliado, con sus
piezas marcables una por una. Qué se marca depende de la actividad:

| Actividad | Piezas |
|---|---|
| Codificación de manifold y tubing | manifold · stub end · tubing |
| **Retiro de manifold** | **solo stub end** — sale entero y el tubing se cambia, lo que hay que dejar registrado es que ninguno se quedó atrás |
| Instalación de manifold | stub end · manifold · tubing |

El **stub end** es el octágono ámbar y el **tubing** es la manguerita amarilla
del extremo.

⚠️ **La barra celeste NO es el tubing: es el BRAZO**, la pieza que va al cuerpo
central del manifold. Son repuestos distintos (MF6 Brazo vs MF7 Tubing en el
catálogo SAP). Estuvo al revés hasta que Brayan lo corrigió el 11-08. El brazo
**no se marca** en las actividades del outage: queda dibujado y ubicado en
`manifoldDetalle.ts` por si más adelante hay que registrarlo.

- Las zonas **no se estimaron a ojo**: `scripts/gen_manifold.py` las saca de la
  geometría vectorial del PDF filtrando por color de relleno, y genera
  `src/manifoldDetalle.ts` + `public/manifold_detalle.png` (28 KB).
- El plano trae hasta 4 copias encimadas de cada pieza (copia-pega del CAD).
  Deduplicadas dan **295 stub end, 295 brazos y 295 tubing: uno por vasija del
  rack**, y el script lo verifica en los 40 manifolds antes de escribir nada.
- Por eso cada pieza sabe a qué vasija sirve: en terreno se marca "el tubing de
  la D14", no "el tercero de la izquierda". La fórmula de nombrado
  (`vasijaDeParte`) se comparó pieza por pieza contra la del generador.
- Los 40 manifolds se dibujan igual salvo qué vasijas existen en su fila y de
  qué lado queda la columna verde: **7 recortes cubren los 40**.
- El avance cuenta **piezas y no manifolds** — instalar los 295 stub end es
  trabajo real y tenía que verse en la barra. Instalación = 630 piezas,
  codificación = 335.
- Al marcar se lee de la base dentro de la transacción y no de la pantalla: dos
  toques seguidos se pisaban y se perdía la primera marca.
- ⚠️ Si en `codificacion` quedó algún ítem viejo con `hecho: true` y
  `datos: {}` (del modo anterior, marcar el manifold entero), se ve verde pero
  aporta 0 a la barra de piezas. Hoy no hay ninguno así.

### Pruebas de presión ✅ (10-08)
`prueba_baja` y `prueba_alta` tienen su propio diagrama — **no** el módulo de
fugas del rack, que marca victaulic y sideports del spool, que no es lo que se
revisa acá. Cada vasija queda **sin revisar · revisada sin fuga (verde) · con
fuga (amarillo)**, y al abrirla se marca dónde filtra:

- **Baja**: tapón, tapa, interconector.
- **Alta**: esos tres y, solo en descarga, manifold, stub end y tubing.
- Los **venteos van aparte** porque son del semi rack y no de una vasija: fila
  propia bajo el plano, con los del lado que se esté revisando.
- Supuesto a confirmar con Brayan: se ofrecen **todos** los venteos del lado en
  las dos pruebas (en descarga son 4: 2 de alta y 2 de baja).

### ⚠️ El local escribe en la base REAL
`src/supabase.ts` trae la URL y la clave anon fijas, así que `npm run dev`
sincroniza contra la base que usa la cuadrilla en planta. `screenshot.mjs` y
`screenshot_online.mjs` cortan Supabase (`ctx.route(...supabase.co...)`) y dejan
el nombre puesto: **cualquier script nuevo tiene que hacer lo mismo** o deja
marcas falsas sobre el rack.

---

## 10. Dos racks: el outage del Rack 3 ✅ (22/23-09-2026)

El Rack 12 terminó y Brayan pidió abrir el **Rack 3**, que también es de EWS
(no de Planta 0: hay documentos de un "Rack 3 Planta Cero" que son de otro rack
con el mismo número). Confirmó que es **igual al 12** —295 vasijas, 40
manifolds, 6 venteos y las mismas 14 actividades—, así que los diagramas se
reusan tal cual. El manifold sí cambia: es **flexible**, con la misma forma que
el de PVC.

- **`src/rackOutage.ts`**: el catálogo de racks (`RACKS_OUTAGE`), el rack activo
  por contexto (`useRack`) y el cierre del outage. Agregar un rack es agregar
  una línea ahí; el primero de la lista es el que está en curso.
- **El menú muestra una tarjeta por rack**, con el cerrado abajo y marcado.
- **La tapa del Rack 3 no lleva seguros triples ni pernos parker** (ahí está la
  diferencia con el 12): su retiro es **un toque y queda retirada**, sin abrir
  el detalle pieza por pieza, y la leyenda y el PDF muestran solo ese estado.
  Va por rack en `retiroTapas: 'simple' | 'detallado'`. La **instalación** sí es
  igual en los dos: tapón al centro y shim en milímetros.
- **`avance_item` ahora tiene `rack`** (migración `sql/07`, corrida el 22-09).
  La llave pasó a `(actividad, lado, rack, item)` y los 969 registros del Rack
  12 quedaron donde estaban (`default 12`). De paso, el rack que viajaba dentro
  del ítem (`fuga_manifold` = "7-DE1", `comentario_rack` = "12") se mudó a la
  columna. Lo mismo hace la versión 14 de Dexie en el celular.
- **Cierre del outage**: un rack terminado NO se rellena ítem por ítem —eso
  inventaría registros que nadie marcó, por ejemplo 295 vasijas "revisadas sin
  fuga" en una prueba que sí tuvo fugas. Se guarda **una** marca de cierre
  (`outage_cerrado`): el rack se ve al 100%, cada actividad queda con el chip
  "✓ cerrada" y el rack pasa a solo lectura, con el porcentaje real de lo que
  alcanzó a registrarse a la vista. Se puede reabrir.
- **Se sacó el seed de tapas** (`src/seedTapas.ts`): reinyectaba el snapshot del
  21/07 en cada celular nuevo (63 filas con `creado_por = 'Turno noche 21/07'`).
  Con dos racks eso era pólvora; los datos ya viven en Supabase.
- 🔴 **Bug que trajo el segundo rack: lo marcado se veía desaparecer.**
  Supabase corta **toda respuesta en 1.000 filas**. Con un solo rack no se
  notaba (965 tapas), pero al abrir el Rack 3 las tablas pasaron las 1.000 y el
  pull traía solo las primeras mil; como el pull **borra lo local y lo
  reemplaza**, al minuto se borraban de la pantalla marcas que en la base
  estaban intactas. Arreglado paginando de a mil (`bajarTabla` en `sync.ts`,
  con `order` obligatorio para que las páginas no se pisen). Medido: la versión
  con el bug bajaba 1.000 filas (35 tapas del Rack 3); la corregida, las 1.045.
  **Regla: cualquier `select('*')` que reemplace datos locales tiene que
  paginar.**
- Probado de verdad con las dos versiones: se compiló la anterior, se marcó
  avance del Rack 12 y se sirvió la nueva **en el mismo origen** para que
  corriera la migración v13→v14 del IndexedDB. Los 17 chequeos pasaron: el
  avance viejo sobrevivió, el Rack 3 entra en cero y no se mezcla, y el cierre
  deja el rack de solo lectura.

---

## 11. Membranas: el escáner entra al carguío ✅ (23-09-2026)

Brayan pasó el proyecto **escáner de membranas** de United
(`escaner-membranas.pages.dev`, Cloudflare Pages + D1) para meterlo acá, y
decidió que va **dentro de la actividad "Carguío de membrana"** del outage: la
vasija ya está en el plano, así que tocarla abre sus 7 membranas.

- **Cada vasija lleva 7 membranas**: las 4 del fondo son C6 y las 3 del lado mar
  son C5. Se escanean en el orden en que se instalan, de la **posición 7 a la
  1**. Catálogo de modelos igual al del escáner (LG SW 440 R / 400 SR / 400 R
  G2 · SWC6-LD / SWC5-LD), en `src/membranas.ts`.
- **Se guardan en `avance_item.datos`**, sin tabla nueva: la vasija queda
  `hecho` con las 7 puestas, y el avance de la actividad se mide en membranas
  (295 × 7 = **2.065**), no en vasijas. En el plano, vasija completa en verde y
  a medio cargar en ámbar.
- **La serie no se puede repetir**: avisa si ya está en otra posición de la
  misma vasija o en otra vasija del rack.
- **El lector de códigos NO se reescribió**: se copiaron `lector.js` y
  `zxing.js` del escáner a `public/vendor/` y se cargan recién al abrir la
  cámara (350 KB que no tienen por qué pesar en cada arranque). Ese lector ya
  venía afinado para estas etiquetas: prueba el **canal rojo** además del de
  luminancia porque la "G2" naranja impresa sobre las barras borra la lectura
  normal, y usa BarcodeDetector nativo con ZXing de respaldo. También lee
  **desde una foto** y permite escribir la serie a mano.
- **Planilla**: botón que baja un CSV (`;` + BOM, Excel lo abre directo) con una
  fila por membrana — rack, vasija, posición, tipo, marca, modelo, serie, cómo
  se registró, quién y cuándo.
- **Simbologías** (ampliadas el 23-09 a pedido de Brayan): lineales **Code 128,
  Code 39 y Code 93** y bidimensionales **QR, Data Matrix, PDF417 y Aztec**.
  Codabar, ITF y EAN/UPC siguen fuera a propósito: con fotos borrosas dan
  lecturas falsas. Un 2D se acepta con una sola lectura (trae corrección de
  error propia); un lineal que no sea Code 128 pide leerlo dos veces igual.
  ⚠️ **Aztec solo donde el teléfono lo traiga nativo** (Android): el ZXing que
  viene con el lector incluye QR, Data Matrix y PDF417, pero no Aztec.
- ⚠️ La cámara **exige HTTPS**: en la app publicada funciona; en local, solo por
  `localhost`.
- Lo que **no** se trajo: los registros que ya están en la base D1 del escáner y
  la exportación a `.xlsx`. La app del escáner sigue publicada aparte.

### Marca: rojo United rgb(192,0,0)
Por decisión de Brayan (23-09) toda la app pasó al rojo corporativo del escáner
—`--accent: #c00000`— y al **logo nuevo** (1738×595 con fondo transparente, el
mismo `logo-united.png` del escáner) en vez del de 179×60 sacado del Excel. El
chip de "en línea" quedó verde a propósito: con el acento en rojo se leía como
alarma.

---

## 12. Planificación: proyectos y entrega de turno ✅ (25-09-2026)

Del cuaderno de Brayan (foto del 25-09): *Planificación → acceso con correo y
clave · Entrega de turno · Proyectos · actividades pendientes/completadas con
seguimiento y rango de fecha · cargar actividades y subtareas y tachar las
completadas · exportar la planilla en PDF o Excel*.

- **Es la única pantalla con cuenta.** El resto de la app sigue entrando sin
  registrarse: la cuadrilla marca tapas, fugas y membranas como siempre. Acá va
  Supabase Auth (correo y clave), y **quién entra lo dice la tabla
  `plan_editores`**, no la pantalla: son permisos de verdad, por RLS. Si alguien
  abre esta pantalla sin estar en la lista, la base no le devuelve ni una fila.
- **Proyectos** (`sql/09`): los 7 del cuaderno — Acueducto, Soporte de rack,
  Tapas Protec USA, Manifold desarmable, Tubing, Brazo y Sala eléctrica. Cada
  uno con sus **actividades y subtareas** (`plan_tareas`, el padre es la
  actividad), con estado, desde/hasta y seguimiento. **Tachar es marcar**: la
  completada queda tachada, como en el papel.
- **Entrega de turno**: el supervisor la llena **sin cuenta**, desde el menú
  principal, y funciona sin señal (se va por la cola de subida). En la base
  `entregas_turno` deja **insertar a cualquiera y leer solo a los editores** —
  por eso queda además una copia local, para que el supervisor pueda releer y
  reimprimir lo que entregó desde ese celular. En Planificación se ven todas,
  se abre el detalle, se baja **el PDF de una** o **el Excel (CSV) de todas**.
- **Formato oficial (26-09)**: la entrega de turno dejó de ser texto libre y
  tomó la forma del formato de United **PYC-EG-MEL-6001-01**: antecedentes
  (fecha, semana, quién entrega y quién recibe con cargo y RUN), **3.1 órdenes
  de trabajo ejecutadas**, **3.2 actividades adicionales / OT subsecuentes**,
  **3.3 amenazas** y **3.4 equipos** (los 23 del formato, con estado y
  horómetro). Al bajarla se rellena **la misma planilla**, que viaja con la app
  en `public/plantillas/entrega_turno.xlsx` — con su logo, sus textos fijos y
  los datos del contrato — usando ExcelJS (930 KB, se carga solo al exportar).
  También sale en PDF para mandarla por WhatsApp. La semana (W35) se propone
  sola —una atrás de la ISO, que es como la numeran ellos— y se puede corregir.
- **Las dos cuentas están creadas** (26-09): `bvillalobos@` y `jmolina@`
  `unitedpipeline-sa.com`, con la clave provisoria que definió Brayan y el
  botón para cambiarla dentro de la pantalla. Quedaron en `plan_editores`.
- ~~**Faltan las dos cuentas.**~~ Se crean en Supabase → Authentication → Add user
  (con "Auto Confirm User"), y después se corre `sql/10_cuentas_planificacion.sql`
  con los dos correos. ⚠️ Si alguna vez se crean por SQL: GoTrue no soporta NULL
  en sus columnas de token — el login devuelve "Database error querying schema"
  hasta dejarlas en cadena vacía, y hace falta la fila en `auth.identities`.
- Probado de punta a punta contra la base real (19 chequeos): el supervisor
  manda su entrega, planificación entra con clave, la ve, la baja en PDF y
  Excel, carga una actividad con subtarea, la tacha y la borra. Todo lo que creó
  la prueba se borró después, incluida la cuenta de prueba.
- 🐛 Lección: la clase CSS `.lista` ya era el contenedor de las entregas, y
  reusarla como "completada" dejó la fila de la actividad apilada en vertical.
  Las clases son globales: la de estado se llama `.tachada`.

---

## 13. Planificación: home, minuta semanal y plan maestro ✅ (26-09-2026)

- **Al entrar hay un HOME** con las cuatro áreas: Minuta de la semana, Plan
  maestro, Proyectos y Entrega de turno.
- ⚠️ **La semana de planificación va de MARTES a LUNES**, como la trabaja
  Brayan. Todo se guarda contra el martes de inicio y se rotula
  "Martes 22-09 → lunes 28-09 · W38" — el número sale de la misma regla que el
  formato de entrega de turno (una atrás de la ISO).
- **Minuta de la semana** (`minuta_tareas`): las tareas de la semana con tres
  estados —pendiente · en curso · lista— que se ciclan tocando el cuadrito.
  Botón **"Traer lo que quedó abierto la semana pasada"**, que copia lo que no
  se cerró y lo deja marcado como arrastrado. Abajo, **lo pendiente de los
  proyectos**, con un botón para bajarlo a la semana.
- **Plan maestro** (`plan_semana`): la planilla "Planificacion" de SharePoint.
  Se **carga el Excel** (lo parsea en el navegador con ExcelJS: bloques
  semanales, 7 días de a 3 columnas, turno día/noche, HH y OT) y se **baja el
  Excel** de vuelta. La semana se ve día por día con sus dos turnos y las
  **HH usadas contra las 344** del día. Cargar **reemplaza** las semanas que
  traiga el archivo, para que lo borrado en la planilla no quede de fantasma.
  Probado con el archivo real: **704 líneas en 33 semanas**.
- ⚠️ **No hay conexión en vivo con SharePoint.** Para que la app leyera y
  escribiera el archivo haría falta que **TI de United registre la app en el
  tenant** (Microsoft Graph), y Brayan descartó todo lo que dependa de TI. El
  ida y vuelta es por archivo.

---

## 14. La ficha de la tarea y el plan que se encuentra ✅ (26-09-2026)

- **Cada tarea de la minuta tiene ficha** (`sql/13`): fecha de cierre, correo de
  contacto, información libre, **subtareas** y **archivos** (PDF, fotos, lo que
  sea). Se abre tocando el título. Los archivos van a un bucket **privado** de
  Supabase y se abren con **enlaces firmados de 5 minutos**: no hay URL pública
  que se pueda pasar por ahí. En la lista, cada tarea muestra su fecha de cierre
  y cuántas subtareas tiene.
- 🔴 **"El plan maestro no funciona"** — eran cuatro cosas, no una:
  1. **Se cargaba la hoja equivocada.** El libro de SharePoint trae dos hojas
     con plan: `Planifcacion` (histórica, abr–dic 2025) y **`OT Estrategia`,
     que es la viva** (dic 2025 → ene 2027). El lector tomaba la primera que le
     servía y nunca llegaba a la buena. Ahora **lee todo el libro y ofrece las
     hojas** con sus fechas, marcando cuál tiene la semana de hoy.
  2. **Las dos hojas no tienen la misma forma**: la histórica usa 3 columnas
     por día (actividad, HH, OT) y la viva 2 (Descripcion, Horas). El lector ya
     no asume columnas fijas: **busca la fila de fechas y deduce el ancho**.
  3. **Las semanas cercanas tienen el día escrito a mano** ("lunes 21") en vez
     de una fecha. Esas se deducen del número de *Week* del título o de la
     semana anterior, y se validan contra el día del mes.
  4. **Todo caía un día antes.** Excel entrega el día a medianoche UTC y la
     cuenta lo corría al domingo anterior. Ahora se redondea al día más cercano.
- La semana del plan va de **lunes a domingo** y lleva el **número de la
  planilla** ("Week 39"), no la de martes a lunes de la minuta. Son dos
  calendarios a propósito: este es el de United.
- Si la semana que se mira está vacía, la app lo dice y ofrece ir a una con
  datos; y hay un **selector con las semanas cargadas**.
- Un `.xlsb` no se puede leer en el navegador: la app lo dice y pide guardarlo
  como `.xlsx`. Y elegir **el mismo archivo dos veces** ya funciona.
- Comprobado contra el archivo real: saca **451 líneas** de la hoja viva y
  **704** de la histórica — exactamente las celdas que tienen actividad, ni una
  inventada ni una perdida. La semana de hoy muestra el outage del Rack 3.

---

## 15. Los dos Excel salen en el formato de United ✅ (26-09-2026)

Regla que dejó Brayan: **lo que se descarga tiene que ser la misma planilla que
se sube, porque esa es la que tiene validada control de calidad.**

- **Plan maestro**: ya no arma un libro nuevo. Se sacó una **plantilla en
  blanco** del archivo real —`public/plantillas/plan_maestro.xlsx`, 76 KB: la
  hoja `OT Estrategia` con sus 73 bloques, títulos, fechas, fórmulas de HH
  libres, franjas de turno y formato, sin ninguna actividad— y al bajar se
  **escriben las actividades dentro de esa plantilla**. Se regenera con
  `node scripts/plantilla_plan.mjs "<archivo de SharePoint>"`.
  - Ida y vuelta probado con el archivo real: **451 líneas entran y 451 salen**,
    sin perder ni inventar ninguna, conservando hoja, 1.174 celdas combinadas,
    títulos y fórmulas.
  - ⚠️ **Las franjas que separan día de noche son una celda combinada de lado a
    lado.** Escribir ahí pisa la celda vecina (se perdían 2 líneas). El
    exportador salta toda fila cuya celda de HH no sea dueña de sí misma.
  - La plantilla arranca en **diciembre de 2025**: las semanas anteriores no
    tienen bloque y la app avisa cuántas quedaron fuera.
- **Entrega de turno**: ya rellenaba el formato oficial, pero 🔴 **el botón
  fallaba en silencio**: `.xlsx` no estaba en `globPatterns` del service worker,
  así que la plantilla no quedaba guardada y sin señal —en planta— no bajaba
  nada y no se mostraba error. Ahora el xlsx se precachea, el botón **Excel es
  el principal** (el PDF quedó secundario, "solo para leerlo") y cualquier falla
  se muestra. Probado **con la red cortada**: baja igual.

---

## 16. La minuta y la entrega de turno se hablan ✅ (26-09-2026)

⚠️ **Son DOS entregas de turno, de dos áreas distintas** (Brayan lo corrigió en
el mismo día, y la primera versión estaba mal):
- **Supervisión**: la llena el supervisor en terreno, desde la portada de la
  app, sin cuenta.
- **Planificación**: la hacen Brayan y Juan desde su pantalla. Es *su* entrega
  de turno, no la de supervisión.

`entregas_turno.area` las separa (`sql/15`) y lo que había hasta hoy quedó como
`'supervision'`. En Planificación hay dos tarjetas: **"Nuestra entrega de
turno"** (el formulario, para llenarla y bajarla) y **"Entregas de
supervisión"** (las que llegan, para leer y bajar). La misma pantalla
`EntregaTurno` sirve a las dos con un `area` y nunca mezcla las listas.

**De la minuta a nuestra entrega.** En la minuta hay **"Para nuestra entrega de
turno"**: se escribe una observación y se elige en qué cuadro del formato
oficial cae —**3.2 Actividades adicionales** o **3.3 Amenazas**—. Al abrir la
entrega de planificación de esa semana, llegan **ya cargadas en ese cuadro**,
marcadas con una pastilla "Plan", y se pueden corregir o sacar. Cada tarea de la
minuta tiene además un botón **"Al turno"** que la manda de una.
- 🔑 **No se inventó ninguna sección en la planilla validada**: la observación
  ocupa filas que el formato ya tiene. Comprobado en el Excel bajado: la
  actividad quedó en la fila 63 (3.2) y la amenaza en la 83 (3.3).
- `turno_observaciones` la leen **solo los editores**: como la entrega de
  planificación la llenan ellos con su cuenta, no hace falta abrirla a nadie
  más. La prueba verifica que a supervisión no le llega nada.

**De la entrega a la minuta.** La minuta muestra **"Nuestras entregas de turno
de esta semana"** (con Excel y PDF) y a cada una se le puede dejar una
**observación de planificación** para seguimiento.
- Esa observación **no va en el Excel**: ese es el documento firmado y no se le
  mete mano después. Sale en el **PDF** y queda en la app.

**De paso:** tocar dos veces "A la semana" duplicaba la tarea. Ahora el botón
dice "Ya está" y no repite. En la minuta del 22-09 quedaron 6 + 2 duplicados de
antes del arreglo: se sacan con la ✕.

---

## 17. Proyectos: agregar, renombrar y secciones nuevas ✅ (26-09-2026)

- El campo para **agregar una actividad** estaba al final de la lista y no se
  veía: ahora va **arriba**, apenas se abre la sección (y es uno solo, no dos).
- El **nombre de la sección se cambia en su propio título** ("Cambiar nombre").
- Botón **"+ Sección"** al final de las pestañas: se le pone nombre, se crea,
  queda seleccionada y ya se le pueden cargar actividades y subtareas.
- Una sección vacía lo dice en vez de quedar en blanco.

---

## 18. El PDF es el mismo documento que el Excel ✅ (26-09-2026)

Brayan: *"el PDF debe quedar de igual forma que el documento en excel"*. El PDF
era un diseño propio; ahora **reproduce el formato oficial**: logo de United,
título, cuadro de código/revisión/fecha, y las mismas secciones en el mismo
orden con los colores de la planilla —bandas rojas `C00000` para las secciones
numeradas, gris `696A6D` para 3.1/3.2/3.3/3.4 y gris `8D8F91` para los
encabezados de tabla—, incluidos **los 23 equipos del catálogo** y el cuadro de
firmas. Verificado renderizando el PDF y mirándolo página por página.

- El título dice **de qué área es**: `ENTREGA DE TURNO SUPERVISORES` para la de
  terreno y `ENTREGA DE TURNO PYC` para la de planificación (`entregaFormato.ts`),
  tanto en el PDF como en la celda D2 del Excel.
- ⚠️ **El formato oficial no tiene casilla para día/noche.** Para no ensuciarlo,
  el turno va en el pie de página del PDF. Si hay que meterlo en un cuadro, hay
  que decidir en cuál.
- La observación de planificación va como **anexo al final**, fuera del formato.

---

## 19. Las secciones de Planificación se editan y se crean ✅ (26-09-2026)

Las cinco tarjetas estaban escritas en el código. Ahora viven en la base
(`sql/16`) y desde la app se puede:

- **Cambiar el nombre** de cualquiera —incluidas las de siempre— con "Editar
  las secciones". El nombre manda también en el título de la pantalla.
- **Agregar una sección nueva** con un asistente: una conversación corta que
  pregunta cómo se llama, qué se va a anotar (una lista que se marca, una tabla
  con las columnas que uno defina, o notas sueltas) y con qué ícono; después
  **la muestra en vista previa** —la tarjeta y la pantalla, con dos filas de
  ejemplo— y recién ahí se crea.
- ⚠️ **El asistente NO es una IA**: es un guion de preguntas. Así funciona sin
  llaves de nadie, sin mandar nada afuera y sin depender de la señal de la
  planta. Si algún día se quiere que redacte solo, hay que meter un servicio y
  una llave.
- Las secciones nuevas guardan lo suyo en `plan_seccion_items` y las dibuja una
  sola pantalla genérica (`PanelSeccion.tsx`). Las fijas no se pueden borrar.

---

## 20. La entrega de planificación sale de la minuta ✅ (26-09-2026)

Brayan: *"nuestra entrega de turno debe modificarse porque no es lo mismo que
los supervisores"*. Ya no usa la plantilla PYC: es **su propio documento** y se
arma **desde la minuta de la semana**, ordenado por estado (`sql/17`):

| En la minuta | En la entrega |
|---|---|
| Lista (se hizo) | **Tareas realizadas** |
| En curso (quedó a medias) | **Actividades en seguimiento** |
| Pendiente | **Pendientes** |
| Las observaciones "Para nuestra entrega" | **Observaciones** |

Se pueden sacar líneas o agregar otras a mano antes de guardar, y al guardar
queda **una foto de esa semana** (la minuta sigue viva después). Baja en Excel
y en PDF con la cara de United.

- **Las entregas se listan por semana**, y cada una tiene **Ver** —se lee en
  pantalla sin bajar nada—, Excel y PDF. Lo mismo en la lista del celular del
  supervisor y en las de supervisión.
- **Fuera el RUT** de los formularios. En el Excel oficial la fila "RUN:" del
  cuadro de firmas queda impresa y en blanco, para firmarla a mano: es parte
  del formato validado y no se toca.
- 🔴 **El logo hinchaba los PDF a 4 MB**: `united.png` son 1738×595 px y jsPDF
  los mete como mapa de bits. Se reduce en un canvas y sale como JPEG
  (`logoPdf.ts`) → **15 KB**. Y ojo: jsPDF usa WinAnsi, así que la flecha "→"
  sale como basura y en los PDF se cambia por un guion.

---

## 21. Las amenazas de supervisión se monitorean en la minuta ✅ (26-09-2026)

Brayan: *"estas amenazas deberían aparecer en la minuta de planificación como
tareas que debemos monitorear y cómo se debe solucionar"*. Hecho (`sql/18`):

- La minuta tiene el bloque **"Amenazas de supervisión · para monitorear"** con
  lo que los supervisores pusieron en el cuadro **3.3** de su entrega de esa
  semana, diciendo de qué entrega viene cada una.
- Cada amenaza lleva **cómo se soluciona** y **quién responde**, y un estado que
  se cicla tocándolo: **por monitorear → en curso → resuelta**.
- De ahí viaja sola a la entrega de turno de planificación: las abiertas van a
  **Actividades en seguimiento** con su solución y su responsable, y las
  resueltas pasan a **Tareas realizadas**.
- La amenaza original **no se toca**: vive en la entrega que firmó el
  supervisor. Acá solo se guarda el seguimiento, con id estable
  `<entrega>-<fila>`.
- 🔴 **Bug encontrado y arreglado en el camino**: el guardado mandaba la fila
  entera, así que al salir del texto de la solución y del responsable casi
  juntos el segundo guardaba la copia vieja y **borraba la solución**. Ahora se
  manda solo el campo que cambió y el `on conflict` deja los otros como
  estaban. Regla para lo que venga: si dos campos de la misma fila se guardan
  al salir del foco, el upsert tiene que ser parcial.

---

## 22. Toda actividad tiene ficha, y la entrega muestra qué falta ✅ (27-09-2026)

- **Las actividades de las secciones nuevas se abren igual que las de la
  minuta** (`sql/19`): información, **archivos** (PDF/fotos), fecha de cierre,
  quién responde y **subtareas**. En la lista, cada una muestra para cuándo es,
  con quién y **cuántas subtareas quedan abiertas**; en las de tipo tabla hay un
  botón "Ficha".
- Los archivos pasaron a una tabla **genérica** (`adjuntos`, con `ambito` +
  `objeto_id`), así sirven para cualquier lista. `minuta_adjuntos` se borró:
  estaba vacía.
- **En la entrega de turno de planificación cada línea se abre** y muestra la
  información y sus subtareas con lo que falta. Eso también sale en el Excel y
  el PDF, con las subtareas debajo de cada actividad.
- El título de las secciones nuevas salía **repetido**: lo pone la pantalla de
  Planificación y la sección lo ponía otra vez.
- 🔴 **El mismo bug de guardado, en tres lugares**: mandar la fila entera hacía
  que dos cambios casi juntos se pisaran —poner la fecha de cierre y escribir
  la información seguido **borraba la fecha**—. Arreglado con guardado parcial
  en amenazas, en la ficha de la minuta y en la de las secciones
  (`cambiarCampos`, `cambiarItem`). **Regla: si dos campos de la misma fila se
  guardan al salir del foco, el guardado tiene que ser parcial.**

---

## 23. Control de ovalamiento de sideport ✅ (27-09-2026)

Actividad nueva en el outage del **Rack 3** (`sql/20`). Usa el mismo plano de
vasijas del retiro de tapas —semi rack A y semi rack B— con **Alimentación** y
**Descarga** arriba.

- Al tocar una vasija se abre su detalle: **el número al medio y sus dos
  sideport a los costados**, Norte y Sur (confirmado por Brayan; si algún día
  son cuatro, se agregan en `SIDEPORTS`).
- De cada sideport se anota **Sin problema / Pendiente de retiro / Crítica para
  cambio**, una nota y **su foto**.
- La vasija se pinta en el plano con el **peor** estado de sus dos sideport, así
  se ve de una dónde está el problema.
- **Offline como el resto del outage**: el estado se encola y sube solo; la foto
  se reduce, queda en el celular para verla sin señal y se sube cuando hay.
  Si no hubo señal al sacarla, lo dice.
- ⚠️ Las fotos van al bucket privado bajo `sideports/`, con políticas para
  `anon`: el outage se usa **sin cuenta**, igual que el resto del rack. Se
  abren con enlace firmado, no quedan públicas.

**Además:** en el pie de la app ahora se ve **de qué fecha y hora es la versión**
que tiene ese celular, y hay un botón **"Actualizar la app"** que tira abajo el
caché y vuelve a registrar el service worker —sin tocar lo registrado, que vive
en otra base—. Hacía falta porque GitHub Pages manda `Cache-Control: max-age=600`
y un celular se puede quedar hasta diez minutos con la versión vieja, o más si
la PWA no se cerró.

---

## 24. Lo de la cuadrilla se ve aunque tu equipo tenga algo trabado ✅ (27-09-2026)

🔴 **Bug serio que encontró Brayan**: en su PC el outage del Rack 3 mostraba
**0%** en codificación, retiro de manifold y retiro de membrana, que en la base
estaban al **100%** (Claudio Araya, Moisés Navarrete, Francisco Rojas).

Causa: la sincronización **no bajaba nada** de una tabla si en ese equipo había
UN registro esperando subir, para no pisar lo local. Si ese registro nunca
lograba subir, el equipo quedaba **ciego para siempre** a lo que registraba el
resto. Arreglado en las cuatro bajadas (marcas, tapas, avance e ovalamiento):
ahora se baja siempre y **solo se respetan las filas propias que están en la
cola** (`idsEnCola` en `sync.ts`).

**Ovalamiento, según lo que pidió Brayan al usarlo:**
- Las sideport son **rectángulos** a los costados de la vasija, no círculos.
- Los estados se llaman **Sin problema / Pendiente cambio / Cambio** (los códigos
  en la base no cambiaron: `ok`, `pendiente`, `critica`).
- **Sin problema se ve verde**, no desteñido; pendiente **amarillo**; cambio rojo.
- **El plano grande dibuja las dos sideport de cada vasija con su color**, a los
  costados, y la vasija se pinta con la peor de las dos.
- La foto tiene **"Ver grande" y "Borrar la foto"** separados, no pegados.
- Zona de toque más grande en cada sideport (se usa con guantes).

⚠️ **La cuadrilla ya lo está usando**: Neimar Hernández marcó la sideport sur de
A2 como cambio con foto. Las pruebas NO se vuelven a correr contra el Rack 3 en
producción: usan la misma vasija y pueden confundir a la gente.

---

## 25. 🔴 La causa de fondo: el rack no dejaba entrar a quien tiene cuenta ✅ (27-09-2026)

El arreglo de la sección 24 era real pero **no era lo que le pasaba a Brayan**.
La causa de fondo (`sql/21`): todas las tablas del rack (`avance_item`,
`estado_tapas`, `marcas_fuga`, `historial`, `sideport_ovalamiento`, `avisos`,
`andamios`) tenían una sola política, **`to anon`**. Brayan inicia sesión en
Planificación en su PC, y desde ese momento el navegador habla como
**`authenticated`**: la base le negaba el rack entero.

- **Al bajar** le devolvía cero filas → 0% en codificación, retiro de manifold y
  retiro de membrana. Las tapas seguían en 100% solo porque `pullTapas` se
  niega a vaciar la tabla local con una respuesta vacía; `pullItems` no tenía
  ese freno y la vaciaba.
- **Al subir** lo rechazaba → "7 por subir" para siempre.
- A la cuadrilla no le pasaba porque no inicia sesión.

Arreglo: las políticas ahora son `to anon, authenticated`. Comprobado como
`authenticated`: se ven las 295 membranas, los 40 manifold y las 590 tapas. En
cuanto se aplicó, la cola de Brayan se vació sola y su PC mostró el 100%.

⚠️ **Regla para lo que venga: toda política del rack va `to anon, authenticated`.**
Si se agrega una tabla nueva de terreno con solo `anon`, se repite este bug.

**Además:**
- El ovalamiento cuenta su avance: sideport con registro sobre 1.180.
- En el plano, **toda vasija muestra sus dos sideport**; **gris = sin revisar**.
  Antes una sideport que nadie tocó salía verde, y en un registro de inspección
  eso dice "se miró y está bien", que no es cierto.

---

## 26. 🔴 A Neimar se le borró el ovalamiento: recuperado y cerrado ✅ (27/28-09-2026)

**Qué pasó** (reconstruido con los logs de Supabase de su celular, que usa
`app-united.pages.dev`):
- 15:17–15:55 registró 55 sideport y subieron bien.
- **15:57 su celular dejó de sincronizar**: ni una subida ni una bajada más. Las
  fotos sí siguieron llegando al bucket (van directo, sin cola) hasta las 16:47.
- 17:54 la app se actualizó sola, subió 49 pendientes (todas de antes de las
  15:57) y el refresco **reemplazó lo local por lo del servidor**, respetando
  solo lo que estaba en la cola. Todo lo de 15:58–16:47 desapareció.
- Por qué se trabó a las 15:57 no se pudo saber desde el servidor.
- Entre 16:47 y 17:54 su celular no le habló al servidor: si registró algo ahí,
  no quedó en ningún lado.

**Recuperación (`sql/22`)**: 76 sideport tenían foto y no fila. Se cargaron con
su foto (la última que subió) y el estado nuevo **`revisar`**, "Falta el
estado": morado en el plano, y al abrirla muestra la foto para que Neimar toque
el estado real. **No se cargaron como `ok`**: sería inventar un "sin problema".

**Arreglo en la app (`sync.ts`)**:
- `pullOvalamiento` ya no pisa lo que este celular no ha subido
  (`sincronizado: false`), esté o no en la cola; y si no está en la cola lo
  vuelve a encolar. Probado con Supabase simulado: con el código viejo la fila
  se borraba; con el nuevo se conserva y se sube.
- En los cuatro refrescos (marcas, tapas, ítems, ovalamiento) la cola se lee
  **dentro** de la transacción que reemplaza lo local. Antes se leía antes de
  bajar, y lo que se guardaba mientras la bajada venía en camino se borraba
  hasta el ciclo siguiente — y si alguien lo volvía a tocar, lo pisaba.
- **La foto que no subió por falta de señal se reintenta sola** en cada ciclo
  (`subirFotosPendientes`), con la copia que quedó en el celular. Antes quedaba
  solo en ese teléfono hasta que alguien la volviera a sacar.

**Las dos direcciones de la app.** La cuadrilla usa las dos: `pages.dev` (5
equipos, entre ellos Neimar) y `github.io` (4 equipos, entre ellos Brayan).
`pages.dev` la publica Cloudflare solo con cada cambio en `main`; `github.io`
se publicaba a mano, y el arreglo quedó horas solo en una. Desde el 28-09 la
Action `.github/workflows/publicar-github-pages.yml` publica `github.io` sola
con cada push a `main`. Ojo: son orígenes distintos, así que cada una tiene
su propia base local en el celular; la de Supabase es la misma.

---

## 27. Cerrar la semana, y las observaciones con ficha ✅ (28-09-2026)

- **"Cerrar la semana y entregar el turno"** (botón en la minuta): pide quién
  recibe, **guarda la entrega de turno de planificación** con lo que hay en la
  minuta y **pasa a la semana siguiente todo lo que no quedó listo**, para el
  contraturno. Se **mueve**, no se copia (`cerrarSemana` en `minuta.ts`): así
  viajan las subtareas y los archivos, que cuelgan del id. Lo listo se queda en
  su semana, que además guarda su entrega. ⚠️ "Traer lo que quedó abierto la
  semana pasada" todavía **copia** y pierde las subtareas: con el cierre ya no
  debería hacer falta.
- **Las observaciones son tareas de la minuta** con `tipo = 'observacion'`
  (`sql/23`): tienen la misma ficha (información, archivos, subtareas, cierre) y
  en la entrega salen con sus subtareas. Se fue el selector 3.2/3.3, que era de
  cuando iban al formato de supervisión. `turno_observaciones` se migró (1 fila)
  y se borró.
- El botón "Al turno" de cada tarea se fue: la entrega ya se arma con toda la
  minuta.
- "Nuestras entregas de turno de esta semana" en la minuta leía la tabla vieja y
  siempre salía vacía: ahora lee `entregas_planificacion`.
- **Proyectos**: cada actividad tiene **archivos** (componente `Archivos.tsx`,
  ámbito `proyecto`).
- Probado en la semana vacía del 29-06-2027, NO en la real: cerrar la de hoy
  habría movido las tareas de Brayan.

---

## 28. 🔴 La app vivía en hora UTC: un lunes en la noche saltaba de semana ✅ (05-10-2026)

Juan cerró la semana el lunes 05-10 a las 22:59 y **no pasó nada**. Causa: el
"hoy" de toda la app salía de `toISOString()`, que da la fecha **en UTC**. En
Chile, desde las 21:00 (22:00 en invierno) ya era martes 06-10, así que la
minuta y la entrega abrían en la **semana nueva, vacía**. Juan guardó la entrega
dos veces desde la pantalla de entrega, que solo guardaba y no movía nada.

- `hoyISO()` (`util.ts`) da la fecha en **America/Santiago**, y la usan todas las
  pantallas (minuta, entrega, plan, outage, PDF/Excel).
- El botón de la pantalla de entrega ahora hace lo mismo que "Cerrar la semana":
  guarda **y pasa lo pendiente al contraturno**.
- Se hizo a mano el traspaso que querían: 17 actividades (8 pendientes, 8 en
  curso, 1 observación) y sus 25 subtareas, de la semana 29-09 a la 06-10.
- **Número de semana**: Brayan, 05-10: *"la semana pasada fue la 40"*. La
  minuta mostraba W39 (semana ISO menos uno, sacado del formato de supervisión).
  Ahora `rotuloSemana` usa la **semana ISO del martes**: 29-09 → 05-10 = W40.
  ⚠️ La entrega de supervisión todavía propone ISO−1 (`semanaDe`): falta que
  Brayan confirme si también cambia.
- Quedaron **dos entregas iguales** de esa semana (Juan apretó dos veces).

---

## 29. 🔐 Respaldo automático dentro de la base ✅ (06-10-2026)

Primer arreglo de la auditoría de seguridad del 06-10 (las tablas del rack las
puede borrar cualquiera con el link, y el plan FREE no trae respaldos).
`sql/25_respaldo_diario.sql`:

- **Dos veces al día** (pg_cron, 03:00 y 15:00 de Chile) `respaldo.tomar()`
  copia **todas** las tablas de `public` a `respaldo.copias` (una fila por tabla,
  contenido en jsonb) más la **lista** de archivos del bucket. Guarda **14 días**.
  Una toma pesa ~0,5 MB. Las tablas nuevas entran solas.
- El esquema `respaldo` no está en la API: anon y authenticated no lo ven, no
  lo leen ni lo borran (comprobado con `has_schema_privilege`). Copia también
  lo que el RLS esconde (minuta, entregas): la función es del dueño.
- **Recuperar**: `select respaldo.restaurar_faltantes(<id>)` devuelve solo las
  filas que faltan, sin pisar nada. Instrucciones y orden de las cascadas en la
  cabecera del SQL.
- **Probado** en una transacción deshecha: borrar 5 filas de 5 tablas
  (`minuta_tareas` arrastró 3 subtareas) → volvieron todas idénticas;
  producción quedó igual.

⚠️ **Lo que esto NO cubre**: si se pierde el proyecto de Supabase, se pierde
con él; y las **fotos** no se copian (solo su lista). Para eso falta el
respaldo externo (Action diaria a un repo **privado**; este repo es público,
nunca respaldar aquí).

---

## 30. Comentarios en cada tarea de Proyectos ✅ (12-10-2026)

Brayan escribía "Entregué la información a Rodrigo" en el campo de **actividad
nueva**, porque una tarea ya tachada no tenía dónde comentarse. "Seguimiento"
es **un** texto que se pisa; ahora cada actividad y subtarea tiene una
**bitácora de comentarios** (`sql/26`, tabla `comentarios`): cada uno queda
con quién y cuándo (hora de Chile), y se puede borrar.

- Se abre la tarea tocando su título → **Comentarios**, entre Seguimiento y
  Archivos. Enter o "Comentar" lo guarda.
- **En la lista, sin abrir nada**, la fila muestra el último: `💬 2 · Rodrigo
  confirma…`.
- Genérica como `adjuntos` (`ambito` + `objeto_id`): hoy solo `'proyecto'`,
  sirve igual para la minuta o las secciones si se pide.
- Solo editores de planificación (RLS `es_editor_plan()`). Comprobado en una
  transacción deshecha: el editor ve el comentario; otra cuenta y anon, 0.
- Seguimiento se quedó: 17 de las 65 tareas lo tienen escrito.
- Probado con Supabase **simulado** en el navegador (`screenshot_comentarios.mjs`):
  ninguna petición llega a la base real.

---

## 31. PGP de supervisión y carpeta Supervisores ✅ (13-10-2026)

Pedido de Brayan (08-10): una carpeta **Supervisores** con la entrega de turno,
el diagrama de fugas, el levantamiento de andamio y una pestaña nueva, **PGP**:
**charla de inicio de turno · check list de fatiga y somnolencia · check list de
equipo y vehículo · cartilla CIS**. Se mostró como prueba local el 08-10 y se
activó el 13-10.

- Cada registro tiene **7 días (martes a lunes, la semana de la minuta)**. A cada
  día se le saca una foto o se le cargan varias; el día con algo queda **verde**
  con cuántas tiene, y el de hoy con borde rojo. En la portada, cada registro
  muestra su barrita "3 de 7 días".
- **PDF de un día** o **de la semana** (todos los días cargados): una imagen por
  hoja A4 con logo, registro, día y quién la cargó (`pdfPgp.ts`).
- **Sin señal se carga igual** (`pgp.ts`): la foto se reduce a 1600 px (~250 KB),
  queda en el celular (base Dexie aparte, `united_pgp`) con "↑ por subir" y
  sube sola al volver la señal y cada minuto (`subirPendientes`, arrancada
  desde `App`). Subir es idempotente: si un intento se cortó a medias, no
  duplica.
- Lo que cargó el resto se baja por semana (solo la fila); la imagen se pide
  con **enlace firmado** recién al mirarla o al armar el PDF, y queda guardada.
- **Base** (`sql/27`): `pgp_imagenes` + fotos en el bucket privado bajo `pgp/`.
  Sin cuenta se carga y se ve (los supervisores aún no tienen cuenta), todo
  `to anon, authenticated` (§25). **Borrar, poka-yoke**: sin cuenta solo dentro
  de las **24 h** de cargada (para corregir el error del día); después, solo
  planificación. Sin política de update. Comprobado en transacción deshecha.
- Probado de punta a punta con Supabase **simulado** (`screenshot_pgp.mjs`): sin
  señal → 2 por subir → vuelve la señal → 0 por subir y 2 arriba; la foto de
  otro supervisor se ve y no se deja borrar (con el aviso); la propia sí; el
  PDF de la semana trae las de todos.
- **Uno por día** (no por turno día/noche, confirmado el 13-10) y semana
  **martes→lunes**. Las fotos NO entran al respaldo de `sql/25` (solo la
  lista); queda para el respaldo externo.

---

## 32. Outage del Rack 6 e "Inspección interior Sideport" ✅ (13-10-2026)

- **Rack 6** agregado en `rackOutage.ts`, **igual al Rack 3** (palabra de Brayan):
  EWS, manifold flexible, retiro de tapa simple (sin seguros ni pernos). Va
  primero en la lista = outage en curso. No necesitó migración: `avance_item`
  ya separa por rack desde `sql/07`. El Rack 3 sigue abierto (sin registros de
  terreno desde el 01-10: falta que Brayan diga si se cierra).
- El control de ovalamiento **se llama "Inspección interior Sideport"** y va
  también en el Rack 6 (`racks: [3, 6]`). Solo cambió el nombre: el id
  (`ovalamiento_sideport`) y la tabla (`sideport_ovalamiento`) son los mismos,
  así que lo registrado en el Rack 3 no se toca.
- PGP confirmado por Brayan: **uno por día**, no separado por turno.

---

## 33. Cuentas de supervisión — etapa 2 del despliegue ✅ (13-10-2026)

Primera mejora hecha con la ficha (problema → 5 porqués → referente → anuncio →
mínimo → métrica → despliegue gradual): la causa de fondo de "cualquiera puede
borrar el rack" es que **la app no sabe quién es quién**.

- **Rol de supervisión** (`sql/28`): tabla `supervisores` + `es_supervisor()`,
  igual que `plan_editores`. La cuenta es la misma de Supabase Auth: Brayan está
  en las dos listas con su misma clave. anon no puede ni llamar la función.
- **Supervisores (6)**: Brayan, Edgardo Carvajal, Moisés Navarrete, René Uribe,
  Richard Rojas y Claudio Araya. Las 5 cuentas las creó Brayan en
  Authentication (confirmadas, con identidad); Claude solo las registró en la
  lista. ⚠️ Las claves iniciales siguen el patrón Nombre123: cada uno debe
  cambiarla con **"Cambiar clave"**, que ya está en la carpeta.
- **En la app**: arriba de la carpeta Supervisores se ve con qué cuenta y rol se
  entró (verde = supervisión; ámbar = cuenta sin rol), con "Cambiar clave" y
  "Salir". Sin sesión, un botón opcional para entrar.
- **Todavía NO se cierra nada** para quien no tiene cuenta (etapa 2 = mostrar).
  Siguiente (etapa 3, período doble): sin cuenta ya no se puede BORRAR en el
  rack; después (etapa 4): sin cuenta solo ver + avisos. Faltan cuentas para
  Neimar Hernández y Francisco Rojas, que hoy marcan avance.

---

## 34. Supervisores pide cuenta, con nombre y sesión guardada ✅ (13-10-2026)

Brayan: *"que ya no sea opcional sino que sea fijo y que aparezca su nombre, y
que se guarden sus credenciales en su celular"*.

- **La carpeta Supervisores pide cuenta, sin excepción** (`Puerta` en
  `Supervisores.tsx`): entra supervisión o planificación; una cuenta sin rol ve
  "pídele a Brayan que la agregue".
- **Salieron del menú principal** Entrega de turno, Diagrama de fugas y
  Levantamiento de andamio: viven solo en la carpeta. Sin cuenta quedan Nuevo
  aviso, los outages, Planificación y Guardados. Al cerrarlo no había uso que
  cortar: 0 andamios, 0 entregas de supervisión y 1 marca de fuga en la base.
- **El nombre**: la tarjeta muestra el nombre de la cuenta (de `supervisores` o
  `plan_editores`) y **la app firma con ese nombre** (reemplaza el escrito a
  mano en `united_quien_soy`).
- **Credenciales en el celular**: la sesión de Supabase ya queda guardada (se
  entra una vez). El ingreso es un `<form>` con `autocomplete` username /
  current-password, para que el teléfono ofrezca guardar la clave; cambiar
  clave usa `new-password`. **Sin señal** vale el último rol conocido de esa
  cuenta (`united_rol_terreno`): `miRol` devuelve null si no pudo preguntar, que
  no es lo mismo que "sin rol".
- **La base también lo cierra** (`sql/29`): el PGP solo para
  `es_supervisor() or es_editor_plan()`; anon y cuentas sin rol no leen ni
  cargan (comprobado). Supervisión borra solo dentro de 24 h; planificación
  siempre. Entregas, fugas y andamios siguen abiertos en la base: van en la
  etapa 3.
- `screenshot_pgp.mjs` ahora entra con una sesión de supervisor simulada; mismos
  resultados que antes.

---

## 35. PGP: cada supervisor ve solo lo suyo ✅ (13-10-2026)

Brayan: *"no debe ver nadie más lo del PGP"*. Confirmado: cada supervisor ve lo
suyo; **planificación ve todo** para controlar.

- **Base** (`sql/30`): `pgp_imagenes.autor uuid default auth.uid()`, con
  `with check autor = auth.uid()` → nadie carga a nombre de otro. Leer y borrar
  (24 h): solo el autor; planificación todo. Las fotos del bucket usan
  `owner_id`, que llena Storage. Comprobado en transacción deshecha con cuentas
  reales: Edgardo ve la suya y no puede cargar como Moisés; Moisés no la ve ni
  la borra; Juan (planificación) sí la ve.
- **Celular compartido** (`pgp.ts`): cada foto local guarda la cuenta que la
  cargó (Dexie v2, `correo`). Al entrar otra cuenta se borra lo bajado de la
  anterior; lo que la anterior dejó **sin subir** queda guardado pero oculto, y
  **no se sube a nombre de la nueva**: sube cuando la dueña vuelve a entrar.
- Probado en `screenshot_pgp.mjs`: A deja una foto sin señal → entra Moisés →
  ve 0 días y la foto no sube → vuelve A → sube a su nombre.

---

## 36. Rack 6: el carguío vuelve a escanear las 7 membranas ✅ (18-10-2026)

Brayan, 18-10: agregar el escaneo de membranas al carguío del outage del
Rack 6, con el proyecto del escáner (`escaner-membranas`, zip del 28-09).

- **Por rack** (`escaneoEnRacks: [6]` en `actividades.ts`; `actividadesDe(rack)`
  pone `membranas: true` solo ahí). El **Rack 3 sigue igual**: sus 295 vasijas
  quedaron marcadas "cargada" sin series (las escanearon en la otra app) y no se
  tocan. En el Rack 6 el carguío no había empezado (0 vasijas al 18-10).
- `Outage.tsx` ya no busca la actividad en `ACTIVIDADES` sino en la del rack:
  si no, el avance del Rack 6 se contaba por vasija y no por membrana.
- **Lector**: `public/vendor/lector.js` se volvió a traer entero desde la
  versión de terreno del escáner: alterna lector lineal y 2D cuadro a cuadro
  (más rápido) y acepta series con espacios o separadores
  (`LG-SW440R BE8A68F5406`); la copia de acá las rechazaba.
- **Excel en el formato del escáner** (`xlsxMembranas.ts`, botón "Excel" que
  reemplaza la planilla CSV): hojas CODIFICACION (una fila por vasija con las 7
  series, marca, mecánico, supervisor, fecha, estado), DETALLE (una fila por
  membrana) y RESUMEN. "Mecánico" = quien hizo cada lectura.
- Probado con Supabase simulado (`screenshot_carguio.mjs`): Rack 6 abre las 7
  posiciones, 7 de 2.065 membranas, Excel con las 3 hojas y la serie con
  espacio; en el Rack 3 un toque marca la vasija y no abre detalle.
- ⚠️ La cámara no se probó con una etiqueta real (solo ingreso a mano).

---

## 37. Check list y documentos del CC6001 en la carpeta Supervisores ✅ (18-10-2026)

Brayan, 18-10: *"en la carpeta de supervisores se debe agregar los check list,
esto que realizó mi colega"*. El colega es **Axel**: su sitio
`registros-cc6001.pages.dev` (zip `checklist-cc6001`) tiene check list,
protocolos, BOS y declaraciones en PDF, con buscador, visor e impresión, y un
panel donde él sube, edita y borra.

- ⚠️ **Actualización 18-10 (§38): la sincronización con Axel se apagó** y la
  copia de la app es la oficial. Lo que sigue es cómo se hizo la copia.
- **Axel era el dueño.** La función `sincronizar-documentos`
  (`supabase/functions/`, `verify_jwt` apagado) lee su `documents.json` y su
  `/api/state` (lo que cambió desde su panel), y copia a la tabla `documentos`
  y al bucket privado `adjuntos/documentos/` solo lo nuevo o cambiado. Borra
  lo que él borró. Corre **cada madrugada** (pg_cron 07:30 UTC, `sql/31`) y
  planificación tiene el botón **"Traer lo nuevo del sitio de Axel"**.
  - Va por el servidor porque `/api/state` y `/api/file` de su sitio no
    responden con CORS: el navegador no puede leer los 8 que subió por panel.
  - El token del cron vive solo en el Vault (`sync_documentos`) y la función
    lo valida con `token_sync_documentos_valido()`, que solo puede llamar la
    clave de servicio: no hay secretos copiados en ningún lado.
  - 1ª corrida: **118 documentos, 37 MB, 0 fallas, 78 s** (51 check list, 18
    protocolos, 34 BOS, 2 declaraciones, 13 otros). Calza con su sitio en
    línea: los 8 agregados por panel, sin los 2 que borró y con su edición. 2ª
    corrida: 0 bajados, 6 s.
- **Solo supervisión y planificación** leen el catálogo y los PDF (RLS
  `es_supervisor() or es_editor_plan()`). Comprobado en transacción: anon 0,
  cuenta sin rol 0, supervisor 118 y no puede borrar. La función responde 403
  sin token válido ni cuenta de planificación. El repo es público: los PDF no
  van en él.
- **Pantalla** (`PanelDocumentos.tsx`, `documentos.ts`): buscador por código o
  nombre (sin tildes, todas las palabras), pestañas por categoría, visor con
  **PDF.js** (`public/vendor/pdf*.js`, el mismo de Axel, se carga al abrir)
  que dibuja **todas** las páginas, e **Imprimir** el documento completo, una
  hoja por página con su orientación (su misma técnica).
- **Sin señal**: el catálogo queda guardado en el celular; cada PDF que se
  abre queda guardado (Cache Storage, por versión) y **"Guardar todos"** baja
  los 37 MB antes de ir a planta. Sin señal el catálogo espera 8 s y pasa a
  "Sin señal" (supabase-js reintenta solo y dejaba la pantalla esperando).
- `cargarScript.ts`: el cargador de scripts del escáner pasó a ser común.
- Probado con Supabase simulado (`screenshot_documentos.mjs <carpeta de PDF>`):
  lista, pestañas, búsqueda, visor 2 de 2 páginas, impresión 2 hojas, atrás
  cierra el visor, sin señal abre lo guardado y avisa en lo no guardado.
- ⚠️ `App.css` es un resto de la plantilla de Vite y **no se carga**: los
  estilos van en `index.css`.

---

## 38. Lo de Axel pasa a la app, y las vasijas aisladas del carguío ✅ (18-10-2026)

**Axel va a borrar todo lo que construyó** (Brayan, 18-10). Quedó con nuestras
credenciales:
- **Respaldo en el Escritorio**: `OneDrive\Escritorio\Claude\App_United\Respaldo_Axel_2026-10-18\`
  (registros completos del escáner en JSON, su config, el catálogo y el estado
  del panel de check list, los 8 PDF que subió por panel y el código de los dos
  sitios en zip).
- **Escáner** (`sql/32`, tabla `escaner_axel`): sus 293 registros (D1) traídos
  por la propia base con pg_net desde su API pública: 289 del Rack 3 (28-30/09,
  2.023 membranas, todas Hydranautics) y 4 de prueba del Rack 1. Las series
  del Rack 3 se copiaron al carguío de la app (`avance_item.datos`, sin tocar
  `hecho`) y **el Rack 3 también se ve vasija por vasija** (`escaneoEnRacks:
  [3, 6]`), con su Excel. Solo supervisión/planificación leen `escaner_axel`.
  - **6 vasijas del Rack 3 sin series** (R15, R16, S9, S10, S11, S12): Brayan
    confirmó que son las **aisladas** (ya tenían tapa aislada en la instalación).
    Se marcaron `vasija_aislada` por SQL: el carguío del Rack 3 queda 2.023 de
    2.023 (289 vasijas, 100%).
  - ⚠️ **8 series repetidas** en dos vasijas del Rack 3 (13912681, 13974957,
    13974509, 13912679, 13932051, 13931798, 13932358, 236416).
- **Check list**: se apagó el cron `sincronizar-documentos` y la función quedó
  retirada (responde 410): si Axel borra, ya no se borra acá. La copia de la
  app es la oficial y **planificación la administra** desde la pantalla:
  "+ Agregar documento", ✎ editar nombre/código/categoría, reemplazar el PDF
  (cambia la versión: los celulares bajan el nuevo) y borrar. RLS
  `documentos_editar` y storage `documentos/` solo `es_editor_plan()`.
  Comprobado en transacción: Edgardo (supervisión) 0 cambios; Juan
  (planificación) edita y borra. El token del Vault y
  `token_sync_documentos_valido()` quedaron sin uso.

**Vasijas aisladas** (`aisladas.ts`): Brayan, *"agregar en el carguío un sector
donde se presionen las vasijas aisladas, y esas no se intervienen de ahí en
adelante"*.
- En el carguío, **"Marcar aisladas"** (modo aparte de "Cargar membranas"):
  tocar la vasija la aísla (pregunta antes; si ya tiene membranas, avisa que
  quedan guardadas pero no cuentan). Otro toque la habilita.
- Se guarda en `avance_item` como actividad `vasija_aislada` (una fila por
  vasija y rack), con la misma cola sin señal. No necesitó migración.
- **Del carguío en adelante** (`respetaAisladas`: carguío, tapas alim., venteos,
  prueba de baja, limpieza exterior, manifold, prueba de alta) la vasija se ve
  **azul**, no se puede marcar (avisa) y **sale del total**: carguío 7 menos
  por vasija, tapas, pruebas y limpieza exterior 1 menos (por lado), manifold sin
  su stub end/tubing (`resumirManifold(…, aisladas)`; el manifold se completa
  sin ellas). Antes del carguío no cambia nada.
- Probado con Supabase simulado (`screenshot_aisladas.mjs`): R15 aislada →
  carguío 2.058, tapas 294, prueba de baja 296, limpieza exterior 294, manifold
  628 piezas; limpieza interior sigue 295.

---

## 39. El escáner no leía en terreno: faltaba el zoom ✅ (19-10-2026)

Brayan, 19-10: *"no me logra escanear el código de barra"* (S1 del Rack 6:
quedó elegida Hydranautics, ninguna serie).

- **El lector no era el problema.** Fotos de Code 128 numérico (como
  Hydranautics) nítidas, borrosas, chicas y torcidas: el lector de antes del
  18-10, el actual y el de Axel leen igual. Con una **cámara simulada** (Chromium
  con `--use-file-for-fake-video-capture`) el escáner de la app lee en 1 s, en
  local y en las dos direcciones publicadas (`screenshot_camara.mjs`).
- La app de Axel leyó el Rack 3 **95% por cámara** (1.932 de 2.023; 91 a
  mano) con el mismo `lector.js`. Lo que la nuestra NO tenía:
  1. **Barra de zoom** (`LECTOR.zoom`, `info.zoom`): la etiqueta es chica y
     el teléfono no enfoca de muy cerca → sin zoom el código queda chico o
     borroso. Ahora aparece si la cámara lo permite (Android; iPhone Safari no
     da zoom por web).
  2. **Vista 4:3 con `max-height: 58vh` y mira `inset: 28% 4%`**, como la de
     Axel; la nuestra ocupaba toda la pantalla vertical.
- Instrucción nueva al pie: alejar a un palmo, usar zoom hasta llenar el
  recuadro, luz o «Desde una foto».
- ✅ Con el arreglo del §40 Brayan confirmó en terreno que lee (19-10).
  El pie de la cámara muestra la resolución y el motor (`nativo+zxing` en
  Android, `zxing` en iPhone): sirve para diagnosticar si sigue fallando.

---

## 40. El escáner lee cualquier código de barras ✅ (19-10-2026)

Brayan, 19-10: *"aún no escanea el código de cualquier cosa, debemos tener para
escanear un código normal y códigos en letras"*.

- **Causa**: el lector (de Axel) aceptaba solo Code 128/39/93 y 2D. Un código
  "normal" de producto (EAN/UPC) o un ITF se ignoraba **sin avisar**.
  Comprobado con cámara simulada contra la versión publicada: Code 128 (números
  y letras) leía; EAN-13 e ITF, "no leyó en 12 s".
- **Ahora** (`public/vendor/lector.js`): Code 128, 39, 93 (con letras), EAN-13,
  EAN-8, UPC-A, UPC-E, ITF, Codabar, QR, Data Matrix, PDF417 y Aztec, en el
  detector nativo y en ZXing. Contra lecturas inventadas: en cámara, todo lo
  que no sea Code 128 o 2D se exige leer **dos veces igual**; la serie pide 4
  caracteres o más.
- Si la cámara lee algo que no sirve como serie (muy corto), ahora lo dice en
  pantalla en vez de callar.
- ✅ **Confirmado en terreno por Brayan el 19-10: "ahora funciona".**
- `screenshot_camara.mjs` prueba los 4 tipos con cámara simulada: Code 128
  numérico 0,7 s · Code 128 con letras 0,7 s · EAN-13 1,2 s · ITF 1,3 s.
- "Códigos en letras" se entendió como códigos de barras con letras (Code
  128/39). Leer el TEXTO impreso (OCR) no está hecho: preguntar si hace falta.

---

## 41. Solo Hydranautics: se sacó LG ✅ (19-10-2026)

Brayan, 19-10: *"son todas Hydranautics, así que elimina la LG"*. En la base no
había ninguna LG (Rack 3: 289 vasijas Hydranautics; Rack 6: Hydranautics).

- `membranas.ts`: `MarcaMembrana = 'HYDRANAUTICS'`, catálogo SWC6-LD (C6) y
  SWC5-LD (C5), marca por defecto Hydranautics.
- La ficha de la vasija ya no muestra el selector de marca: una línea fija
  "Hydranautics · C6: SWC6-LD · C5: SWC5-LD". Si vuelve otra marca, se agrega
  en `membranas.ts` y el selector aparece solo (cuando hay más de una).
- El Excel sale con marca Hydranautics y modelos SWC.

---

## 42. Rack 6 sin escaneo: solo cargadas y aisladas ✅ (20-10-2026)

Brayan, 20-10: *"sacar el escaneo de las membranas en el Rack 6, que solo pueda
marcar las vasijas cargadas y las vasijas aisladas"*.

- `escaneoEnRacks: [3]` (antes `[3, 6]`). En el Rack 6 el carguío vuelve a
  "un toque = vasija cargada", con el botón **Marcar aisladas** al lado (§38):
  total 295 menos las aisladas, en vasijas y no en membranas.
- El Rack 3 sigue vasija por vasija con sus 2.023 series de Axel y su Excel.
- No se perdió nada: en el Rack 6 solo existía la fila de S1, sin series.
- El escáner (con zoom y todos los códigos, §39–41) queda en el código: para
  volverlo a un rack basta con sumarlo a `escaneoEnRacks`.

---

## 43. El aviso: zonas nuevas, ubicación tipo Uber, catálogo SAP, PDF United y dictado ✅ (24-10-2026)

Brayan, 24-10: zonas que no están en la lista y localización "como Uber o
inDriver"; mejorar los materiales; PDF en formato United y enviar el PDF, no
el link; el dictado del aviso se quedaba pegado.

- **Zona**: la lista de siempre + "➕ Otra zona (escribir)". La nueva queda
  guardada en el celular (`united_zonas_extra`) y aparece en la lista.
- **Ubicación** (`sql/33`: `avisos.ubicacion jsonb`): "📍 Mi ubicación (GPS)"
  con precisión en metros, y "🗺️ Elegir en el mapa" (`MapaUbicacion.tsx`,
  Leaflet cargado al abrir): pin fijo al centro y se mueve el mapa, satélite
  (Esri) o mapa (OSM). Esri en Coloso tiene imágenes hasta el nivel 17:
  `maxNativeZoom: 17`. Sin señal el mapa no carga pero el GPS sí.
- **Materiales**: `scripts/gen_catalogo.py` nunca había corrido (buscaba el
  Excel fuera de `Planificacion\`). Ahora `src/catalogo.ts`: 14 modos de
  falla reales, 69 repuestos por modo y planta, 109 materiales SAP. Se elige
  **planta** (EWS / EWSE / Planta 0, sale de la zona) y **modo de falla** →
  carga sus repuestos; **buscador** del catálogo por nombre o código; cada
  material en tarjeta con − / + para la cantidad. Se fueron los 5 modos
  inventados de `types.ts`.
- **PDF** (`pdf.ts`): logo y línea roja United, "AVISO DE MANTENCIÓN", tabla
  de datos y las secciones de los avisos en Word de Brayan (requerimiento,
  dotación y tiempo estimado, materiales con SAP, HSE, ubicación con enlace a
  Google Maps, fotos), pie con folio y hoja. **"Enviar PDF"** comparte el
  ARCHIVO con la hoja de compartir del teléfono (sin `url` ni `text`); en el
  computador, o si no se puede, lo descarga. En la lista y en Guardados:
  "Enviar PDF" + "Descargar".
- **Dictado**: antes, un segundo toque llamaba `start()` otra vez (falla en
  silencio) y no había fin ni errores → "pegado". Ahora el botón cambia a
  "⏹ Detener", texto en vivo, se corta solo a los 60 s, y avisa sin señal
  (el dictado de Chrome funciona por internet), sin permiso de micrófono o
  sin voz. Se corrigió un "Probá" (voseo).
- Probado con `screenshot_aviso.mjs` (Supabase y GPS simulados).

---

## 44. Levantamiento racks: link para el personal ✅ (20-11-2026)

Link: `https://app-united.pages.dev/#levantamiento` (el primero, `#hidrolatina`, sigue abriendo; también desde la tarjeta del menú). Se llamó «Levantamiento Hidrolatina» hasta que Brayan lo renombró el mismo día.

**Sin «Solo mirar» (20-11):** «¿Quién eres?» pide solo el nombre y toda la app entra a registrar; `modoGuardado()` devuelve siempre `editar`, así que los celulares que tenían «Solo mirar» también pasan a registrar. Lo abre cualquiera, sin cuenta; firma con el nombre de «¿Quién eres?».

- **Racks 1 al 12.** Arriba solo los números de rack: el resumen NO va en esta pantalla (lo saca Planificación en el Excel).
- **Descarga · manifolds:** «pincel» Blanco · Hidrolatina / Gris · Comando / Borrar sobre el plano de 40 manifolds (`PlanoManifolds`, ahora con `rotulo` al medio y `data-mf`).
- **Alimentación · vasijas:** «pincel» Vasija aislada (azul) / Tapón interno a cambiar (anillo amarillo del canastillo) sobre el plano de 295 (`PlanoRack` modo fugas). Tocar de nuevo desmarca. El plano va a 560 px y se desliza, para tocar con guantes.
- **Corregir fácil y zoom (20-11):** tocar de nuevo una pieza marcada la desmarca (ya no hay botón «Borrar»); «↶ Deshacer» revierte lo último tocado, de a un paso (hasta 50, mientras la pantalla esté abierta). Zoom DENTRO del plano (−/+, «Ajustar» y pellizco con dos dedos, hasta 400 %), porque la app bloquea el zoom de página (`user-scalable=no`).
- **Datos:** `avance_item` con 3 actividades propias (`hidrolatina_manifold`, `hidrolatina_aislada`, `hidrolatina_tapon`) → sin SQL nuevo, funciona sin señal con la misma cola. ⚠️ NO usa `vasija_aislada`: Brayan pidió que esto no pase a los outage. Desmarcar guarda `hecho=false` con quién y cuándo.
- **Excel en Planificación** (home, «Descargar Excel»): hojas STATUS (por rack, con la lista de manifolds sin revisar), MANIFOLDS (480 filas) y VASIJAS (solo las marcadas).
- Código: `src/Hidrolatina.tsx`, `src/levantamientoHidro.ts` (no `hidrolatina.ts`: Windows no distingue mayúsculas). Prueba con Supabase simulado: `node screenshot_hidrolatina.mjs` (levanta su propio Vite en :5199).

## 45. «Traer lo que quedó abierto» ya no copia: mueve ✅ (25-11-2026)

🔴 Brayan: al traer lo pendiente no quedaban los archivos, la información ni las subtareas, y los compromisos se repetían.
Causa: `arrastrarPendientes` COPIABA la actividad con id nuevo y dejaba la original abierta en la semana anterior. Subtareas (`padre_id`) y archivos (`adjuntos.objeto_id`) cuelgan del id, así que quedaban en la copia vieja; y cada semana nacía otra copia (una llegó a 8).
Arreglo: ahora MUEVE la actividad y sus subtareas, igual que «Cerrar la semana». Si en la semana ya hay una con el mismo nombre, `juntarEn` le pasa subtareas, archivos, información, cierre y correo, y borra la repetida.
Datos: al 25-11 había 118 copias repetidas en 41 actividades (120 subtareas y 20 archivos repartidos en semanas viejas). Juntarlas no duplica ninguna subtarea (142 antes y después).

## 46. Borrar secciones de Planificación y pestañas de Proyectos MIP ✅ (25-11-2026)

Brayan no encontraba cómo borrarlas. Home de Planificación: botón visible «✎ Editar o borrar secciones» arriba de las tarjetas; cada sección propia tiene «🗑 Borrar» con confirmación (Sí, borrar / No); las fijas dicen «Fija: no se borra». Borrar una sección es definitivo (sus ítems se van en cascada). Proyectos MIP: «🗑 Borrar sección» junto a «Cambiar nombre», con confirmación; NO borra: deja `proyectos.activo = false` y la pestaña desaparece, con sus actividades, archivos y comentarios guardados para recuperarlos. La minuta tampoco muestra lo pendiente de esas pestañas. Prueba: `node screenshot_borrar_secciones.mjs`.

## 📋 Otros pendientes
- **Entrega de turno**: que el parte del grupo de WhatsApp actualice las tapas
  (hoy se edita a mano, o Brayan pega el texto y Claude lo carga).
- ✅ (24-10, §43) **Materiales por modo de falla**: el generador `scripts/gen_catalogo.py` nunca
  corrió porque **busca el Excel en la ruta equivocada** — apunta a
  `OneDrive\Escritorio\` y el archivo está en `OneDrive\Escritorio\Planificacion\`.
  Por eso `src/catalogo.ts` no existe y la app sigue usando 5 modos de falla
  inventados a mano en `types.ts` (uno dice literal "cargar desde catálogo real")
  en vez de los 14 modos / 69 repuestos SAP reales. Arreglar la ruta, correrlo,
  integrarlo. Brayan iba a pasar los modos de falla por vasija para la compra.
- Fugas: el lado descarga ya está soportado en la base (`marcas_fuga.lado`) pero
  la vista de vasijas sigue fija en alimentación — falta exponerle el selector.
  También falta exportar el diagrama de fugas a PDF (incluyendo la vista de
  manifold y el comentario del rack) y un botón para limpiar marcas por parada.
- **Falta marcar la vasija aislada**: Brayan dijo que hay 1, pero no cuál.
  Se marca desde el detalle de la tapa → "Marcar vasija aislada".
- Módulos que faltan del mapa original: entrega de turno, reporte de equipo,
  plan de semana, mantenciones futuras, login.

---

## 🛠 Notas técnicas
- **Stack**: Vite + React + TypeScript · Dexie/IndexedDB (offline) · jsPDF ·
  vite-plugin-pwa · Supabase (sync) · se publica solo al entrar a `main`: Cloudflare
  → `app-united.pages.dev`, y la Action `publicar-github-pages.yml` → GitHub Pages.
  `npm run deploy` queda para publicar GitHub Pages a mano.
- **Identidad visual**: rojo corporativo `rgb(192,0,0)` (`--accent`), el mismo
  del escáner de membranas, y el logo de United en la barra superior
  (`public/united.png`, 1738×595 con fondo transparente). Va sobre placa
  blanca: el isotipo es rojo sobre blanco y en el azul de la barra el rojo se
  apaga y la barra gris del logo desaparece.
- **Claude puede ver la app**: Playwright instalado. `node screenshot.mjs` saca
  captura del local; `screenshot_online.mjs`, de la versión publicada.
  Regla aprendida: **capturar y mirar antes de decir que está listo.**
- Los planos de referencia están en
  `C:\Users\braya\OneDrive\Escritorio\Planificacion\`.

## 47. Corregir el texto de las subtareas (25-11-2026)
Brayan: «a las subtareas se pueda modificar lo escrito». Componente nuevo
`src/TextoEditable.tsx`: se toca el texto o el lápiz ✎ → cuadro de texto con
«Guardar» (o Enter) y «Cancelar» (o Escape). Está en:
- Minuta → ficha de la tarea → Subtareas (`cambiarCampos(id, {titulo})`).
- Secciones creadas → ficha → Subtareas (`datos.nota`).
- Proyectos MIP → al abrir una actividad o subtarea, «Texto de la actividad/subtarea».
Prueba simulada: `node screenshot_editar_subtarea.mjs`.

## 48. Salas eléctricas EWS y PO (30-11-2026)
Brayan: «crear una base para agregar en un trabajo de la sala eléctrica, cada uno
agregar imágenes y trabajos pendientes, materiales necesarios por cada sala» +
«que se pueda cargar más salas eléctricas». Tarjeta fija `salas` en Planificación.
- SQL `sql/34_salas_electricas.sql` (YA APLICADA): `salas_electricas`,
  `sala_trabajos` (puerta, trabajo, pendiente/realizado, materiales jsonb
  {material_id: cantidad}), `sala_materiales` (stock, en_sercabol). Solo
  `es_editor_plan()`. Sembrada con la planilla «Trabajos salas electricas EWS - PO»:
  7 salas, 27 trabajos (17 pendientes). Sala 16000 y 13 KVA salían dos veces en la
  planilla (dentro de 5 PO y sueltas): se cargaron una vez.
- `src/salas.ts` (datos + Excel), `src/PanelSalas.tsx` (inicio con tarjetas por
  sala, vista de sala con trabajos por puerta, vista de materiales con balance y
  matriz por sala), `src/Fotos.tsx` (miniaturas, cámara, achica a 1600 px;
  adjuntos con ambito `sala` / `sala_trabajo`).
- Borrar sala = `activa=false` (queda guardada). Borrar trabajo = real, con confirmación.
Prueba simulada: `node screenshot_salas.mjs`.

## 49. «Información» como registro: fecha y hora solas, lo nuevo arriba (07-12-2026)
Brayan: siempre escribía a mano la fecha de cada avance y lo nuevo quedaba al
final; «lo que ya se escribió no se pueda borrar, así nos queda como un registro».
- `src/Bitacora.tsx` reemplaza el cuadro «Información» en la ficha de la Minuta
  (`FichaTarea`) y de las secciones creadas (`FichaItem`): cuadro «Agregar avance»
  → se antepone «DD-MM HH:MM — texto» (hora de Chile) al campo `nota`. El
  historial se muestra SOLO LECTURA (fechas en rojo).
- `sql/35_informacion_solo_suma.sql`: trigger `nota_solo_suma` en `minuta_tareas`
  y `plan_seccion_items`: rechaza un cambio a `nota` que no contenga entero el
  texto anterior. Para corregir a mano (con OK de Brayan):
  `set local app.editar_nota = 'si';` en la misma transacción.
- PanelMinuta y PanelSeccion cambian el estado con UPDATE parcial
  (`cambiarCampos`/`cambiarItem`), no con la fila entera (podía pisar la nota).
- `juntarEn` (traer lo pendiente) suma la información vieja DEBAJO.
- Proyectos MIP: comentarios con lo más nuevo arriba y el cuadro para comentar
  antes de la lista. `cuandoComentario` rellena con cero (07-12, no 7-12).
Prueba simulada: `node screenshot_bitacora.mjs`.

## 50. Borrar un avance + zoom nativo en el levantamiento (07-12-2026)
- Brayan: «sí me gustaría que se pueda borrar, cosa de que si me equivoco lo
  elimino». Cada avance con fecha de la «Información» tiene 🗑 con «¿Borrar este
  avance? Sí/No». `sql/36_borrar_avance.sql` (YA aplicada): RPC
  `borrar_avance(p_tabla, p_id, p_bloque)` saca SOLO un bloque «DD-MM HH:MM — …»
  completo (pone `app.editar_nota='si'` local para pasar el trigger de la 35).
  El texto antiguo, sin fecha, sigue sin poder borrarse. `sellar` junta las
  líneas en blanco del avance para que cada avance sea un solo bloque.
- Levantamiento racks: «el zoom solamente me agranda una parte y no me deja
  navegar libre». Fuera el zoom propio (caja con −/+ y barras); ahora se usa el
  ZOOM NATIVO del celular: `useZoomNativo()` cambia el meta viewport a
  `user-scalable=yes, maximum-scale=8` mientras la pantalla está abierta y lo
  devuelve a `no` al salir; `index.html` lo abre con zoom desde el inicio si se
  entra por `#levantamiento`. El plano calza en la pantalla (`.hidro-plano`,
  `touch-action: manipulation` = pellizco y arrastre sí, doble toque no).
  ⚠️ No se pudo simular un pellizco real en la prueba (Chromium headless no hace
  zoom ni en una página de ejemplo): confirmar en el celular.
Pruebas: `node screenshot_hidrolatina.mjs`, `node screenshot_zoom_levantamiento.mjs`.

## 51. Borradores que no se pierden + sin leyenda del zoom (07-12-2026)
- Brayan: «al escribir en las observaciones me salgo y se elimina lo escrito;
  debería mantenerse como en WhatsApp». `src/borrador.ts` → `useBorrador(clave)`:
  como useState('') pero guardado en localStorage (`united_borrador:<clave>`)
  hasta que se envía (poner '' lo borra). Aplicado a: avance de la Información
  (Minuta y secciones, por actividad), subtarea nueva (por actividad), tarea y
  observación nueva de la Minuta, actividad/subtarea/comentario de Proyectos MIP
  (por pestaña o actividad) y actividad nueva de las secciones.
- Levantamiento: se quitó la leyenda «Pellizca con dos dedos…» (Brayan).
Prueba: `node screenshot_bitacora.mjs` (escribe, sale, vuelve y recarga).
- Fichas de la Minuta, de las secciones y «Nueva sección»: tocar AFUERA ya no las
  cierra (Brayan: «muy sensible la salida»); se cierran con ✕ o con atrás.
  `TextoEditable`: si se borra todo el texto no sale del modo edición.
- Atrás del teléfono mientras se escribe (Brayan: en la Minuta, al borrar el
  título «se sale de inmediato» — la tecla de borrar está en el borde y un roce
  cuenta como gesto de atrás): `alVolverAtras()` en `navegacion.ts`. Si hay un
  cuadro de texto activo, el primer atrás solo lo suelta y baja el teclado (se
  vuelve a empujar la capa); el siguiente cierra. La ✕ (`volver()`) cierra siempre.

## 52. Bicapa Planta 0 en Planificación (09-12-2026)

Brayan: «súbelo al link de la app united y le pones bicapa planta 0». Sección fija `bicapas` (orden 36, 🛢️), solo editores de planificación.

- `src/PanelPlanta0.tsx` abre en un marco dos páginas armadas fuera de la app: el recorrido 2D (satélite de Coloso → fila de bicapas 10–21 → esquema de la lámina con válvulas y cañerías → ficha) y el modelo 3D del bicapa de la etapa 1 (Blender → GLB → three.js).
- **Privado a propósito:** el repositorio es público, así que las páginas (láminas, stock codes, imagen de la planta) NO van en `/public`: se guardan en el bucket privado `adjuntos` como `planta0/bicapas.html` y `planta0/bicapa3d.html`. Si faltan, el panel pide subirlas una vez (Brayan las elige desde su OneDrive: `Escritorio\Claude\App_United\Prueba_Planta0_Bicapas.html` y `Escritorio\Claude\Planta0_Bicapas_3D\Bicapa_3D.html`). «Actualizar pantallas» las reemplaza.
- Las páginas guardan por `window.planta0Api`: seguimiento en `planta0_valvula_eventos` (sql/37, RLS `es_editor_plan`) y fotos en `adjuntos` con ambito `planta0_valvula` y objeto `<bicapa>-<válvula>`. Abiertas solas (fuera de la app) guardan en el equipo, como prueba.
- Fuentes: prototipo 2D en `OneDrivescritorioClaudePlanta0_Bicapas_3Dprototipo_2d` (`plantilla8.html` + `armar.py`); 3D en `OneDrive\Escritorio\Claude\Planta0_Bicapas_3D\` (`build_bicapa.py`, `visor_plantilla.html`, `armar_visor.py`).
- Prueba con Supabase simulado: `node screenshot_planta0.mjs` (carga de pantallas, registro en la válvula I del bicapa 10, 3D).
- Pendiente: medidas reales del estanque y fotos del cabezal; etapa 2 en 3D; reemplazar la foto cercana de Google Earth por una de dron o comprada.

## 53. Bicapa Planta 0 para cualquier persona (09-12-2026)

Brayan: «que se pueda ver cualquier persona». Tarjeta en el menú principal y link propio `…/#bicapas` que abre sin sesión (`<PanelPlanta0 soloVer />`): se ve el satélite, los esquemas, las fichas, el seguimiento, las fotos y el 3D; registrar y subir fotos sigue siendo solo desde Planificación (la página oculta el formulario cuando `planta0Api.registrar` no existe).
- sql/38: bucket `planta0` público para leer (las dos pantallas, fuera de GitHub; suben/borran solo editores de planificación) y lectura para `anon` de `planta0_valvula_eventos` y de las fotos `adjuntos` ambito `planta0_valvula`. Reemplaza lo de §52 de guardar las pantallas en `adjuntos/planta0/`.
- Prueba: `node screenshot_planta0.mjs` ahora también abre `#bicapas` sin sesión.

## 54. 3D de la etapa 2 y pantallas ya cargadas (09-12-2026)

Brayan: «la etapa 2 aplica lo mismo que hicimos para la etapa 1». `build_bicapa.py -- --etapa 2` arma el bicapa 17–21 (misma disposición; 14" en alimentación, filtrada y flujómetro, 12" en vaciado y placa, VI con ACTAIR 50 c/reductor, códigos XV 03xx y la nota de la válvula II). `armar_visor.py` deja `Bicapa_3D.html` (E1) y `Bicapa_3D_E2.html` (E2); el panel abre `bicapa3d_e2.html` para los bicapas 17 al 21.
- Las tres pantallas se cargaron al bucket `planta0` con una política temporal de subida para `anon` limitada a esos tres nombres, que se borró apenas terminó (`planta0_carga_temporal_abrir/cerrar`). El bucket las entrega como text/plain; el panel las convierte en página igual.

## 55. 3D al instante y sin trabarse (09-12-2026)

Brayan: «se quedó pegado al abrir el 3D … tiene que ser al instante». Causa: un comentario `//` dentro de una línea dejó sin cerrar el código del visor (error de sintaxis en todos los navegadores). Corregido y revisado con WebKit (motor del iPhone; `MOTOR=webkit node screenshot_planta0.mjs`).
- Ahora el 2D nunca se desmonta y el 3D de la etapa se precarga escondido apenas se abre un bicapa (`planta0Api.precargar3d`); mientras no se ve no dibuja (`__pausa3d`). Al tocar «Ver en 3D» aparece al instante (Chromium 0,2 s; WebKit 1,1 s en máquina sin GPU) y al volver el esquema queda donde estaba. La misma página 3D sirve para todos los bicapas de la etapa (`#n=` con hashchange).

## 52. Outage del Rack 8 (12-12-2026)
Brayan: «agregar el outage rack 8, las mismas consideraciones que tuvimos en el
rack 6». En `rackOutage.ts`, primero de la lista (outage en curso): EWS, manifold
flexible, retiro de tapa simple. «Inspección interior Sideport» también en el 8
(`racks: [3, 6, 8]`). Carguío SIN escaneo, como el 6 (`escaneoEnRacks: [3]`).
Mismas 15 actividades que el Rack 6. Sin migración: `avance_item` separa por rack.

## 53. Inspección de fugas digital — PRUEBA en el link `#fugas` (20-12-2026)
Brayan: digitalizar la identificación de fugas: registrar en la app → pauta de
mantención → verificación → PDF para la OT → base → informe del lunes. Reglas
suyas: registran los mecánicos y verifica el supervisor; firma dibujada, de
todos; ⛔ la pauta BHP NO se toca (solo se le carga la información); nada se
escribe a mano, se selecciona del diagrama; Piedmont ahora es Victaulic (MF3);
«Pitting de vasija»; Tapa solo en racks 10-11-12; MF14 = Manguera de tubing;
Alta conductividad es otro parámetro (no fuga); venteos del diagrama del outage.
- `src/fugasInsp.ts`: catálogo (`ITEMS`: cod, nombre, casillero de la pauta, MF),
  semana United (`semanaInspeccion`), hallazgos en `avance_item` actividad
  `inspfuga:<semana>` con item `ubicacion~cod~lado` (viaja sin señal), rack
  revisado (`inspfuga_rack`), marca de firma (`inspfuga_firma`) y envío
  (`inspfuga_cierre`); firmas, verificación y plantilla contra `sql/37`.
- `src/InspeccionFugas.tsx`: 3 pasos. Registro (racks 1-12 · Alimentación /
  Descarga / Manifold / Venteos y flange; hoja con las opciones al tocar),
  Firmas (4 mantenedores, `Firma.tsx` recorta el trazo), Supervisor (con cuenta:
  N° de aviso por casillero, OT, firma → recién ahí «Descargar la pauta»).
- `src/pdfPauta.ts` + `src/pautaCampos.ts`: pdf-lib abre el PDF ORIGINAL y
  escribe en los 168 casilleros (mapa sacado con PyMuPDF de la v2) y en la tabla
  de firmas; lo que no cabe a 6,2 pt va a un anexo al final. Racks sin revisar
  quedan en blanco; revisado sin fuga = «N».
- `sql/37_inspeccion_fugas.sql` (YA APLICADA): `fuga_firmas` (anon solo inserta
  mantenedor; leer = supervisión/planificación), `fuga_verificaciones`,
  `fuga_plantillas` (el PDF en blanco en base64: lo sube Planificación una vez
  desde el paso 3; NO va en el repo porque es documento controlado de BHP).
- Pendiente: MF14 no tiene casillero (hoy se anota en Tubing-Bushing); «Tapón de
  manifold» tiene casillero pero no MF; firmar exige señal; cargar la base
  histórica y armar el informe del lunes; agente anti-repetidas; ponerlo en el menú.
Prueba simulada: `node screenshot_inspeccion_fugas.mjs <pauta_en_blanco.pdf>`.
- 20-12 (2ª vuelta, revisión de Brayan sobre el PDF y la app):
  · PDF: todo lo que carga la app va en NEGRITA y NEGRO; en los casilleros TR e I
    van las INICIALES de quienes hicieron la actividad (`casillasIniciales`: dos
    personas = una por casillero; una = la misma en ambos; 3-4 = repartidas);
    si la lista no cabe, se escriben las fugas que caben + «(sigue en anexo)»,
    nunca un total. Manguera de tubing (MF14) va SOLO al anexo, por rack.
  · App: los venteos van ARRIBA del diagrama de vasijas (alimentación 2 de alta;
    descarga 2 de alta + 2 de baja) y el flange debajo; se quitó la pestaña de
    venteos. «Alta conductividad» fuera por ahora. Paso 2 con VISTA PREVIA de la
    pauta (misma lógica del PDF) y N° de OT que anota el mantenedor
    (`inspfuga_ot`). La firma del mantenedor funciona SIN señal: sube por la
    cola (`fuga_firma` en `sync.ts`; 23505 = ya subió).
  · La pauta en blanco queda guardada como base (`fuga_plantillas`).
  · Pendiente: cambiar el diagrama de manifolds por el de la propuesta Comando
    MFH-V11 (40 manifolds con tipo A–I; falta confirmar orientación).

## 56. Inspección de fugas — primer feedback real de Brayan (20-12-2026)

Probó la pantalla en su iPhone y dio cinco observaciones. Qué se hizo:

1. **«La firma no funciona».** Al servidor nunca le llegó una firma (revisado en
   los registros de Supabase): fallaba el dibujo en el iPhone. La pantalla
   permite zoom y, ampliada, el dedo arrastraba la página en vez de dejar trazo.
   `Firma.tsx` se rehízo: se firma en una hoja a pantalla completa, sin zoom
   mientras está abierta (`useSinZoomMientras` en `Hidrolatina.tsx`), y el trazo
   se lee con los eventos de TOQUE (`touchstart`/`touchmove` con
   `preventDefault`), no con pointer events. En Chromium con toque real la
   versión vieja SÍ dibujaba: la falla es propia de iOS y **no se pudo
   reproducir acá**; falta que Brayan confirme en su teléfono.
2. **Recuadro gigante con zoom.** `visor.tsx` (`HojaVisor`): la hoja se ancla a
   `visualViewport` y se achica por el factor del zoom, así sale completa y a
   tamaño normal aunque el plano esté ampliado; al cerrar, el plano sigue donde
   estaba. Dentro va `DiagramaVasija.tsx`: el dibujo de la vasija con cada pieza
   tocable (tapón, canastillo, sideport N/S, victaulic N/S, americana, pitting,
   y tapa solo en racks 10-12) más la lista de botones. En DESCARGA el norte va
   a la izquierda (el plano va espejado); `PlanoRack` recibió `ladosEspejo`.
   Además el plano entra mostrando UN semi rack (se ve al doble); «Todo» sigue.
3. **Manifold:** misma hoja nueva; «Tapón de manifold» ya no se puede marcar
   (el casillero sigue en la pauta, que no se toca).
4. **Pauta cargada:** la pauta en blanco quedó en `fuga_plantillas` (subida por
   una tabla de paso de un solo uso, ya borrada; md5 verificado). Con cuenta,
   «Ver la pauta llena (PDF)» está en los pasos 2 y 3 en cualquier momento; sin
   la firma del supervisor el archivo sale como «BORRADOR». Se quitó «Copiar el
   link de esta pantalla».
5. **Flanges:** van en el plano donde están en terreno (foto de Brayan): dos
   por colector, uno al medio y uno abajo, negros; amarillos si fugan. Ids
   `FLANGE-<A|B>-<medio|abajo>`; el `FLANGE` suelto de la primera versión se
   sigue leyendo.

De paso: en descarga, marcar el victaulic de la C16 rompía el plano
(`copleX` buscaba el tramo en el plano de alimentación). Corregido.

Sin cuenta el mecánico sigue viendo la vista previa en tabla, no el PDF: la
pauta en blanco es documento controlado y solo la leen supervisión y
planificación. Pendiente de que Brayan decida si la abre.

Prueba: `node screenshot_inspeccion_fugas.mjs <pauta.pdf>` (celular táctil,
Supabase simulado). El zoom real no se puede simular en Chromium: la hoja se
comprobó con un `visualViewport` simulado (zoom 3), no en un iPhone.

## 57. Inspección de fugas — segunda vuelta: americana y manifold (20-12-2026)

Brayan, mismo día, después de probar lo de la sección 56:

1. **«Por el lado de alimentación no va la americana; en descarga va la
   americana en vez de tapón.»** El centro de la vasija cambia según el lado:
   tapón en alimentación, americana (hexágono) en descarga. La lista de abajo
   sigue la misma regla (`itemsDeVasija(rack, sector)`), y el plano pinta el
   centro de la vasija con la americana en descarga. La pauta no cambia: los
   casilleros «Tapón» y «Americana» siguen los dos.
2. **«Si hago un clic en un manifold me debe dar la opción de hacer clic en el
   lugar de la fuga.»** Nuevo `DiagramaManifold.tsx`: la barra y, por cada
   vasija que cuelga del manifold, su brazo, su tubing y su manguera, cada uno
   con su recuadro de toque (42 × 52 px en un celular). Abajo queda la misma
   lista por vasija.
3. **«Eso amarillo es la manguera; haz un tubing blanco.»** La manguera va
   amarilla, como en el plano de Planificación; el tubing (casillero
   «Tubing-Bushing») es la pieza blanca entre el brazo y la manguera.

**Cambio de datos:** el brazo, el tubing y la manguera ahora se guardan con la
VASIJA como ubicación («L10~brazo~»), no con el manifold; la barra sigue con
el id del manifold («LM2~manifold~»). `manifoldDe(h)` dice a qué manifold
pertenece cada hallazgo (para el número del plano y los textos). En la pauta
queda «Rack 03 - Brazo · DESC: B12»: la ubicación sale del diagrama, no a mano.
No había ningún hallazgo de manifold marcado en producción, así que no hubo
que migrar nada.

**21-12 — sector del supervisor.** Brayan, mirando el paso 3: «aquí debe ir un
sector donde salga el nombre del supervisor y su firma». En «Verificar y
firmar» va ahora un recuadro (`.insp-supervisor`) con el nombre a la izquierda
y la firma a la derecha: vacío dice «Toca aquí para firmar» (abre la misma
hoja de firma); firmado muestra la firma y cuándo. La firma del supervisor
salió de la grilla de arriba, que queda solo para los mantenedores.

## 58. Inspección de fugas — nombre del supervisor, Victaulic y trabajo adicional (21-12-2026)
- El nombre del supervisor se ESCRIBE en el paso 3 (parte con el de la cuenta o el último que firmó en ese celular); lo escrito queda como borrador hasta firmar y es el que va a la firma y a la pauta.
- En la tabla de avisos el casillero «Piedmont» se llama solo «Victaulic» (sin «casillero»). La pauta impresa no cambia.
- «Trabajo adicional identificado» (última página de la pauta): lo llena el supervisor, sin tope de filas (ítem mantenible con sugerencias, daño, prioridad Alta/Media/Baja, etiquetado S/N, trabajo requerido, N° de notificación libre si no hay aviso). Las 4 primeras van en la tabla de la pauta; de la 5 en adelante, y el texto completo de las que no caben, en el anexo, con una nota «Sigue en el anexo (N más)» en la banda del título. Sin filas, la tabla queda en blanco. Se guarda en `fuga_verificaciones.trabajos` (`sql/39_fugas_trabajo_adicional.sql`, aplicada) y como borrador en el celular hasta firmar.
- Bajo la tabla de avisos, una línea dice qué iniciales van en TR e I.
- El archivo se llama «Pauta de inspección Fuga EWS 2026-W51.pdf» (con «BORRADOR » adelante si falta la firma del supervisor); el borrador ya muestra lo que el supervisor tiene escrito.
- Ejemplos en gris dentro de cada cuadro (Brayan: «un ejemplo transparente, eso ayuda mucho»).

## 59. Inspección de fugas — cierre de la semana, TR/I según la pauta y cuenta que firma (21-12-2026)
- **Cada inspección es de su semana** (cambia el lunes). Al verificarla el supervisor, la app lo dice: «Inspección cerrada… La de la semana siguiente parte en blanco el lunes dd-mm». La semana nueva parte sin nada de la anterior.
- **No queda dando vuelta la anterior**: si una semana de las últimas 8 tiene algo registrado y nadie la cerró, sale un aviso amarillo «Quedó sin cerrar la inspección de la semana …» con «Abrir». Se termina ahí (firmas y supervisor) o el supervisor/Planificación la **anula** («no se hizo», con confirmación): queda cerrada sin pauta. Abajo, «Semanas anteriores» con su estado para volver a abrirlas (y bajar su pauta).
- **TR e I** según las instrucciones de la propia pauta (TR = Trabajo Requerido, Sí/No; I = Iniciales) y la regla de Brayan: TR «S» solo donde se anotó N° de aviso para ese rack e ítem; si no, «N/A». I = iniciales de todos los mantenedores («DL/IC»). Antes TR llevaba iniciales.
- **Cuenta que firma**: `fuga_firmas.cuenta` la pone la base sola (trigger, no se puede escribir otra); se ve bajo el nombre del supervisor. No va en `fuga_verificaciones` (se lee sin cuenta). `sql/40_fugas_cierre_y_cuenta.sql` (aplicada), también `fuga_verificaciones.anulada`.
- La OT y los N° de aviso del supervisor quedan como borrador hasta firmar (antes se perdían al cambiar de paso).

## 60. Inspección de fugas — reabrir una semana cerrada (22-12-2026)
- Brayan: «el punto está bloqueado, ahora no se puede hacer modificaciones». Al verificar, la semana queda solo para mirar y no había cómo volver atrás.
- **«Reabrir para corregir»** (supervisor o Planificación, con su cuenta y confirmación): los puntos se pueden cambiar de nuevo. Se conservan la OT, los avisos, el trabajo adicional y las firmas de los mantenedores. La pauta firmada antes deja de valer: el PDF sale «BORRADOR» y sin la firma anterior del supervisor hasta que firme otra vez. También sirve para una semana anulada por error.
- Al tocar un punto con la semana cerrada, la app dice por qué no cambia y ofrece reabrirla (antes no pasaba nada).
- Base: `fuga_verificaciones.reabierta / reabierta_por / reabierta_en` (`sql/41_fugas_reabrir.sql`, aplicada). ⚠️ Una fila de verificación ya NO significa «cerrada»: usar `estaCerrada(v)`. Para el Excel y los informes, tomar solo las filas con `anulada = false` y `reabierta = false`.
- Al volver a la app se relee el cierre (otro celular pudo cerrarla o reabrirla).
- En esta app se desplaza `<body>`, no la ventana: `window.scrollTo` no hace nada; usar `irArriba()`.
