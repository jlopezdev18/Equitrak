// Interfaz pública del módulo (ADR 0001): otros módulos y app.ts importan solo desde aquí.
export { emitirFactura, type AlquilerAFacturar, type LineaDevuelta } from './emision.ts'
export { facturaDelAlquiler } from './facturas.ts'
export { ingresosPorMes } from './ingresos.ts'
export { crearRutasFacturas, crearRutasTasasIsv } from './routes.ts'
