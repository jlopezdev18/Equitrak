// Crea el primer admin con las variables ADMIN_*: `npm run seed:admin`.
// Se puede repetir sin duplicarlo.
import { ejecutarTarea } from '../shared/arranque.ts'
import { sembrarAdmin } from './primer-admin.ts'

process.exit(await ejecutarTarea(sembrarAdmin, { fallo: 'No se pudo crear el admin' }))
