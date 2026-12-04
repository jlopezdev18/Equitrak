// Tablas del módulo mantenimiento (docs/arquitectura/base-de-datos.md).
// Importa las tablas de otros módulos solo para sus llaves foráneas (ADR 0015);
// nunca las consulta (ADR 0001).
import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { creadoEn, lempiras } from '../../shared/columnas.ts'
import { personal } from '../auth/schema.ts'
import { equipos } from '../catalogo/schema.ts'

export const tipoMantenimiento = pgEnum('tipo_mantenimiento', ['preventiva', 'correctiva'])

export const ordenesMantenimiento = pgTable(
  'ordenes_mantenimiento',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    equipoId: integer()
      .notNull()
      .references(() => equipos.id, { onDelete: 'restrict' }),
    tipo: tipoMantenimiento().notNull(),
    descripcion: text().notNull(),
    // Puede anotarse mientras está abierta; al cerrarla es obligatorio.
    costo: lempiras(),
    fechaApertura: date().notNull(),
    fechaCierre: date(),
    abiertaPor: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    cerradaPor: integer().references(() => personal.id, { onDelete: 'restrict' }),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('ordenes_costo_no_negativo', sql`${tabla.costo} >= 0`),
    check('ordenes_cierre_posterior', sql`${tabla.fechaCierre} >= ${tabla.fechaApertura}`),
    // Una orden cerrada tiene fecha de cierre, autor y coste; una abierta, ni fecha ni autor.
    check(
      'ordenes_cierre_completo',
      sql`case when ${tabla.fechaCierre} is null
        then ${tabla.cerradaPor} is null
        else ${tabla.cerradaPor} is not null and ${tabla.costo} is not null
      end`,
    ),
    // Cerrar una orden devuelve el equipo a disponible: no puede quedar otra abierta.
    uniqueIndex('ordenes_una_abierta_por_equipo')
      .on(tabla.equipoId)
      .where(sql`${tabla.fechaCierre} is null`),
    index('ordenes_equipo_id_idx').on(tabla.equipoId),
  ],
)
