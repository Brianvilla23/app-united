// Inspección de fugas semanal, digital (ver `fugasInsp.ts`).
//   1. REGISTRO  — los mecánicos tocan el diagrama: nada se escribe a mano.
//   2. FIRMAS    — cada mantenedor firma con el dedo y se envía a verificar.
//   3. VERIFICAR — el supervisor (con su cuenta) revisa, pone los N° de aviso,
//                  firma, y recién ahí sale la pauta BHP en PDF.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PlanoRack, { POS_FLANGE, idFlange } from './PlanoRack'
import DiagramaVasija from './DiagramaVasija'
import DiagramaManifold from './DiagramaManifold'
import { HojaVisor } from './visor'
import PlanoManifolds, { type EstadoManifold } from './PlanoManifolds'
import { Puerta } from './Supervisores'
import Firma from './Firma'
import { useZoomNativo } from './Hidrolatina'
import { useBorrador } from './borrador'
import { quienSoy } from './identidad'
import { supabase } from './supabase'
import { cuandoComentario } from './comentarios'
import { MARCA_BORDE, ordenSemiRacks, type ComponenteFuga, type Vista } from './rackLayout'
import { VENTEOS, vasijasDeManifold } from './actividades'
import type { LadoRack } from './types'
import {
  ANEXO_MANGUERA, ITEMS, PIEZAS_POR_VASIJA, RACKS_CON_TAPA, RACKS_EWS, codVenteo, enviarAVerificar, flangeDe, guardarFirmaMantenedor, guardarOt, hallazgosDe,
  inicialesDe, itemDe, itemsDeVasija, manifoldDe, nombreCasillero, marcarFuga, marcarRevisado, quitarFirmaMantenedor, semanaInspeccion, subirPlantilla,
  anularInspeccion, estaCerrada, proximoLunes, reabrirInspeccion, semanasAnteriores, traerVerificaciones, useSemanasConDatos,
  traerFirmas, traerPlantilla, traerVerificacion, trabajoConDatos, trabajoVacio, useHallazgos, useRonda, verificar,
  type Firma as FirmaGuardada, type Hallazgo, type LadoPieza, type TrabajoAdicional, type Verificacion,
} from './fugasInsp'
import { casillasTrI, generarPauta, nombrePauta, resumenPorCasillero, textoCasillero } from './pdfPauta'

type Paso = 'registro' | 'firmas' | 'verificar'
type Plano = 'alimentacion' | 'descarga' | 'manifold'

const NOMBRE_SECTOR: Record<LadoRack, string> = { alimentacion: 'Alimentación', descarga: 'Descarga' }
const AMBAR = { color: '#fde68a', texto: '#713f12' }

/** Vuelve arriba. En esta app se desplaza <body> (html y body llevan
    `overflow-x: hidden`), no la ventana: `window.scrollTo` solo no hace nada. */
const irArriba = () => { document.body.scrollTo(0, 0); window.scrollTo(0, 0) }

/** Las piezas que el plano de vasijas dibuja solas. */
function piezaDibujada(h: Hallazgo): ComponenteFuga | null {
  if (h.cod === 'victaulic') return h.lado === 'S' ? 'US' : 'UN'
  if (h.cod === 'sideport') return h.lado === 'S' ? 'SS' : 'SN'
  // el centro de la vasija: tapón en alimentación, americana en descarga
  if (h.cod === 'tapon' || (h.cod === 'americana' && h.sector === 'descarga')) return 'T'
  if (h.cod === 'canastillo') return 'C'
  return null
}

function describir(h: Hallazgo): string {
  const it = itemDe(h.cod)
  const lado = h.lado === 'N' ? ' norte' : h.lado === 'S' ? ' sur' : ''
  const v = VENTEOS.find((x) => x.id === h.ubicacion)
  const f = flangeDe(h.ubicacion)
  if (f) return `Semi rack ${f.semiRack} · Flange ${f.pos === 'medio' ? 'del medio' : 'de abajo'}`
  const mf = manifoldDe(h)
  if (mf) return h.cod === 'manifold' ? `Manifold ${mf}` : `Manifold ${mf} · ${it?.nombre ?? h.cod} de la ${h.ubicacion}`
  const donde = v ? `Semi rack ${v.semiRack}` : h.ubicacion === 'FLANGE' ? '' : h.ubicacion
  return `${donde ? donde + ' · ' : ''}${it?.nombre ?? h.cod}${lado}`
}

