import { useOutletContext } from 'react-router'

export interface AuthOutletContext {
  /** Verdadero cuando la vista se abrió navegando dentro de la app, no al cargar la página. */
  focusFirstField: boolean
}

export function useFocusAfterNavigation() {
  return useOutletContext<AuthOutletContext>().focusFirstField
}
