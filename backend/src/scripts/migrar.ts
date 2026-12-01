// Aplica las migraciones pendientes: `npm run db:migrate`.
import { cargarConfig } from '../shared/config.ts'
import { aplicarMigraciones } from '../shared/db.ts'

/** Une el mensaje del error con sus causas, p. ej. «Failed query … ← connect ECONNREFUSED». */
function describir(error: unknown): string {
  const partes: string[] = []
  let actual: unknown = error
  while (actual instanceof Error) {
    const codigo = 'code' in actual && typeof actual.code === 'string' ? actual.code : ''
    partes.push(actual.message.split('\n')[0] || codigo || actual.name)
    actual = actual.cause
  }
  return partes.length > 0 ? partes.join(' ← ') : String(error)
}

try {
  const { DATABASE_URL } = cargarConfig()
  await aplicarMigraciones(DATABASE_URL)
  console.log('Migraciones aplicadas.')
} catch (error) {
  console.error(`No se pudieron aplicar las migraciones: ${describir(error)}`)
  process.exit(1)
}
