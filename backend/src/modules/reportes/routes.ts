import { consultaUtilizacionSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { requiereRol, requiereSesion } from '../auth/index.ts'
import { reporteUtilizacion } from './utilizacion.ts'

/** Rutas de /api/reportes: solo para el admin (403 para un empleado). */
export function crearRutasReportes(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db), requiereRol('admin'))

  rutas.get('/utilizacion', async (req, res) => {
    res.json(await reporteUtilizacion(db, validar(consultaUtilizacionSchema, req.query)))
  })

  return rutas
}
