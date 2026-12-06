import { errorApiSchema } from '@equitrak/shared'
import { redirect } from 'react-router'
import type { ClientActionResult } from './types.ts'

const unexpectedError = 'Ocurrió un error inesperado. Inténtelo de nuevo.'
export const connectionError =
  'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.'

/**
 * Datos de la API para un loader. Con la sesión caducada lleva al login; otro
 * error se lanza como respuesta para que lo muestre el ErrorBoundary.
 */
export async function loadJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (response.status === 401) throw redirect('/login')
  if (!response.ok) throw response
  return (await response.json()) as T
}

/** Convierte una respuesta de error de la API (ADR 0011) en el aviso y los errores por campo. */
async function toErrorResult(response: Response): Promise<ClientActionResult> {
  const body = errorApiSchema.safeParse(await response.json().catch(() => null))
  if (!body.success) return { type: 'error', message: unexpectedError }

  const { mensaje, campos } = body.data.error
  return { type: 'error', message: mensaje, ...(campos && { fieldErrors: campos }) }
}

/**
 * Envía datos a la API desde una action. Devuelve el cuerpo de la respuesta, o el
 * aviso de error si la API los rechaza o la petición no llega al servidor.
 */
export async function sendJson<T>(
  url: string,
  method: 'POST' | 'PUT',
  values: unknown,
): Promise<{ data: T } | { error: ClientActionResult }> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
  } catch {
    return { error: { type: 'error', message: connectionError } }
  }
  if (response.status === 401) throw redirect('/login')
  if (!response.ok) return { error: await toErrorResult(response) }
  return { data: (await response.json()) as T }
}
