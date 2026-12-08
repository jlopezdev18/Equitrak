import { createHash, timingSafeEqual } from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import type { EnviadorMensajes } from './enviador-mensajes.ts'
import { enviarRecordatorios } from './recordatorios.ts'

export interface OpcionesTareas {
  /** TAREAS_CLAVE. Sin ella, ninguna solicitud se acepta. */
  clave: string | undefined
  enviador: EnviadorMensajes
}

/** El esquema Bearer y la clave; el esquema no distingue mayúsculas (RFC 9110). */
const AUTORIZACION_BEARER = /^Bearer (.+)$/i

function claveNoValida(): ErrorApp {
  return new ErrorApp(401, 'NO_AUTENTICADO', 'La clave de la tarea no es válida.')
}

function resumen(texto: string): Buffer {
  return createHash('sha256').update(texto).digest()
}

/**
 * Exige `Authorization: Bearer <TAREAS_CLAVE>` (401 si falta o no coincide).
 * Compara los SHA-256 con timingSafeEqual: el tiempo no revela cuántos caracteres
 * coinciden ni la longitud de la clave.
 */
function requiereClave(clave: string | undefined): RequestHandler {
  return (req, _res, next) => {
    const recibida = AUTORIZACION_BEARER.exec(req.headers.authorization ?? '')?.[1]
    if (clave === undefined || recibida === undefined) throw claveNoValida()
    if (!timingSafeEqual(resumen(recibida), resumen(clave))) throw claveNoValida()
    next()
  }
}

/**
 * Tareas programadas (ADR 0017): las llama un workflow de GitHub Actions con la
 * clave secreta, no el personal, así que no usan la sesión.
 */
export function crearRutasTareas(db: Db, { clave, enviador }: OpcionesTareas) {
  const rutas = Router()
  rutas.use(requiereClave(clave))

  rutas.post('/recordatorios', async (_req, res) => {
    res.json(await enviarRecordatorios(db, enviador))
  })

  return rutas
}
