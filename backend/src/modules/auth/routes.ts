import { registroSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { registrarCuenta } from './service.ts'

export function crearRutasAuth(db: Db) {
  const rutas = Router()

  rutas.post('/registro', async (req, res) => {
    const datos = validar(registroSchema, req.body)
    res.status(201).json(await registrarCuenta(db, datos))
  })

  return rutas
}
