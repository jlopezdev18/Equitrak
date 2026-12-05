import { loginSchema, registroSchema } from '@equitrak/shared'
import { Router } from 'express'
import type { Db } from '../../shared/db.ts'
import { validar } from '../../shared/errors.ts'
import { cuentaDeLaSesion, iniciarSesion, registrarCuenta } from './service.ts'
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

  rutas.get('/yo', async (req, res) => {
    res.json(await cuentaDeLaSesion(db, leerToken(req.headers.cookie)))
  })

  return rutas
}
