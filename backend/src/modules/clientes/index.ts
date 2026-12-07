// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export type { Cliente } from './repository.ts'
export { crearRutasClientes } from './routes.ts'
export {
  obtenerCliente,
  obtenerClienteActivo,
  obtenerClientesActivos,
  obtenerTelefono,
} from './service.ts'
