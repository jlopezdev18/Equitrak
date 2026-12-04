// Columnas comunes del esquema (ADR 0015).
import { customType, numeric, timestamp } from 'drizzle-orm/pg-core'

/** Instante en que se creó la fila. Todas las tablas la llevan. */
export const creadoEn = () => timestamp({ withTimezone: true }).notNull().defaultNow()

/** Importe en lempiras con 2 decimales. Drizzle lo devuelve como texto, sin perder precisión. */
export const lempiras = () => numeric({ precision: 12, scale: 2 })

/** Bytes sin interpretar; `pg` los lee y los escribe como Buffer. */
export const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
})
