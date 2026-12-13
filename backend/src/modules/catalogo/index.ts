// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasCategorias } from './routes.ts'
export type { EquipoDelCatalogo } from './equipos/repository.ts'
export { crearRutasEquipos } from './equipos/routes.ts'
export {
  darDeAltaEquipo,
  obtenerEquipo,
  obtenerEquipos,
  obtenerEquiposConAlta,
  obtenerTodosLosEquipos,
  type Alquileres,
  type Dependencias,
  type EquipoConAlta,
  type Seguimiento,
} from './equipos/service.ts'
export { crearCategoria, listarCategorias } from './service.ts'
