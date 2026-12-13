import {
  errorApiSchema,
  type ContrasenaTemporalGenerada,
  type DatosNuevoEmpleado,
  type MiembroPersonal,
  type PaginaPersonal,
  type Rol,
} from '@equitrak/shared'
import { redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from 'react-router'

/**
 * Lo que la vista envía a la action: la acción sobre un miembro y su id, o el
 * empleado nuevo. Una acción nueva añade aquí su `intent`.
 */
export type PersonalSubmission =
  | {
      intent: 'aprobar' | 'rechazar' | 'desactivar' | 'reactivar' | 'contrasenaTemporal'
      id: number
    }
  | { intent: 'cambiarRol'; id: number; rol: Rol }
  | { intent: 'crearEmpleado'; empleado: DatosNuevoEmpleado }

/** Contraseña temporal recién generada, que la vista muestra una sola vez. */
export interface TemporaryPassword {
  memberName: string
  password: string
}

/** Resultado de la action: el aviso que muestra la vista. */
export interface PersonalActionResult {
  type: 'success' | 'error'
  message: string
  temporaryPassword?: TemporaryPassword
  /** Errores de la API por campo del formulario, como un teléfono ya registrado. */
  fieldErrors?: Record<string, string>
}

const unexpectedError = 'Ocurrió un error inesperado. Inténtelo de nuevo.'
const connectionError =
  'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.'

/** Parámetros de la URL de la vista que se envían a la API, en este orden. */
const listParams = ['estado', 'pagina'] as const

/** Lleva al login si la sesión caducó o la borró un admin (ADR 0006). */
function redirectIfSignedOut(response: Response) {
  if (response.status === 401) throw redirect('/login')
}

/**
 * Loader de la vista: la página del personal con el filtro y la página de la URL.
 * Un error se lanza como respuesta para que lo muestre el ErrorBoundary.
 */
export async function personalLoader({ request }: LoaderFunctionArgs): Promise<PaginaPersonal> {
  const search = new URL(request.url).searchParams
  const query = new URLSearchParams()
  for (const name of listParams) {
    const value = search.get(name)?.trim()
    if (value) query.set(name, value)
  }

  const response = await fetch(`/api/personal${query.size > 0 ? `?${query}` : ''}`)
  redirectIfSignedOut(response)
  if (!response.ok) throw response
  return (await response.json()) as PaginaPersonal
}

/** Petición a la API que corresponde a cada acción. */
function requestFor(submission: PersonalSubmission): { url: string; init: RequestInit } {
  const json = (method: string, body: object) => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (submission.intent === 'crearEmpleado') {
    return { url: '/api/personal', init: json('POST', submission.empleado) }
  }
  const miembro = `/api/personal/${submission.id}`

  switch (submission.intent) {
    case 'aprobar':
    case 'rechazar':
      return { url: `${miembro}/aprobacion`, init: json('POST', { decision: submission.intent }) }
    case 'cambiarRol':
      return { url: miembro, init: json('PATCH', { rol: submission.rol }) }
    case 'desactivar':
      return { url: miembro, init: json('PATCH', { activo: false }) }
    case 'reactivar':
      return { url: miembro, init: json('PATCH', { activo: true }) }
    case 'contrasenaTemporal':
      return { url: `${miembro}/contrasena-temporal`, init: { method: 'POST' } }
  }
}

/** Aviso tras una acción correcta, con el miembro que devolvió la API. */
function successMessage(
  { intent }: PersonalSubmission,
  { nombreCompleto, rol }: MiembroPersonal,
): string {
  switch (intent) {
    case 'aprobar':
      return `Se aprobó la cuenta de ${nombreCompleto}. Ya puede iniciar sesión.`
    case 'rechazar':
      return `Se rechazó la cuenta de ${nombreCompleto}.`
    case 'cambiarRol':
      return `${nombreCompleto} ahora es ${rol}. Se cerraron sus sesiones y deberá iniciar sesión de nuevo.`
    case 'desactivar':
      return `Se desactivó a ${nombreCompleto} y se cerraron sus sesiones.`
    case 'reactivar':
      return `Se reactivó a ${nombreCompleto}.`
    case 'contrasenaTemporal':
      return `Se generó una contraseña temporal para ${nombreCompleto} y se cerraron sus sesiones.`
    case 'crearEmpleado':
      return `Se creó la cuenta de ${nombreCompleto}. Ya puede iniciar sesión con su teléfono.`
  }
}

/** El aviso de una respuesta de error de la API, con sus errores por campo (ADR 0011). */
async function errorResult(response: Response): Promise<PersonalActionResult> {
  const body = errorApiSchema.safeParse(await response.json().catch(() => null))
  if (!body.success) return { type: 'error', message: unexpectedError }
  const { mensaje, campos } = body.data.error
  return { type: 'error', message: mensaje, ...(campos && { fieldErrors: campos }) }
}

/**
 * Crea un empleado, o aprueba, rechaza, cambia el rol, desactiva o reactiva a un
 * miembro del personal, o le genera una contraseña temporal. Esta solo vive en el resultado de la
 * action: no se guarda en ningún otro sitio.
 */
export async function personalAction({
  request,
}: ActionFunctionArgs): Promise<PersonalActionResult> {
  const submission = (await request.json()) as PersonalSubmission
  const { url, init } = requestFor(submission)

  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    return { type: 'error', message: connectionError }
  }

  redirectIfSignedOut(response)
  if (!response.ok) return errorResult(response)

  if (submission.intent === 'contrasenaTemporal') {
    const { miembro, contrasenaTemporal } = (await response.json()) as ContrasenaTemporalGenerada
    return {
      type: 'success',
      message: successMessage(submission, miembro),
      temporaryPassword: { memberName: miembro.nombreCompleto, password: contrasenaTemporal },
    }
  }
  const miembro = (await response.json()) as MiembroPersonal
  return { type: 'success', message: successMessage(submission, miembro) }
}
