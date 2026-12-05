import { loginSchema, registroSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { iniciarSesion, registrarCuenta } from './service.ts'
import { NOMBRE_COOKIE, opcionesCookie } from './sesiones.ts'

export interface OpcionesAuth {
  /** Marca la cookie de sesión como `Secure`: solo en producción (ADR 0006). */
  cookieSegura: boolean
}

export function crearRutasAuth(db: Db, { cookieSegura }: OpcionesAuth) {
  const rutas = Router()

  rutas.post('/registro', async (req, res) => {
    const datos = validar(registroSchema, req.body)
    res.status(201).json(await registrarCuenta(db, datos))
  })

  rutas.post('/login', async (req, res) => {
    const datos = validar(loginSchema, req.body)
    const { cuenta, token, recordarme } = await iniciarSesion(db, datos)
    res.cookie(NOMBRE_COOKIE, token, opcionesCookie(recordarme, cookieSegura)).json(cuenta)
  })

  return rutas
}
