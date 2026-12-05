import { crearApp } from './app.ts'
import { cargarConfig, type Config } from './shared/config.ts'
import { crearDb } from './shared/db.ts'

let config: Config
try {
  config = cargarConfig()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

const db = crearDb(config.DATABASE_URL)

const cookieSegura = config.NODE_ENV === 'production'

const servidor = crearApp({ db, cookieSegura }).listen(config.PORT, () => {
  // El puerto se toma del servidor, no de la configuración: así nada que venga
  // de las variables de entorno llega a los logs.
  const direccion = servidor.address()
  if (direccion && typeof direccion === 'object') {
    console.log(`Equitrak API escuchando en http://localhost:${direccion.port}`)
  }
})
