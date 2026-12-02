// Se ejecuta una vez antes de toda la suite: migra la base de pruebas.
import { aplicarMigraciones } from '../shared/db.ts'
import { describirCausas } from '../shared/errors.ts'
import { urlBaseDePruebas } from './base-de-pruebas.ts'

export default async function prepararSuite(): Promise<void> {
  try {
    await aplicarMigraciones(urlBaseDePruebas())
  } catch (error) {
    throw new Error(
      `No se pudo preparar la base de pruebas: ${describirCausas(error)}. ` +
        'En local, inicia PostgreSQL con `npm run db:up`.',
    )
  }
}
