import { crearApp } from './app.ts'
import { crearEnviadorMensajes } from './modules/notificaciones/index.ts'
import { ejecutarTarea } from './shared/arranque.ts'
import type { Config } from './shared/config.ts'
import { crearDb } from './shared/db.ts'

/** Atiende peticiones hasta que el servidor se cierra; falla si no puede escuchar. */
function servir(config: Config): Promise<void> {
  const db = crearDb(config.DATABASE_URL)
  const app = crearApp({
    db,
    cookieSegura: config.NODE_ENV === 'production',
    claveTareas: config.TAREAS_CLAVE,
    enviadorMensajes: crearEnviadorMensajes(config),
  })

  return new Promise((resolve, reject) => {
    const servidor = app.listen(config.PORT, () => {
      // El puerto se toma del servidor, no de la configuración: así nada que venga
      // de las variables de entorno llega a los logs.
      const direccion = servidor.address()
      if (direccion && typeof direccion === 'object') {
        console.log(`Equitrak API escuchando en http://localhost:${direccion.port}`)
      }
    })
    servidor.on('error', reject)
    servidor.on('close', resolve)
  })
}

process.exit(await ejecutarTarea(servir, { fallo: 'No se pudo iniciar el servidor' }))
