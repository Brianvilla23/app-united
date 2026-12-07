// Borradores que no se pierden (07-12, Brayan): «al momento de escribir en las
// observaciones me salgo y se elimina lo escrito; debería mantenerse ahí si no
// lo envié, igual que en WhatsApp». Lo que se está escribiendo en un cuadro
// queda guardado en ESTE celular (localStorage) hasta que se envía o se borra;
// al volver a abrir el mismo cuadro, ahí está.
import { useCallback, useState } from 'react'

const PREFIJO = 'united_borrador:'

function leer(clave: string): string {
  try { return localStorage.getItem(PREFIJO + clave) ?? '' } catch { return '' }
}

function escribir(clave: string, valor: string) {
  try {
    if (valor) localStorage.setItem(PREFIJO + clave, valor)
    else localStorage.removeItem(PREFIJO + clave)
  } catch { /* sin espacio o en modo privado: queda solo en pantalla */ }
}

/** Como useState('') pero recordado por `clave` (una por cuadro y por
    actividad). Poner '' (al enviar) borra el borrador. */
export function useBorrador(clave: string): [string, (v: string) => void] {
  const [valores, setValores] = useState<Record<string, string>>({})
  const valor = clave in valores ? valores[clave] : leer(clave)
  const poner = useCallback((v: string) => {
    escribir(clave, v)
    setValores((m) => ({ ...m, [clave]: v }))
  }, [clave])
  return [valor, poner]
}
