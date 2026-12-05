import { loginSchema, registroSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { cuentaActual, requiereSesion } from './middleware.ts'
import { cerrarSesion, iniciarSesion, registrarCuenta } from './service.ts'
import { leerToken, NOMBRE_COOKIE, opcionesCookie } from './sesiones.ts'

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

  rutas.post('/logout', async (req, res) => {
    await cerrarSesion(db, leerToken(req.headers.cookie))
    res.clearCookie(NOMBRE_COOKIE, opcionesCookie(false, cookieSegura)).status(204).end()
  })

  rutas.get('/yo', requiereSesion(db), (_req, res) => {
    res.json(cuentaActual(res))
  })

  return rutas
}
