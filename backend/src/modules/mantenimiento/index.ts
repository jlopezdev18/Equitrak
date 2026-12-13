// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { abrirOrden } from './apertura.ts'
export { cerrarOrden } from './cierre.ts'
export { listarOrdenes } from './ordenes.ts'
export { crearRutasMantenimiento } from './routes.ts'
export { costePorMes, equiposEnMantenimiento, type OrdenAbierta } from './reportes.ts'
