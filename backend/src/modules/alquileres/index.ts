// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasAlquileres } from './routes.ts'
export { crearRutasDisponibilidad } from './disponibilidad/routes.ts'
export { equiposConEstadoMostrado, estadosMostrados } from './disponibilidad/service.ts'
export {
  lineasQueVencenManana,
  lineasVencidas,
  type LineaPorVencer,
  type LineaVencida,
} from './vencimientos.ts'
export { reservasProximas } from './reservas-proximas.ts'
export { diasAlquiladosPorEquipo, type RangoDeDias } from './utilizacion.ts'
export { devolucionesPrevistas, entregasPrevistas, type LineaPrevista } from './agenda.ts'
