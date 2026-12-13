// jsdom no implementa la View Transitions API ni lo que React consulta al
// usarla. Esta simulación la sustituye y aplica cada cambio al instante, para
// comprobar qué actualizaciones animan los componentes <ViewTransition>.
import { onTestFinished, vi } from 'vitest'

/** Lo que React pasa a `document.startViewTransition`. */
interface OpcionesDeTransicion {
  update: () => void | Promise<void>
  types?: string[]
}

/** Define una propiedad de `target` durante la prueba actual. */
function definirDuranteLaPrueba(target: object, propiedad: string, value: unknown) {
  if (propiedad in target) return
  Object.defineProperty(target, propiedad, { configurable: true, value })
  onTestFinished(() => {
    Reflect.deleteProperty(target, propiedad)
  })
}

/**
 * Define `document.startViewTransition` durante la prueba actual y devuelve la
 * función simulada. Cada transición termina en cuanto se aplica el cambio del DOM.
 * Llamarla tras la carga inicial deja fuera las transiciones de montar la vista.
 */
export function simularTransicionesDeVista() {
  const startViewTransition = vi.fn(({ update }: OpcionesDeTransicion) => {
    const updateCallbackDone = Promise.resolve().then(update)
    return {
      updateCallbackDone,
      ready: updateCallbackDone,
      finished: updateCallbackDone,
      skipTransition: () => {},
    }
  })
  definirDuranteLaPrueba(document, 'startViewTransition', startViewTransition)
  definirDuranteLaPrueba(document, 'fonts', { status: 'loaded', ready: Promise.resolve() })
  definirDuranteLaPrueba(document.documentElement, 'getAnimations', () => [])
  definirDuranteLaPrueba(document.documentElement, 'animate', () => ({ cancel: () => {} }))
  return startViewTransition
}
