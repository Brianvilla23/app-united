import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { iniciarSync } from './sync'
import { quienSoy, guardarQuienSoy } from './identidad'
import {
  ModoContexto, NOMBRE_MODO, guardarModo, modoGuardado, type ModoUso,
} from './permisos'
import { RACKS_OUTAGE, RACK_INICIAL, RackContexto, esP0, nombreRack, useCierres } from './rackOutage'
import { alVolverAtras, empujarCapa, volver } from './navegacion'
import AvisoForm from './AvisoForm'
import AndamioForm from './AndamioForm'
import Guardados from './Guardados'
import Fugas from './Fugas'
import Outage from './Outage'
import Venteos from './Venteos'
import Ovalamiento from './Ovalamiento'
import PlanoActividad from './PlanoActividad'
import ActividadP0 from './ActividadP0'
import Pruebas from './Pruebas'
import EntregaTurno from './EntregaTurno'
import Planificacion from './Planificacion'
import Supervisores from './Supervisores'
import PanelPGP from './PanelPGP'
import PanelDocumentos from './PanelDocumentos'
import Hidrolatina from './Hidrolatina'
import PanelPlanta0 from './PanelPlanta0'
import { esLinkLevantamiento } from './levantamientoHidro'
import { esLinkFugas } from './fugasInsp'
import InspeccionFugas from './InspeccionFugas'
import { iniciarPgp } from './pgp'
import { actividadesDe, type Actividad } from './actividades'
import { fechaCorta, fechaLarga } from './fecha'

type Vista = 'menu' | 'aviso' | 'andamio' | 'fugas' | 'tapas' | 'outage' | 'venteos' | 'actividad' | 'prueba' | 'ovalamiento'
  | 'entrega' | 'planificacion' | 'guardados' | 'supervisores' | 'pgp' | 'documentos' | 'hidrolatina' | 'bicapas' | 'inspfugas'

/** Pantallas a las que solo se entra desde una actividad del outage: el rótulo
    del atrás lleva el nombre de la actividad y no el genérico de la pantalla. */
const VISTAS_DE_ACTIVIDAD: Vista[] = ['tapas', 'actividad', 'prueba', 'venteos', 'ovalamiento']

const TITULOS: Record<Vista, string> = {
  menu: 'App United',
  aviso: 'Nuevo aviso',
  andamio: 'Levantamiento de andamio',
  fugas: 'Diagrama de fugas',
  tapas: 'Estado de tapas',
  outage: 'Outage',
  venteos: 'Cambio de venteos',
  actividad: 'Actividad del outage',
  prueba: 'Prueba de presión',
  ovalamiento: 'Inspección interior Sideport',
  entrega: 'Entrega de turno',
  planificacion: 'Planificación',
  guardados: 'Guardados',
  supervisores: 'Supervisores',
  pgp: 'PGP',
  documentos: 'Check list y documentos',
  hidrolatina: 'Levantamiento racks',
  inspfugas: 'Inspección de fugas',
  bicapas: 'Bicapa Planta 0',
}

function OfflineDot() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  const pendientes = useLiveQuery(() => db.outbox.count(), []) ?? 0
  return (
    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      {pendientes > 0 && <span className="net off">↑ {pendientes} por subir</span>}
      <span className={'net ' + (online ? 'on' : 'off')}>{online ? '● en línea' : '● offline'}</span>
    </span>
  )
}

// El logo de United, el mismo del escáner de membranas (fondo transparente).
// La barra de arriba es blanca con filo rojo, como la del escáner, así que el
// isotipo va directo: antes iba sobre una placa blanca porque el fondo era azul
// oscuro y ahí el rojo se apagaba y la barra gris del logo desaparecía.
function Marca() {
  return (
    <div className="brand">
      <img className="brand-logo" src="./united.png" alt="United" />
      <div><b>App United</b><small>Planta Desaladora · Coloso</small></div>
    </div>
  )
}

