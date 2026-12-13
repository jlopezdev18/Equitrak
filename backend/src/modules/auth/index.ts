// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasAuth } from './routes.ts'
export { nombresDelPersonal } from './personal/repository.ts'
export { crearRutasPersonal } from './personal/routes.ts'
export { cuentaActual, requiereRol, requiereSesion } from './middleware.ts'
export { crearAdmin, registrarCuenta, type DatosAdmin } from './service.ts'
export { decidirAprobacion } from './personal/service.ts'
