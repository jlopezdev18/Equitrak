import { z } from 'zod'
import { aCentavos, desdeCentavos } from './alquileres.ts'
import { normalizarTarifa } from './equipos.ts'

// Pagos de una factura (docs/facturacion.md, sección 6): abonos en efectivo o
// por transferencia que el personal registra a mano (ADR 0012). El frontend usa
// estas reglas con react-hook-form y el backend con `validar()` (ADR 0002).

/** Métodos de pago, en el orden en que se ofrecen (enum `metodo_pago`). */
export const metodosPago = ['efectivo', 'transferencia'] as const

export type MetodoPago = (typeof metodosPago)[number]

/** Filtros de la lista de facturas por su pago: las pagadas o las que tienen saldo pendiente. */
export const filtrosDePago = ['pagada', 'pendiente'] as const

export type FiltroDePago = (typeof filtrosDePago)[number]

/**
 * Saldo de la factura: el total menos la suma de sus pagos, en lempiras con 2
 * decimales. Calcula con centavos enteros, así que no pierde precisión.
 */
export function saldoDeFactura(total: string, montos: readonly string[]): string {
  const pagado = montos.reduce((suma, monto) => suma + aCentavos(monto), 0n)
  return desdeCentavos(aCentavos(total) - pagado)
}

/** Si el monto es mayor que el saldo pendiente: ese pago no se puede registrar. */
export function excedeElSaldo(monto: string, saldo: string): boolean {
  return aCentavos(monto) > aCentavos(saldo)
}

const mensajes = {
  montoVacio: 'Por favor, ingrese el monto del pago.',
  monto: 'Ingrese el monto en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
  metodo: 'Por favor, elija el método de pago.',
}

/**
 * Pago que registra el personal: el monto en lempiras, mayor que 0 y con hasta
 * 2 decimales, y el método. Normaliza el monto como lo guarda `numeric(12,2)`:
 * `1,250.5` → `1250.50`. Que no supere el saldo lo comprueba la API.
 */
export const pagoSchema = z.object({
  monto: z.union([z.string(), z.number()], mensajes.montoVacio).transform((valor, ctx) => {
    const texto = String(valor)
    const monto = normalizarTarifa(texto)
    if (monto) return monto
    ctx.addIssue({
      code: 'custom',
      message: texto.trim() === '' ? mensajes.montoVacio : mensajes.monto,
    })
    return z.NEVER
  }),
  metodo: z.enum(metodosPago, mensajes.metodo),
})

/** Valores del formulario tal como se escriben. */
export type ValoresPago = z.input<typeof pagoSchema>

/** Datos ya normalizados que recibe POST /api/facturas/:id/pagos. */
export type DatosPago = z.output<typeof pagoSchema>

/** Pago de una factura como lo muestra su detalle. */
export interface Pago {
  id: number
  /** Día en que se registró, `AAAA-MM-DD` en Tegucigalpa. */
  fecha: string
  monto: string
  metodo: MetodoPago
  /** Nombre del miembro del personal que lo registró. */
  registradoPor: string
}