function QuienEres({
  inicial, modoInicial, onListo,
}: {
  inicial: string
  modoInicial: ModoUso
  onListo: (n: string, m: ModoUso) => void
}) {
  const [nombre, setNombre] = useState(inicial)
  // 20-11: ya no se elige entre mirar y registrar: se entra directo a registrar
  const modo: ModoUso = modoInicial
  const valido = nombre.trim().length >= 3

  return (
    <div className="quien-eres">
      <h2>¿Quién eres?</h2>
      <p>
        Tu nombre firma los avisos y actas que generes, y queda en el historial de cada
        tapa o fuga que marques. Se pregunta una sola vez en este celular.
      </p>
      <input
        autoFocus
        value={nombre}
        placeholder="Nombre y apellido"
        onChange={(e) => setNombre(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && valido) onListo(nombre, modo) }}
      />

      <button className="btn primary" disabled={!valido} onClick={() => onListo(nombre, modo)}>
        Continuar
      </button>
    </div>
  )
}

function Menu({ go, abrirOutage }: { go: (v: Vista) => void; abrirOutage: (rack: number) => void }) {
  const nAvisos = useLiveQuery(() => db.avisos.count(), []) ?? 0
  const nAndamios = useLiveQuery(() => db.andamios.count(), []) ?? 0
  const cierres = useCierres()
  const fecha = fechaLarga()

  return (
    <div className="menu">
      <div className="hero">
        <div className="hero-date">{fecha}</div>
        <h1>¿Qué necesitas<br />registrar hoy?</h1>
      </div>

      <div className="menu-grid">
        <button className="menu-card destacada" onClick={() => go('aviso')}>
          <span className="mc-ico rojo">📋</span>
          <span className="mc-txt"><b>Nuevo aviso</b><small>Informe técnico para la OT</small></span>
          <span className="mc-arrow">›</span>
        </button>
        {/* una tarjeta por rack: el outage en curso primero, los cerrados
            después. Agregar un rack es agregarlo en `rackOutage.ts`. */}
        {RACKS_OUTAGE.map((r) => {
          const cerrado = cierres.get(r.numero)
          return (
            <button key={r.numero} className="menu-card" onClick={() => abrirOutage(r.numero)}>
              <span className="mc-ico rojo">🗓️</span>
              <span className="mc-txt">
                <b>Outage {nombreRack(r.numero)}{cerrado ? ' · cerrado' : ''}</b>
                <small>
                  {cerrado
                    ? `Terminado${cerrado.fecha ? ` el ${fechaCorta(cerrado.fecha)}` : ''} · solo lectura`
                    : `Secuencia completa · ${actividadesDe(r.numero).length} actividades`}
                </small>
              </span>
              <span className="mc-arrow">›</span>
            </button>
          )
        })}
        {/* entrega de turno, fugas y andamios viven dentro de Supervisores,
            que pide cuenta (13-10-2026) */}
        <button className="menu-card" onClick={() => go('supervisores')}>
          <span className="mc-ico rojo">👷</span>
          <span className="mc-txt"><b>Supervisores</b><small>Entrega de turno, PGP, check list, fugas y andamios · con cuenta</small></span>
          <span className="mc-arrow">›</span>
        </button>
        <button className="menu-card" onClick={() => go('hidrolatina')}>
          <span className="mc-ico rojo">🔎</span>
          <span className="mc-txt"><b>Levantamiento racks</b><small>Racks 1 al 12 · manifolds Hidrolatina, vasijas aisladas y tapones</small></span>
          <span className="mc-arrow">›</span>
        </button>
        <button className="menu-card" onClick={() => go('bicapas')}>
          <span className="mc-ico slate">🛢️</span>
          <span className="mc-txt"><b>Bicapa Planta 0</b><small>Filtros 10 al 21 · válvulas, seguimiento y 3D</small></span>
          <span className="mc-arrow">›</span>
        </button>
        <button className="menu-card" onClick={() => go('planificacion')}>
          <span className="mc-ico slate">🗂️</span>
          <span className="mc-txt"><b>Planificación</b><small>Proyectos y entregas · con cuenta</small></span>
          <span className="mc-arrow">›</span>
        </button>
        <button className="menu-card" onClick={() => go('guardados')}>
          <span className="mc-ico slate">🗂️</span>
          <span className="mc-txt"><b>Guardados</b><small>{nAvisos + nAndamios} registros · PDF y respaldo</small></span>
          <span className="mc-arrow">›</span>
        </button>
      </div>

      <div className="stats">
        <div className="stat"><b>{nAvisos}</b><span>avisos</span></div>
        <div className="stat"><b>{nAndamios}</b><span>andamios</span></div>
      </div>

      <p className="menu-foot">Próximamente: materiales por modo de falla</p>
    </div>
  )
}

