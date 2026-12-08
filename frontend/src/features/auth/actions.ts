import { errorApiSchema } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'
import { CHANGE_PASSWORD_PATH } from './session.ts'
import type { AuthActionResult } from './types.ts'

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

/**
 * Envía a la API los valores ya validados del formulario. Devuelve la respuesta,
 * o el aviso de conexión si la petición no llegó al servidor.
 */
async function postFormValues(url: string, request: Request): Promise<Response | AuthActionResult> {
  const values: unknown = await request.json()
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
  } catch {
    return { type: 'error', message: connectionError }
  }
}

/**
 * Inicia sesión (ADR 0006): la API guarda la cookie y la vista pasa al dashboard,
 * o a cambiar la contraseña si se entró con una temporal.
 */
export async function loginAction({ request }: ActionFunctionArgs) {
  const response = await postFormValues('/api/auth/login', request)
  if (!(response instanceof Response)) return response
  if (!response.ok) return toErrorResult(response)

  const account: unknown = await response.json().catch(() => null)
  const mustChange =
    typeof account === 'object' &&
    account !== null &&
    'debeCambiarContrasena' in account &&
    account.debeCambiarContrasena === true
  return redirect(mustChange ? CHANGE_PASSWORD_PATH : '/dashboard')
}

/**
 * Cambia la contraseña temporal por la nueva y pasa al dashboard. Si la sesión ya
 * no existe, vuelve al login.
 */
export async function changePasswordAction({ request }: ActionFunctionArgs) {
  const response = await postFormValues('/api/auth/contrasena', request)
  if (!(response instanceof Response)) return response
  if (response.status === 401) return redirect('/login')
  if (!response.ok) return toErrorResult(response)

  return redirect('/dashboard')
}

/** Crea una cuenta pendiente (ADR 0006) con los valores ya validados del formulario. */
export async function registerAction({ request }: ActionFunctionArgs): Promise<AuthActionResult> {
  const response = await postFormValues('/api/auth/registro', request)
  if (!(response instanceof Response)) return response
  if (!response.ok) return toErrorResult(response)

  return {
    type: 'success',
    message:
      'Su cuenta quedó pendiente de aprobación. Un administrador debe aprobarla antes de que pueda iniciar sesión.',
  }
}

const logoutError = 'No se pudo cerrar la sesión. Revise su conexión e inténtelo de nuevo.'

/**
 * Cierra la sesión en la API, que borra la sesión y la cookie, y vuelve al login.
 * Si la API no responde, la sesión sigue abierta y se avisa en la vista actual.
 */
export async function logoutAction(): Promise<AuthActionResult | Response> {
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    if (response.ok) return redirect('/login')
  } catch {
    // Sin conexión: se avisa igual que con una respuesta de error.
  }
  return { type: 'error', message: logoutError }
}
