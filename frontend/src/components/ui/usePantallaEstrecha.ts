import { useSyncExternalStore } from 'react'

/** Desde este ancho las listas se ven como tabla; es el mismo corte que su CSS. */
const pantallaAncha = '(min-width: 40rem)'

function consulta(): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(pantallaAncha) : undefined
}

function suscribir(avisar: () => void) {
  const lista = consulta()
  lista?.addEventListener('change', avisar)
  return () => lista?.removeEventListener('change', avisar)
}

function esEstrecha(): boolean {
  const lista = consulta()
  return lista ? !lista.matches : false
}

/**
 * Si la pantalla es más estrecha que 40rem, como un teléfono. Sigue los cambios
 * de ancho (girar el teléfono, redimensionar la ventana). Sin `matchMedia`, como
 * al renderizar en el servidor, supone una pantalla ancha.
 */
export function usePantallaEstrecha(): boolean {
  return useSyncExternalStore(suscribir, esEstrecha, () => false)
}