/** Fuerza la actualización cuando el celular quedó pegado con una versión
    vieja. Pasa porque GitHub Pages manda `Cache-Control: max-age=600` y el
    service worker puede seguir sirviendo lo guardado. Esto tira abajo el
    caché del navegador y vuelve a registrar el service worker.
    ⚠️ NO toca lo registrado en el celular: eso vive en otra base (Dexie). */
async function forzarActualizacion(): Promise<void> {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations() ?? []
    await Promise.all(regs.map((r) => r.unregister()))
    const claves = await caches?.keys() ?? []
    await Promise.all(claves.map((k) => caches.delete(k)))
  } catch { /* si el navegador no deja, igual recargamos */ }
  location.reload()
}

/** Cuándo se compiló lo que está corriendo en este celular. Si no calza con
    lo último que se subió, la app quedó pegada con una versión vieja. */
function sello(): string {
  const d = new Date(__COMPILADO__)
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${dos(d.getDate())}-${dos(d.getMonth() + 1)} ${dos(d.getHours())}:${dos(d.getMinutes())}`
}

const esLinkBicapas = () => /^#bicapas($|[?&/])/.test(location.hash)

export default function App() {
  // El link del levantamiento (…/#levantamiento) abre directo esa pantalla.
  // y el de Bicapa Planta 0 (…/#bicapas) abre esa, para cualquier persona y sin sesión.
  const [vista, setVista] = useState<Vista>(() => esLinkLevantamiento(location.hash) ? 'hidrolatina' : esLinkBicapas() ? 'bicapas' : esLinkFugas(location.hash) ? 'inspfugas' : 'menu')
  const [actAbierta, setActAbierta] = useState<Actividad | null>(null)
  // el rack que se está viendo: lo elige la tarjeta del menú
  const [rack, setRack] = useState(RACK_INICIAL)

  // De dónde se vino, en el momento de entrar. Va en un ref porque el cierre de
  // la capa se guarda al navegar y tiene que ver la pantalla de ESE momento,
  // no la que quede después.
  const vistaRef = useRef<Vista>('menu')
  vistaRef.current = vista

  /** Cada pantalla empuja su propia capa: así el atrás desanda de a una y no
      se salta niveles ni se queda pegado. */
  const irA = (v: Vista) => {
    const anterior = vistaRef.current
    setVista(v)
    empujarCapa(() => setVista(anterior))
  }

  // Entrando por el link, el atrás lleva al menú en vez de salir de la app.
  useEffect(() => {
    if (esLinkLevantamiento(location.hash) || esLinkBicapas() || esLinkFugas(location.hash)) {
      empujarCapa(() => { setVista('menu'); history.replaceState(null, '', location.pathname + location.search) })
    }
  }, [])

  useEffect(() => {
    window.addEventListener('popstate', alVolverAtras)
    return () => window.removeEventListener('popstate', alVolverAtras)
  }, [])
  const [yo, setYo] = useState(quienSoy())
  const [modo, setModo] = useState<ModoUso>(modoGuardado())
  const [editandoNombre, setEditandoNombre] = useState(false)
  /** Al entrar con cuenta de supervisión se firma con el nombre de la cuenta. */
  const nombreDeCuenta = useCallback((n: string) => {
    if (n === quienSoy()) return
    guardarQuienSoy(n)
    setYo(quienSoy())
  }, [])
  useEffect(() => { iniciarSync(); iniciarPgp() }, [])

  const confirmarNombre = (n: string, m: ModoUso) => {
    guardarQuienSoy(n)
    guardarModo(m)
    setYo(quienSoy())
    setModo(m)
    setEditandoNombre(false)
  }

  // Bicapa Planta 0 es solo para mirar: no pide nombre (Brayan, 09-12: «que se pueda ver cualquier persona»)
  if ((!yo || editandoNombre) && vista !== 'bicapas') {
    return (
      <div className="app">
        <header className="topbar">
          <Marca />
        </header>
        <main className="main">
          <QuienEres inicial={yo} modoInicial={modo} onListo={confirmarNombre} />
        </main>
      </div>
    )
  }

  return (
    <ModoContexto value={modo}>
    <RackContexto value={rack}>
    <div className="app">
      <header className="topbar">
        {vista === 'menu' ? (
          <Marca />
        ) : (
          <button className="back" onClick={volver}>
            ‹ {actAbierta && VISTAS_DE_ACTIVIDAD.includes(vista) ? actAbierta.nombre
              : vista === 'outage' ? `Outage ${nombreRack(rack)}` : TITULOS[vista]}
          </button>
        )}
        <OfflineDot />
      </header>
      <div className={'quien-bar' + (modo === 'ver' ? ' mirando' : '')}>
        <span>
          <b>{NOMBRE_MODO[modo]}</b> · {yo}
        </span>
        <button onClick={() => setEditandoNombre(true)}>cambiar</button>
      </div>
      <main className="main">
        {vista === 'menu' && <Menu go={irA} abrirOutage={(r) => { setRack(r); irA('outage') }} />}
        {vista === 'aviso' && <AvisoForm onSaved={() => irA('guardados')} />}
        {vista === 'andamio' && <AndamioForm onSaved={() => irA('guardados')} onCrearSubsecuente={() => irA('aviso')} />}
        {vista === 'fugas' && <Fugas />}
        {vista === 'tapas' && <Fugas modoInicial="tapas" actividad={actAbierta?.tipo === 'tapa' ? actAbierta.id : 'retiro_tapas_alim'} titulo={actAbierta?.tipo === 'tapa' ? actAbierta.nombre.toUpperCase() : undefined}
          ladoFijo={actAbierta?.tipo === 'tapa' ? actAbierta.lados[0] : undefined} />}
        {vista === 'outage' && <Outage onAbrir={(a: Actividad) => {
          setActAbierta(a)
          // el Rack 4 P0 abre todas sus actividades en su propia pantalla
          if (esP0(rack)) { irA('actividad'); return }
          irA(a.tipo === 'tapa' ? 'tapas'
            : a.tipo === 'venteo' ? 'venteos'
            : a.tipo === 'fugas' ? 'prueba'
            : a.tipo === 'oval' ? 'ovalamiento'
            : 'actividad')
        }} />}
        {vista === 'venteos' && <Venteos actividad="cambio_venteo" />}
        {vista === 'ovalamiento' && <Ovalamiento />}
        {vista === 'actividad' && actAbierta && (esP0(rack)
          ? <ActividadP0 key={actAbierta.id} actividad={actAbierta} />
          : <PlanoActividad actividad={actAbierta} />)}
        {vista === 'prueba' && actAbierta && <Pruebas actividad={actAbierta} />}
        {vista === 'entrega' && <EntregaTurno />}
        {vista === 'planificacion' && <Planificacion />}
        {vista === 'guardados' && <Guardados />}
        {vista === 'supervisores' && <Supervisores go={irA} onNombre={nombreDeCuenta} />}
        {vista === 'pgp' && <PanelPGP />}
        {vista === 'documentos' && <PanelDocumentos />}
        {vista === 'hidrolatina' && <Hidrolatina />}
        {vista === 'inspfugas' && <InspeccionFugas onNombre={nombreDeCuenta} />}
        {vista === 'bicapas' && <PanelPlanta0 soloVer />}
      </main>
      <footer className="app-foot">
        <span>App United v0.2 · uso interno · versión del {sello()}</span>
        <button
          className="btn sm ghost"
          title="Si te aparece algo viejo, esto la deja al día. No borra lo que registraste."
          onClick={() => {
            if (!navigator.onLine) { alert('Necesitas señal para actualizar.'); return }
            void forzarActualizacion()
          }}
        >
          Actualizar la app
        </button>
      </footer>
    </div>
    </RackContexto>
    </ModoContexto>
  )
}