export default function InspeccionFugas({ onNombre }: { onNombre: (n: string) => void }) {
  useZoomNativo()
  // cada inspección es de SU semana (Brayan, 21-12: «cómo restablecemos todo si
  // ya se envió el PDF… y que no quede dando vuelta el levantamiento anterior»)
  const actual = semanaInspeccion()
  const [semana, setSemana] = useState(actual)
  const hallazgos = useHallazgos(semana)
  const ronda = useRonda(semana)
  const [paso, setPaso] = useState<Paso>('registro')
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null)
  /** Llegó al paso 3 tocando «Reabrir para corregir» en un punto bloqueado. */
  const [pideReabrir, setPideReabrir] = useState(false)
  const conDatos = useSemanasConDatos()
  const anteriores = useMemo(() => semanasAnteriores(8).filter((s) => s !== actual), [actual])
  const [cierres, setCierres] = useState<Map<string, Verificacion> | null>(null)

  const semanaALaVista = useRef(semana)
  semanaALaVista.current = semana
  const leerVerificacion = useCallback(async () => {
    try {
      const v = await traerVerificacion(semana)
      // si mientras tanto se cambió de semana, esta respuesta ya no corresponde
      if (semanaALaVista.current === semana) setVerificacion(v)
    } catch { /* sin señal: se sigue registrando */ }
    try { setCierres(await traerVerificaciones(anteriores)) } catch { /* sin señal: no se sabe cuáles quedaron abiertas */ }
  }, [semana, anteriores])
  useEffect(() => { void leerVerificacion() }, [leerVerificacion])
  // al volver a la app se relee: otro celular pudo cerrarla o reabrirla
  useEffect(() => {
    const alVolver = () => { if (document.visibilityState === 'visible') void leerVerificacion() }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [leerVerificacion])

  /** El cierre VIGENTE. Reabierta para corregir no cuenta como cerrada. */
  const cierre = estaCerrada(verificacion) ? verificacion : null
  const abrir = (s: string) => { setVerificacion(null); setPideReabrir(false); setSemana(s); setPaso('registro'); irArriba() }
  const irAReabrir = () => { setPideReabrir(true); setPaso('verificar'); irArriba() }
  const tieneAlgo = (s: string) => { const r = conDatos.get(s); return !!r && (r.fugas > 0 || r.revisados > 0 || r.firmas > 0 || r.enviada) }
  // semanas anteriores con algo registrado que nadie cerró (ni verificada ni anulada)
  const pendientes = cierres ? anteriores.filter((s) => tieneAlgo(s) && !estaCerrada(cierres.get(s))) : []
  const historial = anteriores.filter((s) => tieneAlgo(s) || cierres?.has(s))

  const fugas = hallazgos.filter((h) => itemDe(h.cod)?.mf)
  const estado = cierre?.anulada ? 'Anulada' : cierre ? 'Verificada' : verificacion?.reabierta ? 'Reabierta' : ronda.enviada ? 'Por verificar' : 'En registro'

  return (
    <div className="insp">
      <div className="plano-titulo">
        <b>INSPECCIÓN DE FUGAS · RACKS EWS</b>
        <span>SEMANA {semana} · PAUTA 10001171346</span>
      </div>

      {semana !== actual && (
        <div className="insp-anterior">
          <span>Estás viendo la semana <b>{semana}</b>, que no es la actual.</span>
          <button className="btn sm" onClick={() => abrir(actual)}>Volver a esta semana ({actual})</button>
        </div>
      )}
      {semana === actual && pendientes.map((s) => {
        const r = conDatos.get(s)!
        return (
          <div className="insp-pendiente" key={s}>
            <b>Quedó sin cerrar la inspección de la semana {s}</b>
            <span>
              {r.fugas} {r.fugas === 1 ? 'fuga' : 'fugas'} · {r.revisados} racks revisados · {r.firmas} {r.firmas === 1 ? 'firma' : 'firmas'}.{' '}
              {r.enviada ? 'Falta que el supervisor la verifique.' : 'Falta que los mantenedores la firmen y la envíen.'}{' '}
              No se mezcla con la de esta semana: termínala o, si no se hizo, el supervisor la anula.
            </span>
            <button className="btn sm" onClick={() => abrir(s)}>Abrir la {s}</button>
          </div>
        )
      })}
      {verificacion?.reabierta && (
        <p className="memb-aviso">
          Reabierta para corregir por {verificacion.reabiertaPor || 'el supervisor'} el {cuandoComentario(verificacion.reabiertaEn)}.
          Ya se pueden cambiar los puntos. La pauta firmada antes no vale: el supervisor tiene que firmar de nuevo (paso 3).
        </p>
      )}
      {cierre && (
        <p className={cierre.anulada ? 'memb-aviso' : 'entrega-ok'}>
          {cierre.anulada
            ? `Inspección anulada por ${cierre.verificadoPor || 'el supervisor'} el ${cuandoComentario(cierre.verificadoEn)}: no se hizo y no tiene pauta.`
            : `Inspección cerrada: la verificó ${cierre.verificadoPor || 'el supervisor'} el ${cuandoComentario(cierre.verificadoEn)}.`}
          {semana === actual && ` La de la semana siguiente parte en blanco el ${proximoLunes()}.`}
        </p>
      )}

      <div className="insp-estado">
        <span className={'insp-chip ' + (cierre ? 'ok' : verificacion?.reabierta || ronda.enviada ? 'espera' : '')}>{estado}</span>
        <span><b>{fugas.length}</b> fugas</span>
        <span><b>{ronda.revisados.size}</b> de 12 racks revisados</span>
        <span><b>{ronda.firmas.size}</b> firmas</span>
      </div>
      <div className="seg insp-pasos">
        <button className={paso === 'registro' ? 'on' : ''} onClick={() => setPaso('registro')}>1 · Registro</button>
        <button className={paso === 'firmas' ? 'on' : ''} onClick={() => setPaso('firmas')}>2 · Firmas</button>
        <button className={paso === 'verificar' ? 'on' : ''} onClick={() => { setPideReabrir(false); setPaso('verificar') }}>3 · Supervisor</button>
      </div>

      {paso === 'registro' && (
        <Registro
          key={semana} semana={semana} hallazgos={hallazgos} revisados={ronda.revisados}
          cerrada={!!cierre} irAFirmas={() => setPaso('firmas')} irAReabrir={irAReabrir}
        />
      )}
      {paso === 'firmas' && (
        <Firmas
          key={semana} semana={semana} hallazgos={hallazgos} ronda={ronda} cerrada={!!cierre}
          notificaciones={verificacion?.notificaciones ?? {}} irAVerificar={() => setPaso('verificar')}
        />
      )}
      {paso === 'verificar' && (
        <Puerta onNombre={onNombre}>
          {(cuenta) => (
            <Verificar
              key={semana} semana={semana} ronda={ronda} verificacion={cierre} anterior={verificacion}
              nombre={cuenta.nombre ?? cuenta.correo ?? ''} esPlanificacion={cuenta.planificacion}
              alVerificar={leerVerificacion} pideReabrir={pideReabrir}
              alReabrir={async () => { await leerVerificacion(); setPideReabrir(false); setPaso('registro'); irArriba() }}
            />
          )}
        </Puerta>
      )}

      {historial.length > 0 && (
        <details className="insp-semanas">
          <summary>Semanas anteriores ({historial.length})</summary>
          {historial.map((s) => {
            const v = cierres?.get(s)
            const r = conDatos.get(s)
            return (
              <div key={s}>
                <b>{s}</b>
                <span className={!estaCerrada(v) ? 'abierta' : v.anulada ? 'anulada' : 'ok'}>
                  {v?.reabierta ? 'Reabierta, sin cerrar' : v?.anulada ? 'Anulada' : v ? 'Verificada' : 'Sin cerrar'}{r ? ` · ${r.fugas} ${r.fugas === 1 ? 'fuga' : 'fugas'}` : ''}
                </span>
                <button className="btn sm ghost" onClick={() => abrir(s)}>{s === semana ? 'Abierta' : 'Abrir'}</button>
              </div>
            )
          })}
        </details>
      )}
    </div>
  )
}

// ----------------------------------------------------------------- registro

/** Por qué un punto no cambia y cómo se desbloquea. */
function AvisoCerrada({ semana, irAReabrir }: { semana: string; irAReabrir: () => void }) {
  return (
    <div className="insp-bloqueada">
      <span>La semana {semana} ya está cerrada: los puntos quedan solo para mirar. Si hay que corregir algo, el supervisor o Planificación la reabre.</span>
      <button className="btn sm" onClick={irAReabrir}>Reabrir para corregir</button>
    </div>
  )
}

