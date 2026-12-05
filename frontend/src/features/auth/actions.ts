import { errorApiSchema } from '@equitrak/shared'
import type { ActionFunctionArgs } from 'react-router'
import type { AuthActionResult, PreviewFeedback } from './types.ts'

const unexpectedError = 'Ocurrió un error inesperado. Inténtelo de nuevo.'
const connectionError =
  'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.'

/** Convierte una respuesta de error de la API (ADR 0011) en el aviso y los errores por campo. */
async function toErrorResult(response: Response): Promise<AuthActionResult> {
  const body = errorApiSchema.safeParse(await response.json().catch(() => null))
  if (!body.success) return { type: 'error', message: unexpectedError }

  const { mensaje, campos } = body.data.error
  return { type: 'error', message: mensaje, ...(campos && { fieldErrors: campos }) }
}

// El login solo confirma la validación local. JOS-37 lo cambia por la API.
export function loginAction(): PreviewFeedback {
  return { type: 'success', message: 'Vista previa: formulario de inicio de sesión validado.' }
}

/** Crea una cuenta pendiente (ADR 0006) con los valores ya validados del formulario. */
export async function registerAction({ request }: ActionFunctionArgs): Promise<AuthActionResult> {
  const values: unknown = await request.json()
  let response: Response
  try {
    response = await fetch('/api/auth/registro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
  } catch {
    return { type: 'error', message: connectionError }
  }
  if (!response.ok) return toErrorResult(response)

  return {
    type: 'success',
    message:
      'Su cuenta quedó pendiente de aprobación. Un administrador debe aprobarla antes de que pueda iniciar sesión.',
  }
}
