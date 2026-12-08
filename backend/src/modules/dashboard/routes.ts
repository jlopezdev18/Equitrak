import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { requiereSesion } from '../auth/index.ts'
import { verDashboard } from './service.ts'

/** Rutas de /api/dashboard: la primera pantalla de cualquier miembro del personal con sesión. */
export function crearRutasDashboard(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db))

  rutas.get('/', async (_req, res) => {
    res.json(await verDashboard(db))
  })

  return rutas
}
