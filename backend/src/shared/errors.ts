import type { ErrorApi } from '@equitrak/shared'
import type { ErrorRequestHandler, RequestHandler } from 'express'
import type { z } from 'zod'

type Campos = NonNullable<ErrorApi['error']['campos']>

/**
 * Une el mensaje de un error con sus causas, para los scripts y la preparación de
 * las pruebas. Ejemplo: «Failed query … ← connect ECONNREFUSED».
 */
export function describirCausas(error: unknown): string {
  const partes: string[] = []
  let actual: unknown = error
  while (actual instanceof Error) {
    const codigo = 'code' in actual && typeof actual.code === 'string' ? actual.code : ''
    partes.push(actual.message.split('\n')[0] || codigo || actual.name)
    actual = actual.cause
  }
  return partes.length > 0 ? partes.join(' ← ') : String(error)
}

/** Error esperado de la aplicación. El manejador lo convierte en la respuesta común. */
export class ErrorApp extends Error {
  readonly status: number
  readonly codigo: string
  readonly campos?: Campos

  constructor(status: number, codigo: string, mensaje: string, campos?: Campos) {
    super(mensaje)
    this.name = 'ErrorApp'
    this.status = status
    this.codigo = codigo
    this.campos = campos
  }
}

/** Valida los datos con un esquema Zod o lanza un ErrorApp 400 con un mensaje por campo. */
export function validar<T>(schema: z.ZodType<T>, datos: unknown): T {
  const resultado = schema.safeParse(datos)

  if (!resultado.success) {
    const campos: Campos = {}
    for (const issue of resultado.error.issues) {
      const campo = issue.path.join('.') || 'datos'
      campos[campo] ??= issue.message
    }
    throw new ErrorApp(400, 'VALIDACION', 'Revise los campos marcados.', campos)
  }

  return resultado.data
}

/** Errores 4xx de Express o body-parser, como un JSON mal formado. */
function esErrorDeSolicitud(error: unknown): error is { status: number } {
  if (typeof error !== 'object' || error === null || !('status' in error)) return false
  const { status } = error
  return typeof status === 'number' && status >= 400 && status < 500
}

function aRespuesta(error: unknown): { status: number; cuerpo: ErrorApi } {
  if (error instanceof ErrorApp) {
    const { codigo, message: mensaje, campos } = error
    return {
      status: error.status,
      cuerpo: { error: { codigo, mensaje, ...(campos && { campos }) } },
    }
  }

  if (esErrorDeSolicitud(error)) {
    return {
      status: error.status,
      cuerpo: { error: { codigo: 'SOLICITUD_INVALIDA', mensaje: 'La solicitud no es válida.' } },
    }
  }

  console.error(error)
  return {
    status: 500,
    cuerpo: { error: { codigo: 'INTERNO', mensaje: 'Ocurrió un error inesperado.' } },
  }
}

/** Última ruta de la API: lo que ningún módulo atendió es un 404 con el formato común. */
export const rutaNoEncontrada: RequestHandler = (_req, _res, next) => {
  next(new ErrorApp(404, 'NO_ENCONTRADO', 'El recurso solicitado no existe.'))
}

/** Convierte cualquier error en el formato común `{ error: { codigo, mensaje, campos? } }`. */
export const manejadorErrores: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, cuerpo } = aRespuesta(error)
  res.status(status).json(cuerpo)
}
