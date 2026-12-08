import { rangoDeFechasSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../../shared/db.ts'
import { validar } from '../../../shared/errors.ts'
import { requiereSesion } from '../../auth/index.ts'
import { equiposDisponibles } from './service.ts'

/**
 * Rutas de alquileres bajo /api/equipos: los equipos libres en un rango de
 * fechas, para todo el personal con sesión. Se montan antes que las de catálogo,
 * que tomaría `disponibles` por un id, y exigen la sesión en la ruta, no con
 * `use`, para que las demás peticiones a /api/equipos no la comprueben dos veces.
 */
export function crearRutasDisponibilidad(db: Db) {
  const rutas = Router()

  rutas.get('/disponibles', requiereSesion(db), async (req, res) => {
    const rango = validar(rangoDeFechasSchema, req.query)
    res.json(await equiposDisponibles(db, rango))
  })

  return rutas
}