function Registro({ semana, hallazgos, revisados, cerrada, irAFirmas, irAReabrir }: {
  semana: string; hallazgos: Hallazgo[]; revisados: Map<number, { quien: string; fecha: number }>
  cerrada: boolean; irAFirmas: () => void; irAReabrir: () => void
}) {
  /** Tocó un punto con la semana cerrada: se le dice por qué no cambia. */
  const [tocoCerrada, setTocoCerrada] = useState(false)
  const [rack, setRack] = useState(1)
  const [plano, setPlano] = useState<Plano>('alimentacion')
  const [abierta, setAbierta] = useState<{ tipo: 'vasija' | 'manifold'; id: string } | null>(null)
  /** De a un semi rack el plano se ve al doble (Brayan, 20-12: «se ve muy
      poco el diagrama»); «Todo» sigue a un toque. */
  const [vista, setVista] = useState<Vista>('A')

  const delRack = useMemo(() => hallazgos.filter((h) => h.rack === rack), [hallazgos, rack])
  const sector: LadoRack = plano === 'alimentacion' ? 'alimentacion' : 'descarga'
  const hay = (ubic: string, cod: string, lado: LadoPieza, sec: LadoRack = sector) =>
    delRack.some((h) => h.sector === sec && h.ubicacion === ubic && h.cod === cod && h.lado === lado)
  const tocar = (ubic: string, cod: string, lado: LadoPieza, sec: LadoRack = sector) => {
    if (cerrada) { if (!abierta) setTocoCerrada(true); return }
    void marcarFuga(semana, rack, sec, ubic, cod, lado, !hay(ubic, cod, lado, sec))
  }

  // lo que dibuja el plano de vasijas
  const { porVasija, colores } = useMemo(() => {
    const porVasija = new Map<string, Set<ComponenteFuga>>()
    const colores = new Map<string, { color: string; texto: string }>()
    for (const h of delRack) {
      if (h.sector !== sector || itemDe(h.cod)?.donde !== 'vasija') continue
      const p = piezaDibujada(h)
      if (p) porVasija.set(h.ubicacion, new Set([...(porVasija.get(h.ubicacion) ?? []), p]))
      else colores.set(h.ubicacion, AMBAR)
    }
    return { porVasija, colores }
  }, [delRack, sector])

  const estadoManifold = (id: string): EstadoManifold | undefined => {
    const n = delRack.filter((h) => manifoldDe(h) === id).length
    return n ? { color: 'rgba(240,180,0,.5)', borde: MARCA_BORDE, numero: n } : undefined
  }

  const flangesMarcados = useMemo(
    () => new Set(delRack.filter((h) => h.sector === sector && h.cod === 'flange').map((h) => h.ubicacion)),
    [delRack, sector],
  )
  // en descarga el plano va espejado: el B queda a la izquierda y se nombra primero
  const semis = ordenSemiRacks(plano === 'descarga')
  const semisALaVista = vista === 'todo' ? semis : [vista]

  const rev = revisados.get(rack)
  const nFugas = (r: number) => hallazgos.filter((h) => h.rack === r && itemDe(h.cod)?.mf).length

  return (
    <>
      {cerrada && <AvisoCerrada semana={semana} irAReabrir={irAReabrir} />}
      {cerrada && tocoCerrada && (
        <HojaVisor>
          <div className="modal insp-hoja">
            <div className="modal-head">
              <b>Este punto está bloqueado</b>
              <button className="modal-x" aria-label="Cerrar" onClick={() => setTocoCerrada(false)}>✕</button>
            </div>
            <AvisoCerrada semana={semana} irAReabrir={irAReabrir} />
          </div>
        </HojaVisor>
      )}
      <div className="hidro-racks" role="group" aria-label="Rack">
        {RACKS_EWS.map((r) => (
          <button key={r} className={(r === rack ? 'on ' : '') + (revisados.has(r) ? 'visto' : '')} onClick={() => { setRack(r); setAbierta(null) }}>
            {r}
            {nFugas(r) > 0 && <i className="insp-badge">{nFugas(r)}</i>}
          </button>
        ))}
      </div>

      <div className="seg insp-planos">
        {([['alimentacion', 'Alimentación'], ['descarga', 'Descarga'], ['manifold', 'Manifold']] as const).map(([p, n]) => (
          <button key={p} className={plano === p ? 'on' : ''} onClick={() => { setPlano(p); setAbierta(null) }}>{n}</button>
        ))}
      </div>

      {(plano === 'alimentacion' || plano === 'descarga') && (
        <>
          <div className="plano-titulo">
            <b>LADO {NOMBRE_SECTOR[sector].toUpperCase()}</b>
            <span>RACK {rack} · toca el venteo o la vasija que fuga</span>
          </div>
          {/* los venteos van ARRIBA del diagrama (Brayan, 20-12): alimentación
              tiene 2 de alta; descarga 4, 2 de alta y 2 de baja */}
          <div className="seg insp-vistas" role="group" aria-label="Qué parte del rack se ve">
            {semis.map((sr) => (
              <button key={sr} className={vista === sr ? 'on' : ''} onClick={() => setVista(sr)}>Semi rack {sr}</button>
            ))}
            <button className={vista === 'todo' ? 'on' : ''} onClick={() => setVista('todo')}>Todo</button>
          </div>
          <div className="insp-venteos" style={vista === 'todo' ? undefined : { gridTemplateColumns: '1fr' }}>
            {semisALaVista.map((sr) => (
              <div key={sr}>
                {VENTEOS.filter((v) => v.lado === sector && v.semiRack === sr).map((v) => (
                  <button key={v.id} className={hay(v.id, codVenteo(v.id), '') ? 'on' : ''} onClick={() => tocar(v.id, codVenteo(v.id), '')}>
                    <i /> Venteo {v.presion}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {/* el rótulo del semi rack va en el mismo plano, arriba; en descarga
              el B queda a la izquierda, como en el plano de Planificación */}
          <div className="hidro-plano">
            <PlanoRack
              modo="fugas" vista={vista} espejo={plano === 'descarga'} tapaRec={new Map()}
              porVasija={porVasija} colores={colores} ladosEspejo={plano === 'descarga'}
              flanges={{ marcados: flangesMarcados, onTocar: (id) => tocar(id, 'flange', '') }}
              onVasija={(id) => setAbierta({ tipo: 'vasija', id })}
            />
          </div>
          {/* los flanges también se pueden tocar acá: en el plano son chicos.
              Van donde están en terreno: uno al medio del colector y uno abajo */}
          <div className="insp-flanges">
            {semisALaVista.map((sr) => (
              <div key={sr}>
                {POS_FLANGE.map((pos) => (
                  <button key={pos} className={hay(idFlange(sr, pos), 'flange', '') ? 'on' : ''} onClick={() => tocar(idFlange(sr, pos), 'flange', '')}>
                    <i /> Flange {pos === 'medio' ? 'del medio' : 'de abajo'}{vista === 'todo' ? ` · ${sr}` : ''}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      {plano === 'manifold' && (
        <>
          <div className="plano-titulo">
            <b>MANIFOLDS · LADO DESCARGA</b>
            <span>RACK {rack} · toca el manifold que fuga</span>
          </div>
          <div className="hidro-plano">
            <PlanoManifolds estado={estadoManifold} onTocar={(id) => setAbierta({ tipo: 'manifold', id })} />
          </div>
        </>
      )}

      {/* lo registrado en este rack */}
      <h3 className="sec">Registrado en el Rack {rack}</h3>
      {delRack.length === 0 ? (
        <p className="hint">Todavía no hay nada marcado en este rack.</p>
      ) : (
        <div className="insp-lista">
          {(['alimentacion', 'descarga'] as const).map((s) => {
            const lista = delRack.filter((h) => h.sector === s)
            if (lista.length === 0) return null
            return (
              <div key={s}>
                <small className="insp-sector">{NOMBRE_SECTOR[s].toUpperCase()}</small>
                <div className="mat-chips">
                  {lista.map((h) => (
                    <span key={h.ubicacion + h.cod + h.lado} className="mat-chip">
                      {describir(h)}
                      {!cerrada && (
                        <button aria-label={`Quitar ${describir(h)}`} onClick={() => void marcarFuga(semana, rack, s, h.ubicacion, h.cod, h.lado, false)}>✕</button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!cerrada && (
        <button
          className={'btn insp-revisado' + (rev ? ' on' : '')}
          onClick={() => void marcarRevisado(semana, rack, !rev)}
        >
          {rev ? `✓ Rack ${rack} revisado por ${rev.quien || 'alguien'} · ${cuandoComentario(new Date(rev.fecha).toISOString())}` : `Dar por revisado el Rack ${rack}`}
        </button>
      )}
      <p className="hint">
        Marca el rack como revisado cuando termines de recorrerlo, tenga o no fugas: así la pauta sale con «N» en lo
        que está bien. Un rack sin revisar queda en blanco.
      </p>

      <div className="insp-pie">
        <button className="btn primary" onClick={irAFirmas}>Terminar: firmar y enviar ›</button>
      </div>

      {abierta && (
        // pegada a lo que se ve: con el plano ampliado la hoja sale igual a
        // tamaño normal y completa, y al cerrarla el plano sigue donde estaba
        <HojaVisor>
          <div className="modal insp-hoja">
            <div className="modal-head">
              <b>{abierta.tipo === 'vasija' ? `Vasija ${abierta.id}` : `Manifold ${abierta.id}`} · Rack {rack}</b>
              <button className="modal-x" aria-label="Cerrar" onClick={() => setAbierta(null)}>✕</button>
            </div>
            {cerrada && <AvisoCerrada semana={semana} irAReabrir={irAReabrir} />}
            <small className="hint">
              {abierta.tipo === 'vasija'
                ? `Lado ${NOMBRE_SECTOR[sector].toLowerCase()} · toca lo que está fugando; tocar de nuevo lo quita.`
                : 'Toca el punto donde está la fuga: la barra, o el brazo, el tubing (blanco) o la manguera (amarilla) de cada vasija. Tocar de nuevo lo quita.'}
            </small>
            {abierta.tipo === 'vasija' && (
              <DiagramaVasija
                descarga={sector === 'descarga'} conTapa={RACKS_CON_TAPA.includes(rack)}
                hay={(cod, lado) => hay(abierta.id, cod, lado)} tocar={(cod, lado) => tocar(abierta.id, cod, lado)}
              />
            )}
            {abierta.tipo === 'vasija' ? (
              <div className="insp-opciones tres">
                {itemsDeVasija(rack, sector).flatMap((i) => (i.lados
                  ? (['N', 'S'] as const).map((l) => ({ cod: i.cod, lado: l as LadoPieza, nombre: `${i.nombre} ${l === 'N' ? 'norte' : 'sur'}` }))
                  : [{ cod: i.cod, lado: '' as LadoPieza, nombre: i.nombre }])).map((o) => (
                    <button key={o.cod + o.lado} className={hay(abierta.id, o.cod, o.lado) ? 'on' : ''} onClick={() => tocar(abierta.id, o.cod, o.lado)}>
                      {o.nombre}
                    </button>
                  ))}
              </div>
            ) : (
              <>
                <DiagramaManifold
                  manifold={abierta.id}
                  hay={(cod, v) => hay(v || abierta.id, cod, '', 'descarga')} tocar={(cod, v) => tocar(v || abierta.id, cod, '', 'descarga')}
                />
                {/* lo mismo en lista, por si es más cómodo que el dibujo */}
                <div className="piezas insp-piezas-mf">
                  <div className="pieza-fila">
                    <b>Barra</b>
                    <button className={'pieza-chip' + (hay(abierta.id, 'manifold', '', 'descarga') ? ' fuga' : '')} onClick={() => tocar(abierta.id, 'manifold', '', 'descarga')}>Manifold</button>
                  </div>
                  {vasijasDeManifold(abierta.id).map((v) => (
                    <div className="pieza-fila" key={v.vasija}>
                      <b>{v.vasija}</b>
                      {PIEZAS_POR_VASIJA.map((i) => (
                        <button key={i.cod} className={'pieza-chip' + (hay(v.vasija, i.cod, '', 'descarga') ? ' fuga' : '')} onClick={() => tocar(v.vasija, i.cod, '', 'descarga')}>
                          {i.cod === 'manguera' ? 'Manguera' : i.nombre}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            )}
            <button className="btn primary" style={{ marginTop: 12, width: '100%' }} onClick={() => setAbierta(null)}>Listo</button>
          </div>
        </HojaVisor>
      )}
    </>
  )
}

// ------------------------------------------------------------ la pauta PDF

/** Arma la pauta BHP con lo que hay registrado y la entrega. Se puede mirar en
    cualquier momento (Brayan, 20-12: «que aparezca la pauta ya rellenada»); la
    que sirve para la OT es la que ya firmó el supervisor: la otra sale con
    «BORRADOR» en el nombre. Necesita cuenta: la pauta en blanco es un documento
    controlado y está guardada en privado. */
function BotonPauta({ semana, ronda, definitiva, principal = false, previa }: {
  semana: string; ronda: ReturnType<typeof useRonda>; definitiva: boolean; principal?: boolean
  /** lo que el supervisor tiene escrito y aún no firma: sale en el BORRADOR */
  previa?: Pick<Verificacion, 'ot' | 'notificaciones' | 'trabajos'>
}) {
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState('')
  const bajar = async () => {
    setTrabajando(true); setError('')
    try {
      const plantilla = await traerPlantilla()
      if (!plantilla) throw new Error('No está la pauta en blanco en la base: avísale a Planificación.')
      const [firmas, verificacion] = await Promise.all([traerFirmas(semana), traerVerificacion(semana)])
      const vale = estaCerrada(verificacion)
      const paraPdf = vale || !previa ? verificacion : {
        semana, verificadoPor: '', verificadoEn: '', anulada: false, reabierta: false, reabiertaPor: '', reabiertaEn: '', ...previa,
      }
      const bytes = await generarPauta({
        plantilla, semana, hallazgos: await hallazgosDe(semana), revisados: ronda.revisados, verificacion: paraPdf,
        // reabierta: la firma anterior del supervisor no respalda lo corregido
        firmas: vale ? firmas : firmas.filter((f) => f.rol !== 'supervisor'),
      })
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url; a.download = (vale ? '' : 'BORRADOR ') + nombrePauta(semana); a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo generar el PDF.') } finally { setTrabajando(false) }
  }
  return (
    <>
      <button className={'btn' + (principal ? ' primary' : '')} disabled={trabajando} onClick={() => void bajar()}>
        {trabajando ? 'Generando…' : definitiva ? 'Descargar la pauta (PDF)' : 'Ver la pauta llena (PDF)'}
      </button>
      {error && <p className="memb-aviso" style={{ flexBasis: '100%' }}>{error}</p>}
    </>
  )
}

// ------------------------------------------------------------------- firmas

/** La pauta como va a salir, rack por rack, para que el mantenedor revise lo
    que anotó antes de firmar. Usa las mismas reglas que el PDF. */
function VistaPrevia({ hallazgos, ronda, notificaciones }: {
  hallazgos: Hallazgo[]; ronda: ReturnType<typeof useRonda>; notificaciones: Record<string, string>
}) {
  const inicialesRonda = inicialesDe(ronda)
  const casilleros = [...new Set(ITEMS.map((i) => i.pauta).filter(Boolean))]
  const racks = RACKS_EWS.filter((r) => ronda.revisados.has(r) || hallazgos.some((h) => h.rack === r))
  if (racks.length === 0) return <p className="hint">Todavía no hay racks revisados ni fugas marcadas.</p>
  return (
    <div className="insp-previa">
      {racks.map((r) => {
        const delRack = hallazgos.filter((h) => h.rack === r)
        const mangueras = delRack.filter((h) => h.cod === 'manguera')
        return (
          <details key={r} open={delRack.length > 0}>
            <summary>
              <b>Rack {String(r).padStart(2, '0')}</b>
              <span>{delRack.length ? `${delRack.length} ${delRack.length === 1 ? 'fuga' : 'fugas'}` : 'sin fugas'}{ronda.revisados.has(r) ? ' · revisado' : ' · SIN dar por revisado'}</span>
            </summary>
            <table>
              <thead><tr><th>Ítem mantenible</th><th>Comentarios</th><th>TR</th><th>I</th></tr></thead>
              <tbody>
                {casilleros.map((c) => {
                  const cods = ITEMS.filter((i) => i.pauta === c).map((i) => i.cod)
                  const hs = delRack.filter((h) => cods.includes(h.cod))
                  const [tr, ini] = casillasTrI(inicialesRonda, !!notificaciones[`${r}-${c}`]?.trim())
                  return (
                    <tr key={c} className={hs.length ? 'con' : ''}>
                      <td>Rack {String(r).padStart(2, '0')} - {c}</td>
                      <td><b>{hs.length ? textoCasillero(hs) : ''}</b></td>
                      <td><b>{tr}</b></td>
                      <td><b>{ini}</b></td>
                    </tr>
                  )
                })}
                {mangueras.length > 0 && (
                  <tr className="con">
                    <td>{ANEXO_MANGUERA}</td>
                    <td colSpan={3}><b>{textoCasillero(mangueras)}</b></td>
                  </tr>
                )}
              </tbody>
            </table>
          </details>
        )
      })}
    </div>
  )
}

function Firmas({ semana, hallazgos, ronda, cerrada, notificaciones, irAVerificar }: {
  semana: string; hallazgos: Hallazgo[]; ronda: ReturnType<typeof useRonda>; cerrada: boolean
  notificaciones: Record<string, string>; irAVerificar: () => void
}) {
  const [firmando, setFirmando] = useState<number | null>(null)
  const [nombres, setNombres] = useState<Record<number, string>>({ 1: quienSoy() })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [conCuenta, setConCuenta] = useState(false)
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setConCuenta(!!data.session)) }, [])

  const firmar = async (puesto: number, png: string) => {
    setGuardando(true); setError('')
    try {
      await guardarFirmaMantenedor(semana, puesto, nombres[puesto] ?? '', png)
      setFirmando(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la firma.')
    } finally { setGuardando(false) }
  }

  return (
    <>
      <h3 className="sec">Vista previa de la pauta</h3>
      <p className="hint" style={{ marginTop: -4 }}>
        Así va a salir la pauta. Revisa lo que anotaste; si falta o sobra algo, vuelve a «1 · Registro» y corrígelo.
        TR (Trabajo Requerido) sale «S» donde el supervisor anote un N° de aviso y «N/A» donde no; en I van las iniciales de quienes firman abajo.
      </p>
      <VistaPrevia hallazgos={hallazgos} ronda={ronda} notificaciones={notificaciones} />
      {conCuenta && (
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <BotonPauta semana={semana} ronda={ronda} definitiva={cerrada} />
        </div>
      )}

      <h3 className="sec">N° de OT</h3>
      <input
        key={ronda.ot} defaultValue={ronda.ot} inputMode="numeric" placeholder="Ej. 460175067" disabled={cerrada}
        onBlur={(e) => { if (e.target.value.trim() !== ronda.ot) void guardarOt(semana, e.target.value) }}
      />
      <p className="hint">Con el número de OT la inspección queda registrada en esa orden.</p>

      <h3 className="sec">Firmas de los mantenedores</h3>
      <p className="hint" style={{ marginTop: -4 }}>
        Firma cada persona que hizo la inspección, en este celular o cada una en el suyo con el mismo link.
        Se puede firmar sin señal: la firma sube sola cuando vuelva.
      </p>
      {error && <p className="memb-aviso">{error}</p>}
      {[1, 2, 3, 4].map((puesto) => {
        const f = ronda.firmas.get(puesto)
        return (
          <div key={puesto} className={'insp-firma' + (f ? ' ok' : '')}>
            <b>Mantenedor {puesto}</b>
            {f ? (
              <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>✓ {f.nombre} ({f.inicial}) · firmó el {cuandoComentario(new Date(f.fecha).toISOString())}</span>
                {!cerrada && <button className="btn sm ghost" onClick={() => void quitarFirmaMantenedor(semana, puesto)}>Quitar</button>}
              </div>
            ) : cerrada ? <span className="hint">Sin firma</span> : firmando === puesto ? (
              <>
                <span className="hint">Firmando…</span>
                <Firma
                  titulo={`Firma de ${(nombres[puesto] ?? '').trim()}`} guardando={guardando}
                  onListo={(png) => void firmar(puesto, png)} onCancelar={() => setFirmando(null)}
                />
              </>
            ) : (
              <div className="row" style={{ gap: 8 }}>
                <input
                  value={nombres[puesto] ?? ''} placeholder="Nombre y apellido"
                  onChange={(e) => setNombres({ ...nombres, [puesto]: e.target.value })}
                />
                <button className="btn sm" disabled={!(nombres[puesto] ?? '').trim()} onClick={() => { setError(''); setFirmando(puesto) }}>Firmar</button>
              </div>
            )}
          </div>
        )
      })}

      {!cerrada && (ronda.enviada ? (
        <div className="entrega-ok" style={{ marginTop: 14 }}>
          ✓ Enviada a verificación por {ronda.enviada.quien || 'el equipo'} · {cuandoComentario(new Date(ronda.enviada.fecha).toISOString())}.
          Falta la firma del supervisor.
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <button className="btn sm" onClick={irAVerificar}>Soy el supervisor ›</button>
            <button className="btn sm ghost" onClick={() => void enviarAVerificar(semana, false)}>Volver a registro (falta algo)</button>
          </div>
        </div>
      ) : (
        <button
          className="btn primary" style={{ marginTop: 14, width: '100%' }} disabled={ronda.firmas.size === 0}
          onClick={() => void enviarAVerificar(semana, true)}
        >
          {ronda.firmas.size === 0 ? 'Falta al menos una firma para enviar' : 'Enviar al supervisor para verificar'}
        </button>
      ))}
    </>
  )
}

// ---------------------------------------------------------------- verificar

function Verificar({ semana, ronda, verificacion, anterior, nombre, esPlanificacion, alVerificar, pideReabrir, alReabrir }: {
  semana: string; ronda: ReturnType<typeof useRonda>
  /** El cierre vigente (null si nadie la ha cerrado o si la reabrieron). */
  verificacion: Verificacion | null
  /** Lo último guardado, aunque esté reabierta: de ahí parten la OT y los avisos. */
  anterior: Verificacion | null
  nombre: string; esPlanificacion: boolean; alVerificar: () => Promise<void>
  pideReabrir: boolean; alReabrir: () => Promise<void>
}) {
  const hallazgos = useHallazgos(semana)
  const [firmas, setFirmas] = useState<FirmaGuardada[]>([])
  const [hayPlantilla, setHayPlantilla] = useState<boolean | null>(null)
  // la OT y los N° de aviso también quedan como borrador hasta firmar: no se
  // pierden al cambiar de paso (prueba 21-12: se perdían al volver al paso 3)
  const [borradorOt, setBorradorOt] = useBorrador(`insp-ot-sup:${semana}`)
  const [borradorAvisos, setBorradorAvisos] = useBorrador(`insp-avisos:${semana}`)
  const ot = useMemo(() => {
    if (borradorOt) { try { return String(JSON.parse(borradorOt)) } catch { /* borrador dañado */ } }
    return anterior?.ot || ronda.ot
  }, [borradorOt, anterior, ronda.ot])
  const setOt = (v: string) => setBorradorOt(JSON.stringify(v))
  const notif = useMemo<Record<string, string>>(() => {
    if (borradorAvisos) { try { return JSON.parse(borradorAvisos) as Record<string, string> } catch { /* borrador dañado */ } }
    return anterior?.notificaciones ?? {}
  }, [borradorAvisos, anterior])
  const setNotif = (n: Record<string, string>) => setBorradorAvisos(JSON.stringify(n))
  const [firmando, setFirmando] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const [reabriendo, setReabriendo] = useState(pideReabrir)
  // la pregunta tiene que quedar a la vista, venga de donde venga
  const preguntaReabrir = useRef<HTMLDivElement>(null)
  useEffect(() => { if (reabriendo) preguntaReabrir.current?.scrollIntoView({ block: 'center' }) }, [reabriendo])
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  // el nombre del supervisor se escribe (Brayan, 21-12). Lo escrito queda como
  // borrador hasta firmar (no se pierde al cambiar de paso); este celular
  // recuerda el último nombre que firmó.
  const [nombreBorrador, guardarNombre] = useBorrador(`insp-supervisor:${semana}`)
  // «Trabajo adicional identificado»: se guarda como borrador en el celular hasta firmar
  const [borradorTA, setBorradorTA] = useBorrador(`insp-trabajos:${semana}`)
  const trabajos = useMemo<TrabajoAdicional[]>(() => {
    if (borradorTA) { try { return JSON.parse(borradorTA) as TrabajoAdicional[] } catch { /* borrador dañado: se usa lo firmado */ } }
    return anterior?.trabajos ?? []
  }, [borradorTA, anterior])
  const ponerTrabajos = (lista: TrabajoAdicional[]) => setBorradorTA(JSON.stringify(lista))
  const trabajosSinFirmar = !!verificacion && !!borradorTA
    && JSON.stringify(trabajos.filter(trabajoConDatos).map(limpiarTrabajo)) !== JSON.stringify(verificacion.trabajos.map(limpiarTrabajo))

  const cargar = useCallback(async () => {
    try {
      setFirmas(await traerFirmas(semana))
      const { data } = await supabase.from('fuga_plantillas').select('id').eq('id', '10001171346').maybeSingle()
      setHayPlantilla(!!data)
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo leer la inspección.') }
  }, [semana])
  useEffect(() => { void cargar() }, [cargar, ronda.firmas.size])

  const filas = resumenPorCasillero(hallazgos)
  const mantenedores = firmas.filter((f) => f.rol === 'mantenedor').sort((a, b) => a.puesto - b.puesto)
  // reabierta: la firma anterior ya no cuenta, solo se recuerda el nombre
  const ultimaFirma = firmas.find((f) => f.rol === 'supervisor')
  const supervisor = verificacion ? ultimaFirma : undefined
  const listo = !!ronda.enviada && mantenedores.length > 0
  const nombreSup = useMemo(() => {
    if (nombreBorrador) { try { return String(JSON.parse(nombreBorrador)) } catch { /* borrador dañado */ } }
    let recordado = ''
    try { recordado = localStorage.getItem(NOMBRE_SUPERVISOR) ?? '' } catch { /* modo privado */ }
    return ultimaFirma?.nombre || recordado || nombre
  }, [nombreBorrador, ultimaFirma?.nombre, nombre])
  // se guarda en JSON para que un cuadro vaciado a propósito quede vacío
  const setNombreSup = (v: string) => guardarNombre(JSON.stringify(v))
  const nombreListo = nombreSup.trim().length > 1

  const firmarYVerificar = async (png: string) => {
    if (!nombreListo) { setError('Escribe el nombre del supervisor antes de firmar.'); return }
    setTrabajando(true); setError('')
    try {
      await verificar(semana, ot, notif, nombreSup, png, trabajos)
      try { localStorage.setItem(NOMBRE_SUPERVISOR, nombreSup.trim()) } catch { /* modo privado */ }
      setBorradorTA(''); guardarNombre(''); setBorradorOt(''); setBorradorAvisos('')
      setFirmando(false)
      await Promise.all([alVerificar(), cargar()])
      setAviso('Verificada. Ya puedes descargar la pauta.')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo verificar.') } finally { setTrabajando(false) }
  }

  const anular = async () => {
    if (!nombreListo) { setError('Escribe el nombre del supervisor antes de anular.'); return }
    setTrabajando(true); setError('')
    try {
      await anularInspeccion(semana, nombreSup)
      setBorradorTA(''); guardarNombre(''); setBorradorOt(''); setBorradorAvisos(''); setAnulando(false)
      await alVerificar()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo anular.') } finally { setTrabajando(false) }
  }

  const reabrir = async () => {
    setTrabajando(true); setError('')
    try {
      await reabrirInspeccion(semana, nombre)
      await alReabrir()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo reabrir.') } finally { setTrabajando(false) }
  }
  const bloqueReabrir = verificacion && (reabriendo ? (
    <div className="borrar-confirma" style={{ margin: '10px 0' }} ref={preguntaReabrir}>
      <span>
        ¿Reabrir la inspección de la semana {semana}? Se podrán cambiar los puntos del diagrama.
        {!verificacion.anulada && ' La pauta que ya se firmó deja de valer: el supervisor firma de nuevo y se baja otra vez.'}
        {' '}Las firmas de los mantenedores se mantienen; si cambia algo que ellos firmaron, que firmen de nuevo en el paso 2.
      </span>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm" disabled={trabajando} onClick={() => void reabrir()}>{trabajando ? 'Reabriendo…' : 'Sí, reabrir'}</button>
        <button className="btn sm ghost" onClick={() => setReabriendo(false)}>No</button>
      </div>
    </div>
  ) : (
    <div className="insp-bloqueada">
      <span>{verificacion.anulada ? '¿Se anuló por error?' : '¿Falta corregir un punto del diagrama?'}</span>
      <button className="btn sm" onClick={() => setReabriendo(true)}>Reabrir para corregir</button>
    </div>
  ))

  if (verificacion?.anulada) {
    return (
      <>
        {error && <p className="memb-aviso">{error}</p>}
        <p className="hint">Esta inspección quedó anulada (no se hizo): no tiene pauta ni pasa a la base.</p>
        {bloqueReabrir}
      </>
    )
  }

  const subir = async (archivo: File | undefined) => {
    if (!archivo) return
    setTrabajando(true); setError('')
    try { await subirPlantilla(archivo, nombre); await cargar(); setAviso('Pauta en blanco cargada.') } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la pauta.')
    } finally { setTrabajando(false) }
  }

  return (
    <>
      {error && <p className="memb-aviso">{error}</p>}
      {aviso && verificacion && <p className="entrega-ok">{aviso}</p>}
      {bloqueReabrir}

      {hayPlantilla === false && (
        <div className="borrar-confirma" style={{ margin: '10px 0' }}>
          <span>
            Falta cargar una vez la pauta BHP en blanco (PDF «10001171346 1W Mec Insp Vis Fugas Racks EWS»).
            Queda guardada en privado y se usa para todas las semanas.
          </span>
          {esPlanificacion ? (
            <label className="btn sm">
              {trabajando ? 'Cargando…' : 'Cargar la pauta en blanco'}
              <input type="file" accept="application/pdf" hidden onChange={(e) => void subir(e.target.files?.[0])} />
            </label>
          ) : <small>La carga la hace Planificación.</small>}
        </div>
      )}

      <h3 className="sec">Firmaron los mantenedores</h3>
      {mantenedores.length === 0
        ? <p className="hint">Ningún mantenedor ha firmado todavía.</p>
        : (
          <div className="insp-firmaron">
            {mantenedores.map((f) => (
              <div key={f.puesto}>
                <img src={f.firma} alt={`Firma de ${f.nombre}`} />
                <small>Mantenedor {f.puesto} · {f.nombre}</small>
              </div>
            ))}
          </div>
        )}
      {!ronda.enviada && <p className="memb-aviso">Los mantenedores todavía no la envían a verificación (paso 2).</p>}

      <h3 className="sec">Fugas informadas · N° de aviso</h3>
      {filas.length === 0 ? <p className="hint">No hay fugas registradas esta semana.</p> : (
        <div className="mat-tabla-caja">
          <table className="mat-tabla">
            <thead><tr><th>Rack</th><th>Ítem y ubicación</th><th>N° de aviso</th></tr></thead>
            <tbody>
              {filas.map((f) => {
                const k = `${f.rack}-${f.pauta}`
                return (
                  <tr key={k}>
                    <td className="n"><b>{String(f.rack).padStart(2, '0')}</b></td>
                    <td><b>{nombreCasillero(f.pauta)}</b><small style={{ color: 'var(--ink)' }}>{f.texto}</small></td>
                    <td className="n">
                      <input
                        className="insp-aviso" inputMode="numeric" value={notif[k] ?? ''} placeholder="—"
                        onChange={(e) => setNotif({ ...notif, [k]: e.target.value })}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {filas.length > 0 && (() => {
        const ini = casillasTrI(mantenedores.map((f) => f.inicial), false)[1]
        return (
          <p className="hint">
            El N° de aviso queda libre si no se creó aviso. En la pauta, <b>TR</b> (Trabajo Requerido) sale <b>S</b> donde
            anotes un N° de aviso y <b>N/A</b> donde no; <b>I</b> lleva las iniciales de los mantenedores{ini ? <>: <b>{ini}</b></> : ' (cuando firmen)'}.
          </p>
        )
      })()}
      <label className="lab">N° de OT de la inspección</label>
      <input value={ot} inputMode="numeric" placeholder="Ej. 460175067" onChange={(e) => setOt(e.target.value)} />

      <h3 className="sec">Trabajo adicional identificado</h3>
      <TrabajosAdicionales trabajos={trabajos} poner={ponerTrabajos} />
      {trabajosSinFirmar && (
        <p className="memb-aviso">Cambiaste el trabajo adicional después de firmar: firma de nuevo para que quede en la pauta.</p>
      )}

      <h3 className="sec">{verificacion ? 'Verificada' : 'Verificar y firmar'}</h3>
      {/* el sector del supervisor: su nombre y su firma, a la vista (Brayan, 21-12) */}
      <div className={'insp-supervisor' + (supervisor ? ' ok' : '')}>
        <div>
          <small>Supervisor</small>
          {supervisor && !firmando
            ? <b>{supervisor.nombre}</b>
            : (
              <input
                className="insp-supervisor-nombre" value={nombreSup} placeholder="Ej. Juan Pérez Soto"
                autoComplete="name" aria-label="Nombre del supervisor" onChange={(e) => setNombreSup(e.target.value)}
              />
            )}
          {supervisor?.cuenta && !firmando && <small className="insp-cuenta">con la cuenta {supervisor.cuenta}</small>}
          <span>
            {supervisor
              ? `✓ Firmó el ${cuandoComentario(verificacion?.verificadoEn || supervisor.firmadoEn)}`
              : !listo ? 'Firma cuando los mantenedores la envíen (paso 2)' : nombreListo ? 'Falta tu firma' : 'Escribe tu nombre para firmar'}
          </span>
        </div>
        {supervisor
          ? <img src={supervisor.firma} alt={`Firma de ${supervisor.nombre}`} />
          : (
            <button className="insp-supervisor-vacia" disabled={!listo || trabajando || !nombreListo} onClick={() => setFirmando(true)}>
              {listo ? 'Toca aquí para firmar' : 'Sin firma'}
            </button>
          )}
      </div>
      {firmando ? (
        <Firma
          titulo={`Firma del supervisor · ${nombreSup.trim() || 'sin nombre'}`} guardando={trabajando} texto="Verificar y firmar"
          onListo={(png) => void firmarYVerificar(png)} onCancelar={() => setFirmando(false)}
        />
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className={'btn' + (verificacion ? ' sm ghost' : ' primary')} disabled={!listo || trabajando || !nombreListo} onClick={() => setFirmando(true)}>
            {verificacion ? 'Cambié avisos u OT: firmar de nuevo' : `Firmar como ${nombreSup.trim() || 'supervisor'}`}
          </button>
          {hayPlantilla !== false && (
            <BotonPauta
              semana={semana} ronda={ronda} definitiva={!!verificacion} principal={!!verificacion}
              previa={{ ot, notificaciones: notif, trabajos: trabajos.filter(trabajoConDatos) }}
            />
          )}
        </div>
      )}
      {!verificacion && (
        <p className="hint">
          La pauta llena se puede mirar en cualquier momento (sale como «BORRADOR»). La definitiva, para subir a la OT,
          queda cuando firman los mantenedores y el supervisor.
        </p>
      )}
      {!verificacion && !firmando && (
        anulando ? (
          <div className="borrar-confirma" style={{ marginTop: 14 }}>
            <span>
              ¿Anular la inspección de la semana {semana}? Queda cerrada SIN pauta, como «no se hizo», con tu nombre
              ({nombreSup.trim() || 'sin nombre'}). Lo registrado se guarda, pero no pasa a la base.
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm" disabled={trabajando || !nombreListo} onClick={() => void anular()}>Sí, anular</button>
              <button className="btn sm ghost" onClick={() => setAnulando(false)}>No</button>
            </div>
          </div>
        ) : (
          <button className="btn sm ghost" style={{ marginTop: 14 }} onClick={() => setAnulando(true)}>
            Anular esta inspección (no se hizo)
          </button>
        )
      )}
    </>
  )
}

// ------------------------------------------------- trabajo adicional

const NOMBRE_SUPERVISOR = 'united_insp_supervisor'
const PRIORIDADES_TA = ['Alta', 'Media', 'Baja'] as const

const limpiarTrabajo = (t: TrabajoAdicional) => ({ ...t, item: t.item.trim(), dano: t.dano.trim(), trabajo: t.trabajo.trim(), notificacion: t.notificacion.trim() })

/** Lo que sugiere el cuadro «Ítem mantenible»: los ítems de la pauta por rack,
    con el nombre de hoy (Victaulic). Se puede escribir cualquier otro. */
const SUGERENCIAS_ITEM = RACKS_EWS.flatMap((r) => [
  ...[...new Set(ITEMS.filter((i) => i.pauta && i.cod !== 'tapon_manifold').map((i) => i.pauta))].map((c) => `Rack ${String(r).padStart(2, '0')} - ${nombreCasillero(c)}`),
  `Rack ${String(r).padStart(2, '0')} - Manguera de tubing`,
])

/** La tabla «Trabajo adicional identificado» de la pauta, pero sin tope de
    filas (Brayan, 21-12): el supervisor agrega las que necesite; las 4
    primeras van en la tabla y las demás siguen en el anexo. Si no agrega
    ninguna, la tabla queda en blanco. */
function TrabajosAdicionales({ trabajos, poner }: { trabajos: TrabajoAdicional[]; poner: (l: TrabajoAdicional[]) => void }) {
  const [quitando, setQuitando] = useState<number | null>(null)
  const cambiar = (i: number, campo: keyof TrabajoAdicional, valor: string) =>
    poner(trabajos.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)))
  const conDatos = trabajos.filter(trabajoConDatos).length
  return (
    <>
      <datalist id="insp-items-pauta">{SUGERENCIAS_ITEM.map((s) => <option key={s} value={s} />)}</datalist>
      {trabajos.length === 0 && (
        <p className="hint">Si ves algo más que haya que reparar (aparte de las fugas), agrégalo aquí. Si no hay, no se agrega nada y la tabla de la pauta queda en blanco.</p>
      )}
      {trabajos.map((t, i) => (
        <div className="insp-trabajo" key={i}>
          <div className="insp-trabajo-cab">
            <b>Trabajo {i + 1}</b>
            {i >= 4 && <small>va en el anexo</small>}
            {quitando === i ? (
              <span className="insp-trabajo-quitar">
                ¿Quitarlo?
                <button className="btn sm danger" onClick={() => { poner(trabajos.filter((_, j) => j !== i)); setQuitando(null) }}>Sí, quitar</button>
                <button className="btn sm ghost" onClick={() => setQuitando(null)}>No</button>
              </span>
            ) : (
              <button className="btn sm ghost" onClick={() => setQuitando(i)}>Quitar</button>
            )}
          </div>
          <label className="lab">Ítem mantenible</label>
          <input list="insp-items-pauta" value={t.item} placeholder="Ej. Rack 05 - Flange" onChange={(e) => cambiar(i, 'item', e.target.value)} />
          <label className="lab">Daño observado</label>
          <textarea rows={2} value={t.dano} placeholder="Ej. Perno suelto en el flange medio, gotea al presurizar" onChange={(e) => cambiar(i, 'dano', e.target.value)} />
          <div className="insp-trabajo-dos">
            <div>
              <label className="lab">Prioridad</label>
              <div className={'seg' + (t.prioridad === 'Alta' ? ' p-alta' : '')}>
                {PRIORIDADES_TA.map((p) => (
                  <button key={p} type="button" className={t.prioridad === p ? 'on' : ''} onClick={() => cambiar(i, 'prioridad', t.prioridad === p ? '' : p)}>{p}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="lab">Etiquetado</label>
              <div className="seg">
                {(['S', 'N'] as const).map((v) => (
                  <button key={v} type="button" className={t.etiquetado === v ? 'on' : ''} onClick={() => cambiar(i, 'etiquetado', t.etiquetado === v ? '' : v)}>
                    {v === 'S' ? 'Sí' : 'No'}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <label className="lab">Trabajo requerido</label>
          <textarea rows={2} value={t.trabajo} placeholder="Ej. Reapretar pernos y cambiar la empaquetadura" onChange={(e) => cambiar(i, 'trabajo', e.target.value)} />
          <label className="lab">N° de notificación <small>(libre si no se creó aviso)</small></label>
          <input inputMode="numeric" value={t.notificacion} placeholder="Ej. 10001234567" onChange={(e) => cambiar(i, 'notificacion', e.target.value)} />
        </div>
      ))}
      <button className="btn" style={{ width: '100%' }} onClick={() => poner([...trabajos, trabajoVacio()])}>
        + Agregar trabajo adicional
      </button>
      {conDatos > 4 && <p className="hint">La tabla de la pauta tiene 4 filas: del trabajo 5 en adelante siguen en el anexo, al final del PDF.</p>}
    </>
  )
}
