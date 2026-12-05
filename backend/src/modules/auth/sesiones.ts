// Sesiones guardadas en PostgreSQL (ADR 0006). El navegador recibe solo el token
// en una cookie httpOnly; la tabla guarda su SHA-256, así que una copia de la base
// no sirve para suplantar a nadie.
import { createHash, randomBytes } from 'node:crypto'
import type { CookieOptions } from 'express'

export const NOMBRE_COOKIE = 'equitrak_sesion'

const unDia = 24 * 60 * 60 * 1000

/** «Recordarme» marcado: la cookie y la sesión duran 30 días. */
const duracionRecordada = 30 * unDia

/**
 * Sin «Recordarme» la cookie dura hasta cerrar el navegador. El servidor no sabe
 * cuándo ocurre, así que la sesión caduca igualmente al cabo de un día.
 */
const duracionSinRecordar = unDia

/** Token aleatorio de 32 bytes en base64url: 43 caracteres válidos en una cookie. */
export function generarToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Identificador de la sesión en la tabla: el SHA-256 del token de la cookie. */
export function hashDelToken(token: string): Buffer {
  return createHash('sha256').update(token).digest()
}

/** Token de la cookie de sesión en la cabecera Cookie, o undefined si no viene. */
export function leerToken(cabeceraCookie: string | undefined): string | undefined {
  for (const cookie of cabeceraCookie?.split(';') ?? []) {
    const [nombre, valor] = cookie.trim().split('=', 2)
    if (nombre === NOMBRE_COOKIE && valor) return valor
  }
  return undefined
}

export function calcularExpiracion(recordarme: boolean, ahora = new Date()): Date {
  const duracion = recordarme ? duracionRecordada : duracionSinRecordar
  return new Date(ahora.getTime() + duracion)
}

/**
 * Opciones de la cookie. `Secure` solo se activa en producción para poder probar
 * en http://localhost; sin «Recordarme» no lleva Max-Age y el navegador la borra
 * al cerrarse.
 */
export function opcionesCookie(recordarme: boolean, segura: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: segura,
    path: '/',
    ...(recordarme && { maxAge: duracionRecordada }),
  }
}
