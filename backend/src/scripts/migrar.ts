// Aplica las migraciones pendientes: `npm run db:migrate`.
import { ejecutarTarea } from '../shared/arranque.ts'
import type { Config } from '../shared/config.ts'
import { aplicarMigraciones } from '../shared/db.ts'

async function migrar({ DATABASE_URL }: Config): Promise<void> {
  await aplicarMigraciones(DATABASE_URL)
  console.log('Migraciones aplicadas.')
}

process.exit(await ejecutarTarea(migrar, { fallo: 'No se pudieron aplicar las migraciones' }))
