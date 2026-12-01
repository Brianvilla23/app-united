// Salas eléctricas (EWS y PO) en Planificación: cada sala con sus trabajos
// pendientes y realizados, fotos y los materiales que piden.
// Brayan, 30-11-2026: «crear una base para agregar en un trabajo de la sala
// eléctrica, cada uno agregar imágenes y trabajos pendientes, materiales
// necesarios por cada sala» + «que se pueda cargar más salas eléctricas».
import { useCallback, useEffect, useMemo, useState } from 'react'
import { quienSoy } from './identidad'
import { uuid } from './util'
import Fotos from './Fotos'
import TextoEditable from './TextoEditable'
import {
  bajarExcelSalas, borrarTrabajo, guardarMaterial, guardarSala, guardarTrabajo, requeridos,
  traerMateriales, traerSalas, traerTrabajos,
  type Material, type Sala, type TrabajoSala,
} from './salas'

type Vista = { tipo: 'inicio' } | { tipo: 'sala'; id: string } | { tipo: 'materiales' }
type Filtro = 'pendiente' | 'realizado' | 'todos'

/** «Chapa exterior ×5 · Manilla acero ×5» en chips. */
function ChipsMateriales({ cuenta, materiales, vacio }: {
  cuenta: Record<string, number>; materiales: Material[]; vacio?: string
}) {
  const lista = materiales.filter((m) => (cuenta[m.id] ?? 0) > 0)
  // materiales que ya no están en el catálogo, para no esconderlos
  const sueltos = Object.keys(cuenta).filter((k) => cuenta[k] > 0 && !materiales.some((m) => m.id === k))
  if (lista.length === 0 && sueltos.length === 0) return vacio ? <small className="hint">{vacio}</small> : null
  return (
    <div className="mat-chips">
      {lista.map((m) => <span key={m.id} className="mat-chip">{m.nombre} <b>×{cuenta[m.id]}</b></span>)}
      {sueltos.map((k) => <span key={k} className="mat-chip">{k} <b>×{cuenta[k]}</b></span>)}
    </div>
  )
}

