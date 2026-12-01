import { Router } from 'express'
import { obtenerSalud } from './service.ts'

export const rutasSalud = Router()

rutasSalud.get('/', (_req, res) => {
  res.json(obtenerSalud())
})
