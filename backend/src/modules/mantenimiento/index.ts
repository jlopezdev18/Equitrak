// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasMantenimiento } from './routes.ts'
export { costePorMes, equiposEnMantenimiento, type OrdenAbierta } from './reportes.ts'
