import { classNames } from './classNames.ts'

/**
 * Variantes de los botones y de los enlaces con aspecto de botón:
 * - `primary`: la acción principal de un formulario o una vista.
 * - `accent`: la acción que se quiere destacar en la página (p. ej. «Nueva reserva»).
 * - `secondary`: acciones alternativas, como «Cancelar».
 * - `ghost`: acciones de menor peso, sin borde.
 * - `danger`: acciones que borran, anulan o dan de baja.
 */
export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger'

export function buttonClassName(variant: ButtonVariant, className?: string): string {
  return classNames('ui-button', `ui-button-${variant}`, className)
}
