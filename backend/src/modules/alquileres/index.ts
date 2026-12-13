// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { cancelarAlquiler } from './cancelacion.ts'
export { registrarDevolucion } from './devolucion.ts'
export { registrarEntrega } from './entrega.ts'
export { clientesConAlquileres } from './lista.ts'
export { crearRutasAlquileres } from './routes.ts'
export { crearReserva } from './service.ts'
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
