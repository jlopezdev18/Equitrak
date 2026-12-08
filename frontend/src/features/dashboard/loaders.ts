import type { Dashboard } from '@equitrak/shared'
import { loadJson } from '../clientes/api.ts'

/**
 * Todo el dashboard en una sola petición: la API calcula los totales, los
 * vencidos y el trabajo de hoy y mañana con el mismo día en Tegucigalpa.
 */
export function dashboardLoader(): Promise<Dashboard> {
  return loadJson<Dashboard>('/api/dashboard')
}
