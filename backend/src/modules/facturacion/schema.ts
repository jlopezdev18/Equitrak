// Tablas del módulo facturación (docs/arquitectura/base-de-datos.md).
// Importa las tablas de otros módulos solo para sus llaves foráneas (ADR 0015);
// nunca las consulta (ADR 0001).
import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { creadoEn, lempiras } from '../../shared/columnas.ts'
import { sinBorrar, soloLeerYAgregar } from '../../shared/politicas.ts'
import { alquileres, lineasAlquiler } from '../alquileres/schema.ts'
import { personal } from '../auth/schema.ts'
import { clientes } from '../clientes/schema.ts'

export const metodoPago = pgEnum('metodo_pago', ['efectivo', 'transferencia'])

/** Comprobante interno, uno por alquiler; se muestra como EQ-000123 (ADR 0012 y 0013). */
export const facturas = pgTable(
  'facturas',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    numero: integer().notNull().unique('facturas_numero_unique'),
    alquilerId: integer()
      .notNull()
      .unique('facturas_alquiler_id_unique')
      .references(() => alquileres.id, { onDelete: 'restrict' }),
    clienteId: integer()
      .notNull()
      .references(() => clientes.id, { onDelete: 'restrict' }),
    fechaEmision: date().notNull(),
    subtotal: lempiras().notNull(),
    // Tasa con que se emitió, por ejemplo 0.1500; cambiarla después no afecta a la factura.
    tasaIsv: numeric({ precision: 5, scale: 4 }).notNull(),
    isv: lempiras().notNull(),
    total: lempiras().notNull(),
    emitidaPor: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    anuladaEn: timestamp({ withTimezone: true }),
    anuladaPor: integer().references(() => personal.id, { onDelete: 'restrict' }),
    motivoAnulacion: text(),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('facturas_numero_positivo', sql`${tabla.numero} > 0`),
    check('facturas_total_cuadra', sql`${tabla.total} = ${tabla.subtotal} + ${tabla.isv}`),
    check('facturas_tasa_isv_valida', sql`${tabla.tasaIsv} between 0 and 1`),
    check('facturas_importes_no_negativos', sql`${tabla.subtotal} >= 0 and ${tabla.isv} >= 0`),
    // Una anulación tiene fecha, autor y motivo; una factura vigente, ninguno.
    check(
      'facturas_anulacion_completa',
      sql`num_nulls(${tabla.anuladaEn}, ${tabla.anuladaPor}, ${tabla.motivoAnulacion}) in (0, 3)`,
    ),
    index('facturas_cliente_id_idx').on(tabla.clienteId),
    // Una factura se anula con un UPDATE, pero nunca se borra (ADR 0012).
    ...sinBorrar('facturas'),
  ],
)

/**
 * Último número de factura emitido, en una sola fila. Facturación la incrementa
 * con un upsert dentro de la transacción que emite: los números no tienen
 * huecos aunque una emisión falle o dos lleguen a la vez.
 */
export const numeracionFacturas = pgTable(
  'numeracion_facturas',
  {
    id: smallint().primaryKey(),
    ultimoNumero: integer().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [check('numeracion_facturas_fila_unica', sql`${tabla.id} = 1`)],
)

/** Copia de cada línea del alquiler al emitir la factura. */
export const lineasFactura = pgTable(
  'lineas_factura',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    facturaId: integer()
      .notNull()
      .references(() => facturas.id, { onDelete: 'restrict' }),
    lineaAlquilerId: integer()
      .notNull()
      .unique('lineas_factura_linea_alquiler_id_unique')
      .references(() => lineasAlquiler.id, { onDelete: 'restrict' }),
    // Código y nombre del equipo al emitir, por ejemplo «EXC-001 Excavadora CAT 320».
    descripcion: text().notNull(),
    dias: integer().notNull(),
    tarifaDiaria: lempiras().notNull(),
    cargoPorRetraso: lempiras().notNull(),
    importe: lempiras().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('lineas_factura_dias_positivos', sql`${tabla.dias} > 0`),
    check(
      'lineas_factura_importes_no_negativos',
      sql`${tabla.tarifaDiaria} > 0 and ${tabla.cargoPorRetraso} >= 0`,
    ),
    check(
      'lineas_factura_importe_cuadra',
      sql`${tabla.importe} = ${tabla.dias} * ${tabla.tarifaDiaria} + ${tabla.cargoPorRetraso}`,
    ),
    index('lineas_factura_factura_id_idx').on(tabla.facturaId),
    ...soloLeerYAgregar('lineas_factura'),
  ],
)

/**
 * Tasas de ISV que ha fijado el admin. Cada cambio añade una fila y nunca se
 * edita: la vigente es la última, y sin ninguna rige el 15 % (ADR 0012). Las
 * facturas copian la tasa al emitirse, así que cambiarla no las afecta.
 */
export const tasasIsv = pgTable(
  'tasas_isv',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Por ejemplo 0.1500 para el 15 %.
    tasa: numeric({ precision: 5, scale: 4 }).notNull(),
    registradaPor: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('tasas_isv_tasa_valida', sql`${tabla.tasa} between 0 and 1`),
    ...soloLeerYAgregar('tasas_isv'),
  ],
)

export const pagos = pgTable(
  'pagos',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    facturaId: integer()
      .notNull()
      .references(() => facturas.id, { onDelete: 'restrict' }),
    fecha: date().notNull(),
    // Que no supere el saldo lo comprueba el service, con la factura bloqueada (FOR UPDATE).
    monto: lempiras().notNull(),
    metodo: metodoPago().notNull(),
    registradoPor: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('pagos_monto_positivo', sql`${tabla.monto} > 0`),
    index('pagos_factura_id_idx').on(tabla.facturaId),
    // Los pagos no se corrigen ni se borran, tampoco los de una factura anulada.
    ...soloLeerYAgregar('pagos'),
  ],
)
