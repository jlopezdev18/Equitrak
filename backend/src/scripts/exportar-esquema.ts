// Exporta el esquema real de la base a docs/db-export.json: `npm run db:exportar`.
// Usa la base de DATABASE_URL; para la entrega, la de producción en Neon.
import { writeFile } from 'node:fs/promises'
import { cargarConfig } from '../shared/config.ts'
import { crearDb } from '../shared/db.ts'
import { describirCausas } from '../shared/errors.ts'
import { exportarEsquema, resumirEsquema } from './esquema-exportado.ts'

const destino = new URL('../../../docs/db-export.json', import.meta.url)

try {
  const db = crearDb(cargarConfig().DATABASE_URL)
  try {
    const esquema = await exportarEsquema(db)
    await writeFile(destino, `${JSON.stringify(esquema, null, 2)}\n`)
    console.log(`Esquema exportado a docs/db-export.json (${esquema.generado_at}).`)
    console.table(resumirEsquema(esquema))
  } finally {
    await db.$client.end()
  }
} catch (error) {
  console.error(`No se pudo exportar el esquema: ${describirCausas(error)}`)
  process.exitCode = 1
}
