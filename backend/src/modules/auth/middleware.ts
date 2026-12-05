// Middleware de sesión que usan las rutas de todos los módulos (docs/arquitectura/c4.md).
import type { RequestHandler, Response } from 'express'
import type { Db } from '../../shared/db.ts'
import type { CuentaPersonal } from './repository.ts'
import { cuentaDeLaSesion } from './service.ts'
import { leerToken } from './sesiones.ts'

declare global {
  namespace Express {
    interface Locals {
      /** La cuenta de la sesión; la deja requiereSesion. */
      cuenta?: CuentaPersonal
    }
  }
}

/** Exige una sesión vigente (401 si no la hay) y deja su cuenta en `res.locals`. */
export function requiereSesion(db: Db): RequestHandler {
  return async (req, res, next) => {
    res.locals.cuenta = await cuentaDeLaSesion(db, leerToken(req.headers.cookie))
    next()
  }
}

/** La cuenta de la sesión. Solo vale en rutas protegidas con requiereSesion. */
export function cuentaActual(res: Response): CuentaPersonal {
  const { cuenta } = res.locals
  if (!cuenta) throw new Error('La ruta usa cuentaActual sin requiereSesion.')
  return cuenta
}
