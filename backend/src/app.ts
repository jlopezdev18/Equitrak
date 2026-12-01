import express from 'express'
import { rutasSalud } from './modules/salud/index.ts'
import { manejadorErrores } from './shared/errors.ts'

export function crearApp() {
  const app = express()

  const api = express.Router()
  api.use(express.json())
  api.use('/salud', rutasSalud)

  app.use('/api', api)
  app.use(manejadorErrores)

  return app
}
