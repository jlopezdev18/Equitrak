// Tablas del módulo seguimiento (docs/arquitectura/base-de-datos.md).
// Importa las tablas de otros módulos solo para sus llaves foráneas (ADR 0015);
// nunca las consulta (ADR 0001).
import { index, integer, pgEnum, pgTable, text } from 'drizzle-orm/pg-core'
import { creadoEn } from '../../shared/columnas.ts'
import { soloLeerYAgregar } from '../../shared/politicas.ts'
import { personal } from '../auth/schema.ts'
import { equipos } from '../catalogo/schema.ts'

export const estadoFisico = pgEnum('estado_fisico', [
  'disponible',
  'alquilado',
  'en_mantenimiento',
  'fuera_de_servicio',
])

/** Estado físico y ubicación declarada actuales: una fila por equipo. */
export const estadosEquipo = pgTable('estados_equipo', {
  equipoId: integer()
    .primaryKey()
    .references(() => equipos.id, { onDelete: 'restrict' }),
  estadoFisico: estadoFisico().notNull(),
  ubicacionDeclarada: text().notNull(),
  creadoEn: creadoEn(),
})

/** Cada cambio de estado físico o de ubicación declarada. Solo se añaden filas. */
export const historialEstado = pgTable(
  'historial_estado',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    equipoId: integer()
      .notNull()
      .references(() => equipos.id, { onDelete: 'restrict' }),
    // Nulo solo en el alta del equipo.
    estadoAnterior: estadoFisico(),
    estadoNuevo: estadoFisico().notNull(),
    ubicacion: text().notNull(),
    nota: text(),
    personalId: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    index('historial_estado_equipo_fecha_idx').on(tabla.equipoId, tabla.creadoEn.desc()),
    // El historial no se edita ni se borra (JOS-45).
    ...soloLeerYAgregar('historial_estado'),
  ],
)
