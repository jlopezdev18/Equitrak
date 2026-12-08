// Punto de entrada de la función de Vercel (ADR 0014). esbuild lo empaqueta en
// .vercel/output/functions/api.func/index.mjs; en local se usa server.ts.
import { attachDatabasePool } from '@vercel/functions'
import { crearApp } from './app.ts'
import { crearEnviadorMensajes } from './modules/notificaciones/index.ts'
import { cargarConfig } from './shared/config.ts'
import { crearDb } from './shared/db.ts'

const config = cargarConfig()
const db = crearDb(config.DATABASE_URL)

// Libera las conexiones inactivas antes de que Vercel suspenda la función.
attachDatabasePool(db.$client)

export default crearApp({
  db,
  cookieSegura: config.NODE_ENV === 'production',
  claveTareas: config.TAREAS_CLAVE,
  enviadorMensajes: crearEnviadorMensajes(config),
})
