// Tablas del módulo auth (docs/arquitectura/base-de-datos.md).
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { bytea, creadoEn } from '../../shared/columnas.ts'

export const rol = pgEnum('rol', ['admin', 'empleado'])

export const estadoCuenta = pgEnum('estado_cuenta', ['pendiente', 'aprobada'])

export const personal = pgTable(
  'personal',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nombreCompleto: text().notNull(),
    correo: text().notNull().unique(),
    telefono: text().notNull(),
    rol: rol().notNull().default('empleado'),
    estadoCuenta: estadoCuenta().notNull().default('pendiente'),
    activo: boolean().notNull().default(true),
    hashContrasena: text().notNull(),
    debeCambiarContrasena: boolean().notNull().default(false),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    // El correo se compara sin distinguir mayúsculas ni espacios externos.
    check('personal_correo_normalizado', sql`${tabla.correo} = lower(btrim(${tabla.correo}))`),
  ],
)

export const sesiones = pgTable(
  'sesiones',
  {
    // SHA-256 del token de la cookie; el token no se guarda.
    id: bytea().primaryKey(),
    personalId: integer()
      .notNull()
      .references(() => personal.id, { onDelete: 'restrict' }),
    expiraEn: timestamp({ withTimezone: true }).notNull(),
    recordarme: boolean().notNull(),
    creadoEn: creadoEn(),
  },
  (tabla) => [index('sesiones_personal_id_idx').on(tabla.personalId)],
)
