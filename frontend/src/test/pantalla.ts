// Simula el ancho de la pantalla para las vistas que cambian con él (jsdom no
// tiene matchMedia). setup.ts deshace la simulación después de cada prueba.
import { vi } from 'vitest'

/**
 * Sustituye `matchMedia` por uno que evalúa `(min-width: Nrem)` con el ancho
 * dado, en px (1rem = 16px). `cambiarA` cambia el ancho y avisa a quien escucha.
 */
export function simularAnchoDePantalla(anchoInicial: number) {
  let ancho = anchoInicial
  const oyentes = new Set<() => void>()

  function coincide(query: string): boolean {
    const minimo = /min-width:\s*([\d.]+)rem/.exec(query)?.[1]
    return minimo === undefined ? false : ancho >= Number(minimo) * 16
  }

  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return coincide(query)
    },
    onchange: null,
    addEventListener: (_tipo: string, oyente: () => void) => oyentes.add(oyente),
    removeEventListener: (_tipo: string, oyente: () => void) => oyentes.delete(oyente),
    dispatchEvent: () => true,
  }))

  return {
    cambiarA(nuevoAncho: number) {
      ancho = nuevoAncho
      for (const oyente of oyentes) oyente()
    },
  }
}

/** Un teléfono de 375 px: las listas de equipos y facturas se ven como tarjetas. */
export function simularTelefono() {
  return simularAnchoDePantalla(375)
}
