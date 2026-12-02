import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { obtenerSalud } from './service.ts'

export function crearRutasSalud(db: Db) {
  const rutas = Router()

  rutas.get('/', async (_req, res) => {
    res.json(await obtenerSalud(db))
  })

  return rutas
}
