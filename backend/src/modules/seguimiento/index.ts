// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export type { EstadoActual, EstadoFisico } from './repository.ts'
export {
  equiposConEstado,
  obtenerEstadosFisicos,
  registrarAlta,
  UBICACION_BODEGA,
} from './service.ts'
