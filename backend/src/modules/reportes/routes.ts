import { consultaPorMesesSchema, consultaUtilizacionSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { requiereRol, requiereSesion } from '../auth/index.ts'
import { reporteIngresos, reporteMantenimiento, reporteVencidos } from './operacion.ts'
import { reporteUtilizacion } from './utilizacion.ts'

/** Rutas de /api/reportes: solo para el admin (403 para un empleado). */
export function crearRutasReportes(db: Db) {
  const rutas = Router()
  rutas.use(requiereSesion(db), requiereRol('admin'))

  rutas.get('/utilizacion', async (req, res) => {
    res.json(await reporteUtilizacion(db, validar(consultaUtilizacionSchema, req.query)))
  })

  rutas.get('/ingresos', async (req, res) => {
    res.json(await reporteIngresos(db, validar(consultaPorMesesSchema, req.query)))
  })

  rutas.get('/vencidos', async (_req, res) => {
    res.json(await reporteVencidos(db))
  })

  rutas.get('/mantenimiento', async (req, res) => {
    res.json(await reporteMantenimiento(db, validar(consultaPorMesesSchema, req.query)))
  })

  return rutas
}
