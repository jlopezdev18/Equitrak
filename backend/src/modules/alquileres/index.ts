// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { crearRutasAlquileres } from './routes.ts'
export {
  lineasQueVencenManana,
  lineasVencidas,
  type LineaPorVencer,
  type LineaVencida,
} from './vencimientos.ts'
