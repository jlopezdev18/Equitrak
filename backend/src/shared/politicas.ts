// Políticas RLS comunes (ADR 0015). Con una política para cada operación
// permitida, la que falta (UPDATE o DELETE) no afecta ninguna fila.
//
// Se aplican a la API, que usa el rol equitrak_api (sin BYPASSRLS). Las
// migraciones y los scripts usan el rol dueño de las tablas, que se las salta.
import { sql } from 'drizzle-orm'
import { pgPolicy } from 'drizzle-orm/pg-core'

/** Permite leer y añadir filas, pero no editarlas ni borrarlas. */
export function soloLeerYAgregar(tabla: string) {
  return [
    pgPolicy(`${tabla}_select`, { for: 'select', to: 'public', using: sql`true` }),
    pgPolicy(`${tabla}_insert`, { for: 'insert', to: 'public', withCheck: sql`true` }),
  ]
}

/** Permite además editar filas, pero no borrarlas. */
export function sinBorrar(tabla: string) {
  return [
    ...soloLeerYAgregar(tabla),
    pgPolicy(`${tabla}_update`, {
      for: 'update',
      to: 'public',
      using: sql`true`,
      withCheck: sql`true`,
    }),
  ]
}
