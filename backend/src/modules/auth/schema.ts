// Tablas del módulo auth (docs/arquitectura/base-de-datos.md).
import { type SQL, sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { bytea, creadoEn } from '../../shared/columnas.ts'

export const rol = pgEnum('rol', ['admin', 'empleado'])

export const estadoCuenta = pgEnum('estado_cuenta', ['pendiente', 'aprobada'])

/**
 * Dígitos del teléfono sin el código de país de Honduras (504), para que
 * «9999-0000» y «+504 9999 0000» sean el mismo. La función `telefono_digitos`
 * se crea en la migración 0010: Drizzle no gestiona funciones.
 */
export function digitosDelTelefono(telefono: AnyPgColumn | string): SQL {
  return sql`telefono_digitos(${telefono})`
}

export const personal = pgTable(
  'personal',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nombreCompleto: text().notNull(),
    // Opcional para los empleados: no todos tienen correo.
    correo: text().unique(),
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
    // Un admin se registra con su correo; un empleado puede no tenerlo.
    check('personal_admin_con_correo', sql`${tabla.rol} <> 'admin' or ${tabla.correo} is not null`),
    // Con el teléfono también se inicia sesión: es único según sus dígitos.
    uniqueIndex('personal_telefono_unique').on(digitosDelTelefono(tabla.telefono)),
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
