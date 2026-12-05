import express from 'express'
import { crearRutasAuth } from './modules/auth/index.ts'
import { crearRutasSalud } from './modules/salud/index.ts'
import type { Db } from './shared/db.ts'
import { manejadorErrores, rutaNoEncontrada } from './shared/errors.ts'

/** Lo que la aplicación recibe desde fuera: server.ts en producción, los ayudantes en las pruebas. */
export interface Dependencias {
  db: Db
}

/** Único punto donde se ensamblan los módulos y se les pasa la conexión. */
export function crearApp({ db }: Dependencias) {
  const app = express()

  const api = express.Router()
  api.use(express.json())
  api.use('/auth', crearRutasAuth(db))
  api.use('/salud', crearRutasSalud(db))
  api.use(rutaNoEncontrada)

  app.use('/api', api)
  app.use(manejadorErrores)

  return app
}
