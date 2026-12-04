// Tablas del módulo alquileres (docs/arquitectura/base-de-datos.md).
// Importa las tablas de otros módulos solo para sus llaves foráneas (ADR 0015);
// nunca las consulta (ADR 0001).
//
// La restricción contra solapes (ADR 0004) no la modela Drizzle: está en la
// migración escrita a mano 0003_lineas_alquiler_sin_solapes.sql.
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { creadoEn, lempiras } from '../../shared/columnas.ts'
import { personal } from '../auth/schema.ts'
import { equipos } from '../catalogo/schema.ts'
import { clientes } from '../clientes/schema.ts'

export const estadoLinea = pgEnum('estado_linea', [
  'reservada',
  'entregada',
  'devuelta',
  'cancelada',
])

/** El estado del alquiler no se guarda: se deduce de sus líneas y de cancelado_en (ADR 0013). */
export const alquileres = pgTable(
  'alquileres',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    clienteId: integer()
      .notNull()
      .references(() => clientes.id, { onDelete: 'restrict' }),
    obra: text().notNull(),
    registradoPor: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    canceladoEn: timestamp({ withTimezone: true }),
    canceladoPor: integer().references(() => personal.id, { onDelete: 'restrict' }),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check(
      'alquileres_cancelacion_completa',
      sql`(${tabla.canceladoEn} is null) = (${tabla.canceladoPor} is null)`,
    ),
    index('alquileres_cliente_id_idx').on(tabla.clienteId),
  ],
)

export const lineasAlquiler = pgTable(
  'lineas_alquiler',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    alquilerId: integer()
      .notNull()
      .references(() => alquileres.id, { onDelete: 'restrict' }),
    equipoId: integer()
      .notNull()
      .references(() => equipos.id, { onDelete: 'restrict' }),
    // Días completos en America/Tegucigalpa, ambos incluidos.
    fechaInicio: date().notNull(),
    fechaFin: date().notNull(),
    // Copia de la tarifa del equipo al reservar: cambiarla después no afecta a la línea.
    tarifaDiaria: lempiras().notNull(),
    estado: estadoLinea().notNull().default('reservada'),
    fechaEntrega: date(),
    fechaDevolucion: date(),
    cargoPorRetraso: lempiras(),
    devueltaConDanos: boolean(),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('lineas_alquiler_fechas_ordenadas', sql`${tabla.fechaFin} >= ${tabla.fechaInicio}`),
    check('lineas_alquiler_tarifa_positiva', sql`${tabla.tarifaDiaria} > 0`),
    // Solo una línea entregada o devuelta tiene fecha de entrega.
    check(
      'lineas_alquiler_entrega_coherente',
      sql`(${tabla.estado} in ('entregada', 'devuelta')) = (${tabla.fechaEntrega} is not null)`,
    ),
    // Una línea devuelta tiene fecha, cargo y condición; las demás, ninguno.
    check(
      'lineas_alquiler_devolucion_coherente',
      sql`case when ${tabla.estado} = 'devuelta'
        then ${tabla.fechaDevolucion} is not null and ${tabla.cargoPorRetraso} is not null and ${tabla.devueltaConDanos} is not null
        else ${tabla.fechaDevolucion} is null and ${tabla.cargoPorRetraso} is null and ${tabla.devueltaConDanos} is null
      end`,
    ),
    check(
      'lineas_alquiler_devolucion_posterior',
      sql`${tabla.fechaDevolucion} >= ${tabla.fechaEntrega}`,
    ),
    check('lineas_alquiler_cargo_no_negativo', sql`${tabla.cargoPorRetraso} >= 0`),
    index('lineas_alquiler_alquiler_id_idx').on(tabla.alquilerId),
    // Para buscar las líneas vencidas y las que reciben recordatorio.
    index('lineas_alquiler_estado_fecha_fin_idx').on(tabla.estado, tabla.fechaFin),
  ],
)
