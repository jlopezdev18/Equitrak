// Aplica las migraciones pendientes: `npm run db:migrate`.
import { cargarConfig } from '../shared/config.ts'
import { aplicarMigraciones } from '../shared/db.ts'
import { describirCausas } from '../shared/errors.ts'

try {
  const { DATABASE_URL } = cargarConfig()
  await aplicarMigraciones(DATABASE_URL)
  console.log('Migraciones aplicadas.')
} catch (error) {
  console.error(`No se pudieron aplicar las migraciones: ${describirCausas(error)}`)
  process.exit(1)
}
