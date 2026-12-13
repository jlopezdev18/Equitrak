// Carga los datos de demostración en la base de DATABASE_URL: `npm run seed:demo`.
// Se puede repetir sin duplicar datos. Con DEMO_TELEFONO, los clientes que reciben
// mensajes usan ese número (docs/datos-demo.md).
import { cargarConfig } from '../shared/config.ts'
import { crearDb } from '../shared/db.ts'
import { describirCausas } from '../shared/errors.ts'
import { cargarDemo } from './datos-demo.ts'

try {
  const db = crearDb(cargarConfig().DATABASE_URL)
  try {
    const telefonoVerificado = process.env.DEMO_TELEFONO?.trim() || undefined
    const cargados = await cargarDemo(db, { telefonoVerificado })
    console.log('Datos de demostración cargados. Filas nuevas por tabla:')
    console.table(cargados)
  } finally {
    await db.$client.end()
  }
} catch (error) {
  console.error(`No se pudieron cargar los datos de demostración: ${describirCausas(error)}`)
  process.exitCode = 1
}
