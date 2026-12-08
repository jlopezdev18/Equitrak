// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export type { EstadoActual, EstadoFisico } from './repository.ts'
export { crearRutasSeguimiento } from './routes.ts'
export {
  cambiarEstado,
  equiposConEstado,
  obtenerEstadosFisicos,
  registrarAlta,
  UBICACION_BODEGA,
  type CambioDeEstado,
} from './service.ts'
