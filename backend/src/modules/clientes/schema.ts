// Tablas del módulo clientes (docs/arquitectura/base-de-datos.md).
import { sql } from 'drizzle-orm'
import { boolean, check, integer, pgEnum, pgTable, text } from 'drizzle-orm/pg-core'
import { creadoEn } from '../../shared/columnas.ts'

export const tipoCliente = pgEnum('tipo_cliente', ['persona', 'empresa'])

export const clientes = pgTable(
  'clientes',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nombre: text().notNull(),
    tipo: tipoCliente().notNull(),
    documento: text().notNull().unique(),
    telefono: text().notNull(),
    direccion: text().notNull(),
    activo: boolean().notNull().default(true),
    creadoEn: creadoEn(),
  },
  (tabla) => [
    // Formato E.164, el que acepta Twilio para enviar por WhatsApp (ADR 0017).
    check('clientes_telefono_e164', sql`${tabla.telefono} ~ '^\\+[1-9][0-9]{7,14}$'`),
  ],
)
