// Tablas del módulo catálogo (docs/arquitectura/base-de-datos.md).
import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core'
import { creadoEn, lempiras } from '../../shared/columnas.ts'

export const categorias = pgTable(
  'categorias',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nombre: text().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [uniqueIndex('categorias_nombre_unico').on(sql`lower(${tabla.nombre})`)],
)

export const equipos = pgTable(
  'equipos',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    categoriaId: integer()
      .notNull()
      .references(() => categorias.id, { onDelete: 'restrict' }),
    // Nombres explícitos: Drizzle los formaría con la clave en camelCase.
    codigoInterno: text().notNull().unique('equipos_codigo_interno_unique'),
    numeroSerie: text().notNull().unique('equipos_numero_serie_unique'),
    nombre: text().notNull(),
    tarifaDiaria: lempiras().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    check('equipos_tarifa_positiva', sql`${tabla.tarifaDiaria} > 0`),
    index('equipos_categoria_id_idx').on(tabla.categoriaId),
  ],
)