/** Cantidades por material con − y +: sirve al crear y al corregir un trabajo. */
function EditorMateriales({ valor, materiales, onCambio }: {
  valor: Record<string, number>; materiales: Material[]; onCambio: (v: Record<string, number>) => void
}) {
  const poner = (id: string, n: number) => {
    const v = { ...valor }
    if (n > 0) v[id] = n; else delete v[id]
    onCambio(v)
  }
  return (
    <div className="mat-editor">
      {materiales.map((m) => {
        const n = valor[m.id] ?? 0
        return (
          <div key={m.id} className={'mat-fila' + (n > 0 ? ' on' : '')}>
            <span>{m.nombre}</span>
            <div className="stepper">
              <button type="button" disabled={n === 0} onClick={() => poner(m.id, n - 1)} aria-label={`Quitar ${m.nombre}`}>−</button>
              <b>{n}</b>
              <button type="button" onClick={() => poner(m.id, n + 1)} aria-label={`Sumar ${m.nombre}`}>+</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function PanelSalas() {
  const [salas, setSalas] = useState<Sala[]>([])
  const [trabajos, setTrabajos] = useState<TrabajoSala[]>([])
  const [materiales, setMateriales] = useState<Material[]>([])
  const [vista, setVista] = useState<Vista>({ tipo: 'inicio' })
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    try {
      const [s, t, m] = await Promise.all([traerSalas(), traerTrabajos(), traerMateriales()])
      setSalas(s); setTrabajos(t); setMateriales(m); setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron leer las salas.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  /** Envuelve cada escritura: guarda, recarga y muestra el error si falla. */
  const hacer = async (f: () => Promise<void>) => {
    try { await f(); await cargar() } catch (e) {
      setError(e instanceof Error ? `No se pudo guardar: ${e.message}` : 'No se pudo guardar.')
    }
  }

  const activas = salas.filter((s) => s.activa)

  if (cargando) return <p className="hint">Cargando las salas…</p>

  return (
    <div className="salas">
      {error && <p className="memb-aviso">{error}</p>}
      {vista.tipo === 'inicio' && (
        <Inicio
          salas={activas} trabajos={trabajos} materiales={materiales}
          abrir={(id) => setVista({ tipo: 'sala', id })}
          verMateriales={() => setVista({ tipo: 'materiales' })}
          agregarSala={(nombre) => hacer(() => guardarSala({
            id: 'sala-' + uuid(), nombre, nota: '', activa: true,
            orden: Math.max(0, ...salas.map((s) => s.orden)) + 10,
          }, quienSoy()))}
        />
      )}
      {vista.tipo === 'sala' && (() => {
        const sala = salas.find((s) => s.id === vista.id)
        if (!sala) return <p className="hint">Esa sala ya no está.</p>
        return (
          <VistaSala
            sala={sala} trabajos={trabajos.filter((t) => t.salaId === sala.id)} materiales={materiales}
            volver={() => setVista({ tipo: 'inicio' })} hacer={hacer}
          />
        )
      })()}
      {vista.tipo === 'materiales' && (
        <VistaMateriales
          salas={activas} trabajos={trabajos} materiales={materiales}
          volver={() => setVista({ tipo: 'inicio' })} hacer={hacer}
        />
      )}
    </div>
  )
}

// ------------------------------------------------------------------ inicio

function Inicio({ salas, trabajos, materiales, abrir, verMateriales, agregarSala }: {
  salas: Sala[]; trabajos: TrabajoSala[]; materiales: Material[]
  abrir: (id: string) => void; verMateriales: () => void; agregarSala: (nombre: string) => Promise<void>
}) {
  const [nueva, setNueva] = useState('')
  const [agregando, setAgregando] = useState(false)
  const deSalas = trabajos.filter((t) => salas.some((s) => s.id === t.salaId))
  const pendientes = deSalas.filter((t) => t.estado === 'pendiente').length
  const realizados = deSalas.length - pendientes

  const agregar = async () => {
    const n = nueva.trim()
    if (!n) return
    await agregarSala(n)
    setNueva(''); setAgregando(false)
  }

  return (
    <>
      <div className="minuta-resumen">
        <span><b>{salas.length}</b> salas</span>
        <span><b>{pendientes}</b> pendientes</span>
        <span className="ok"><b>{realizados}</b> realizados</span>
      </div>

      <div className="salas-acciones">
        <button className="btn sm" onClick={verMateriales}>📦 Materiales: qué falta pedir</button>
        <button className="btn sm ghost" onClick={() => void bajarExcelSalas(salas, deSalas, materiales)}>Bajar Excel</button>
      </div>

      <div className="salas-grid">
        {salas.map((s) => {
          const ts = trabajos.filter((t) => t.salaId === s.id)
          const pend = ts.filter((t) => t.estado === 'pendiente').length
          const pct = ts.length ? Math.round(((ts.length - pend) / ts.length) * 100) : 0
          return (
            <button key={s.id} className="sala-card" onClick={() => abrir(s.id)}>
              <div className="sala-card-top">
                <b>{s.nombre}</b>
                <span className={'sala-pend' + (pend === 0 ? ' ok' : '')}>
                  {pend === 0 ? (ts.length ? 'Al día' : 'Sin trabajos') : `${pend} pendiente${pend === 1 ? '' : 's'}`}
                </span>
              </div>
              <div className="sala-barra" aria-label={`${pct} % realizado`}><i style={{ width: pct + '%' }} /></div>
              <small>{ts.length - pend} de {ts.length} trabajos realizados</small>
              <ChipsMateriales cuenta={requeridos(ts)} materiales={materiales} />
            </button>
          )
        })}
      </div>

      {agregando ? (
        <div className="plan-nueva" style={{ marginTop: 12 }}>
          <input
            autoFocus value={nueva} placeholder="Nombre de la sala (ej. Sala eléctrica RO4)"
            onChange={(e) => setNueva(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void agregar(); if (e.key === 'Escape') setAgregando(false) }}
          />
          <button className="btn sm" disabled={!nueva.trim()} onClick={() => void agregar()}>Agregar</button>
          <button className="btn sm ghost" onClick={() => setAgregando(false)}>Cancelar</button>
        </div>
      ) : (
        <button className="btn add" style={{ marginTop: 12, width: '100%' }} onClick={() => setAgregando(true)}>
          + Agregar sala eléctrica
        </button>
      )}
    </>
  )
}

// -------------------------------------------------------------------- sala

function VistaSala({ sala, trabajos, materiales, volver, hacer }: {
  sala: Sala; trabajos: TrabajoSala[]; materiales: Material[]
  volver: () => void; hacer: (f: () => Promise<void>) => Promise<void>
}) {
  const [filtro, setFiltro] = useState<Filtro>('pendiente')
  const [abierto, setAbierto] = useState<string | null>(null)
  const [porBorrar, setPorBorrar] = useState<string | null>(null)
  const [borrarSala, setBorrarSala] = useState(false)
  const [nuevo, setNuevo] = useState({ puerta: '', trabajo: '', materiales: {} as Record<string, number> })
  const [creando, setCreando] = useState(false)

  const pend = trabajos.filter((t) => t.estado === 'pendiente')
  const visibles = filtro === 'todos' ? trabajos : trabajos.filter((t) => t.estado === filtro)
  const puertas = useMemo(() => [...new Set(trabajos.map((t) => t.puerta).filter(Boolean))], [trabajos])
  // agrupados por puerta, en el orden en que aparecen
  const grupos = useMemo(() => {
    const m = new Map<string, TrabajoSala[]>()
    for (const t of visibles) m.set(t.puerta || 'Sin puerta', [...(m.get(t.puerta || 'Sin puerta') ?? []), t])
    return [...m.entries()]
  }, [visibles])

  const guardar = (t: TrabajoSala) => hacer(() => guardarTrabajo(t, quienSoy()))

  const crear = async () => {
    if (!nuevo.trabajo.trim()) return
    // queda justo después de los trabajos de la misma puerta
    const misma = trabajos.filter((t) => t.puerta === nuevo.puerta.trim())
    const orden = misma.length ? Math.max(...misma.map((t) => t.orden)) + 1 : Math.max(0, ...trabajos.map((t) => t.orden)) + 10
    await guardar({
      id: 'st-' + uuid(), salaId: sala.id, puerta: nuevo.puerta.trim(), trabajo: nuevo.trabajo.trim(),
      estado: 'pendiente', materiales: nuevo.materiales, nota: '', orden,
    })
    setNuevo({ puerta: nuevo.puerta, trabajo: '', materiales: {} })
    setCreando(false); setFiltro('pendiente')
  }

  return (
    <>
      <button className="btn sm ghost" style={{ marginBottom: 8 }} onClick={volver}>‹ Todas las salas</button>
      <div className="sala-titulo">
        <span>⚡</span>
        <TextoEditable texto={sala.nombre} onGuardar={(n) => hacer(() => guardarSala({ ...sala, nombre: n }, quienSoy()))} />
      </div>
      <textarea
        className="sala-nota" rows={2} defaultValue={sala.nota} key={sala.id + sala.nota}
        placeholder="Nota de la sala: programación, accesos, a quién se coordina…"
        onBlur={(e) => { if (e.target.value !== sala.nota) void hacer(() => guardarSala({ ...sala, nota: e.target.value }, quienSoy())) }}
      />

      <h3 className="sec">Materiales que faltan en esta sala</h3>
      <ChipsMateriales cuenta={requeridos(trabajos)} materiales={materiales} vacio="Los trabajos pendientes no piden materiales." />

      <h3 className="sec">Fotos de la sala</h3>
      <Fotos ambito="sala" objetoId={sala.id} />

      <h3 className="sec">Trabajos</h3>
      <div className="rack-tabs">
        {([['pendiente', `Pendientes (${pend.length})`], ['realizado', `Realizados (${trabajos.length - pend.length})`], ['todos', 'Todos']] as const).map(([f, n]) => (
          <button key={f} className={'rack-tab' + (filtro === f ? ' on' : '')} onClick={() => setFiltro(f)}>{n}</button>
        ))}
      </div>

      {grupos.length === 0 && (
        <p className="hint" style={{ padding: '6px 2px' }}>
          {filtro === 'pendiente' ? 'No quedan trabajos pendientes en esta sala.' : 'Todavía no hay trabajos acá.'}
        </p>
      )}

      {grupos.map(([puerta, lista]) => (
        <div key={puerta} className="sala-grupo">
          <div className="sala-puerta">🚪 {puerta}</div>
          <ul className="plan-lista">
            {lista.map((t) => (
              <li key={t.id} className={'sala-trabajo' + (t.estado === 'realizado' ? ' hecho' : '')}>
                <div className="sala-trabajo-fila">
                  <button
                    className="plan-check" title={t.estado === 'realizado' ? 'Realizado: toca para dejarlo pendiente' : 'Marcar realizado'}
                    onClick={() => void guardar({ ...t, estado: t.estado === 'realizado' ? 'pendiente' : 'realizado' })}
                  >{t.estado === 'realizado' ? '✓' : ''}</button>
                  <div className="sala-trabajo-cuerpo">
                    <TextoEditable texto={t.trabajo} tachado={t.estado === 'realizado'} onGuardar={(n) => guardar({ ...t, trabajo: n })} />
                    <ChipsMateriales cuenta={t.materiales} materiales={materiales} />
                    {t.nota && <small className="hint">{t.nota}</small>}
                  </div>
                  <button className="btn sm ghost" onClick={() => { setAbierto(abierto === t.id ? null : t.id); setPorBorrar(null) }}>
                    {abierto === t.id ? 'Cerrar' : 'Fotos y más'}
                  </button>
                </div>

                {abierto === t.id && (
                  <div className="sala-detalle">
                    <label className="lab">Fotos del trabajo</label>
                    <Fotos ambito="sala_trabajo" objetoId={t.id} />
                    <label className="lab">Puerta o equipo</label>
                    <input
                      defaultValue={t.puerta} list={'puertas-' + sala.id}
                      onBlur={(e) => { if (e.target.value.trim() !== t.puerta) void guardar({ ...t, puerta: e.target.value.trim() }) }}
                    />
                    <label className="lab">Materiales que lleva</label>
                    <EditorMateriales valor={t.materiales} materiales={materiales} onCambio={(v) => void guardar({ ...t, materiales: v })} />
                    <label className="lab">Nota</label>
                    <input
                      defaultValue={t.nota} placeholder="Ej. chapa exterior: solicitar por OT"
                      onBlur={(e) => { if (e.target.value !== t.nota) void guardar({ ...t, nota: e.target.value }) }}
                    />
                    {porBorrar === t.id ? (
                      <div className="borrar-confirma" style={{ margin: '12px 0 0' }}>
                        <span>¿Borrar este trabajo? No se puede deshacer.</span>
                        <button className="btn sm peligro" onClick={() => { setPorBorrar(null); setAbierto(null); void hacer(() => borrarTrabajo(t.id)) }}>Sí, borrar</button>
                        <button className="btn sm ghost" onClick={() => setPorBorrar(null)}>No</button>
                      </div>
                    ) : (
                      <button className="btn sm ghost peligro-txt" style={{ marginTop: 12 }} onClick={() => setPorBorrar(t.id)}>🗑 Borrar trabajo</button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <datalist id={'puertas-' + sala.id}>{puertas.map((p) => <option key={p} value={p} />)}</datalist>

      {creando ? (
        <div className="sala-nuevo">
          <b>Trabajo nuevo en {sala.nombre}</b>
          <label className="lab">Puerta o equipo</label>
          <input value={nuevo.puerta} list={'puertas-' + sala.id} placeholder="Ej. Puerta 2 norte"
            onChange={(e) => setNuevo({ ...nuevo, puerta: e.target.value })} />
          <label className="lab">Qué hay que hacer</label>
          <textarea rows={2} value={nuevo.trabajo} placeholder="Ej. Cambio de chapa exterior y manilla acero"
            onChange={(e) => setNuevo({ ...nuevo, trabajo: e.target.value })} />
          <label className="lab">Materiales que lleva</label>
          <EditorMateriales valor={nuevo.materiales} materiales={materiales} onCambio={(v) => setNuevo({ ...nuevo, materiales: v })} />
          <small className="hint">Las fotos se agregan después, en «Fotos y más».</small>
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <button className="btn sm primary" disabled={!nuevo.trabajo.trim()} onClick={() => void crear()}>Agregar trabajo</button>
            <button className="btn sm ghost" onClick={() => setCreando(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button className="btn add" style={{ marginTop: 12, width: '100%' }} onClick={() => setCreando(true)}>+ Agregar trabajo</button>
      )}

      <div style={{ marginTop: 26 }}>
        {borrarSala ? (
          <div className="borrar-confirma" style={{ margin: 0 }}>
            <span>¿Borrar «{sala.nombre}»? Sale de la lista; sus trabajos y fotos quedan guardados por si hay que recuperarlos.</span>
            <button className="btn sm peligro" onClick={() => { volver(); void hacer(() => guardarSala({ ...sala, activa: false }, quienSoy())) }}>Sí, borrar</button>
            <button className="btn sm ghost" onClick={() => setBorrarSala(false)}>No</button>
          </div>
        ) : (
          <button className="btn sm ghost peligro-txt" onClick={() => setBorrarSala(true)}>🗑 Borrar sala</button>
        )}
      </div>
    </>
  )
}

// -------------------------------------------------------------- materiales

function VistaMateriales({ salas, trabajos, materiales, volver, hacer }: {
  salas: Sala[]; trabajos: TrabajoSala[]; materiales: Material[]
  volver: () => void; hacer: (f: () => Promise<void>) => Promise<void>
}) {
  const [nuevo, setNuevo] = useState('')
  const req = requeridos(trabajos.filter((t) => salas.some((s) => s.id === t.salaId)))
  const num = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0)

  return (
    <>
      <button className="btn sm ghost" style={{ marginBottom: 8 }} onClick={volver}>‹ Todas las salas</button>
      <h3 className="sec" style={{ marginTop: 6 }}>Balance de materiales</h3>
      <p className="hint" style={{ marginTop: -4 }}>
        «Requerido» suma los trabajos pendientes de todas las salas. Stock y Sercabol se corrigen tocando el número.
      </p>
      <div className="mat-tabla-caja">
        <table className="mat-tabla">
          <thead>
            <tr><th>Material</th><th>Requerido</th><th>Stock</th><th>Sercabol</th><th>Falta</th></tr>
          </thead>
          <tbody>
            {materiales.map((m) => {
              const r = req[m.id] ?? 0
              const falta = Math.max(0, r - m.stock - m.enSercabol)
              return (
                <tr key={m.id}>
                  <td><b>{m.nombre}</b><small>{m.unidad}{m.comentario ? ` · ${m.comentario}` : ''}</small></td>
                  <td className="n">{r}</td>
                  <td className="n">
                    <input inputMode="decimal" defaultValue={m.stock} key={m.id + 's' + m.stock}
                      onBlur={(e) => { const v = num(e.target.value); if (v !== m.stock) void hacer(() => guardarMaterial({ ...m, stock: v })) }} />
                  </td>
                  <td className="n">
                    <input inputMode="decimal" defaultValue={m.enSercabol} key={m.id + 'c' + m.enSercabol}
                      onBlur={(e) => { const v = num(e.target.value); if (v !== m.enSercabol) void hacer(() => guardarMaterial({ ...m, enSercabol: v })) }} />
                  </td>
                  <td className={'n falta' + (falta > 0 ? ' si' : '')}>{falta > 0 ? falta : '✓'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="plan-nueva" style={{ marginTop: 10 }}>
        <input value={nuevo} placeholder="Material nuevo (ej. Cerradura de embutir)" onChange={(e) => setNuevo(e.target.value)} />
        <button className="btn sm" disabled={!nuevo.trim()} onClick={() => {
          const n = nuevo.trim(); setNuevo('')
          void hacer(() => guardarMaterial({
            id: 'mat-' + uuid(), nombre: n, unidad: 'un', stock: 0, enSercabol: 0, comentario: '',
            orden: Math.max(0, ...materiales.map((x) => x.orden)) + 10,
          }))
        }}>Agregar</button>
      </div>

      <h3 className="sec">Por sala (pendientes)</h3>
      <div className="mat-tabla-caja">
        <table className="mat-tabla matriz">
          <thead>
            <tr><th>Sala</th>{materiales.map((m) => <th key={m.id}>{m.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {salas.map((s) => {
              const r = requeridos(trabajos.filter((t) => t.salaId === s.id))
              return (
                <tr key={s.id}>
                  <td><b>{s.nombre}</b></td>
                  {materiales.map((m) => <td key={m.id} className="n">{r[m.id] || ''}</td>)}
                </tr>
              )
            })}
            <tr className="total">
              <td>Total</td>
              {materiales.map((m) => <td key={m.id} className="n">{req[m.id] || ''}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  )
}
