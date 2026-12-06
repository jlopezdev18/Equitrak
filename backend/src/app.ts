import express from 'express'
import { crearRutasAuth, crearRutasPersonal } from './modules/auth/index.ts'
import { crearRutasCategorias } from './modules/catalogo/index.ts'
import { crearRutasClientes } from './modules/clientes/index.ts'
import { crearRutasSalud } from './modules/salud/index.ts'
import type { Db } from './shared/db.ts'
import { manejadorErrores, rutaNoEncontrada } from './shared/errors.ts'

/** Lo que la aplicación recibe desde fuera: server.ts en producción, los ayudantes en las pruebas. */
export interface Dependencias {
  db: Db
  /** Marca la cookie de sesión como `Secure`: solo en producción, para probar en http://localhost. */
  cookieSegura: boolean
}

/** Único punto donde se ensamblan los módulos y se les pasa la conexión. */
export function crearApp({ db, cookieSegura }: Dependencias) {
  const app = express()

  const api = express.Router()
  api.use(express.json())
  api.use('/auth', crearRutasAuth(db, { cookieSegura }))
  api.use('/categorias', crearRutasCategorias(db))
  api.use('/personal', crearRutasPersonal(db))
  api.use('/salud', crearRutasSalud(db))
  api.use('/clientes', crearRutasClientes(db))
  api.use(rutaNoEncontrada)

  app.use('/api', api)
  app.use(manejadorErrores)

  return app
}
