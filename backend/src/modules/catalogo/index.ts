// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasCategorias } from './routes.ts'
export type { EquipoDelCatalogo } from './equipos/repository.ts'
export { crearRutasEquipos } from './equipos/routes.ts'
export {
  obtenerEquipo,
  obtenerEquipos,
  obtenerTodosLosEquipos,
  type Alquileres,
  type Dependencias,
  type Seguimiento,
} from './equipos/service.ts'
