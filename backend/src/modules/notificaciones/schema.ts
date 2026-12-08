// Tablas del módulo notificaciones (docs/arquitectura/base-de-datos.md).
// Importa las tablas de otros módulos solo para sus llaves foráneas (ADR 0015);
// nunca las consulta (ADR 0001).
import { integer, pgEnum, pgTable, unique } from 'drizzle-orm/pg-core'
import { creadoEn } from '../../shared/columnas.ts'
import { lineasAlquiler } from '../alquileres/schema.ts'

export const tipoNotificacion = pgEnum('tipo_notificacion', ['recordatorio', 'aviso_vencimiento'])

/**
 * Un mensaje enviado por línea y tipo (ADR 0017): la tarea registra la fila antes de
 * enviar, y si Twilio falla la borra para reintentar. creado_en es el envío.
 */
export const notificacionesEnviadas = pgTable(
  'notificaciones_enviadas',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    lineaAlquilerId: integer()
      .notNull()
      .references(() => lineasAlquiler.id, { onDelete: 'restrict' }),
    tipo: tipoNotificacion().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    unique('notificaciones_enviadas_linea_tipo_unique').on(tabla.lineaAlquilerId, tabla.tipo),
  ],
)
