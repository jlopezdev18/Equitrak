import { errorApiSchema, type Categoria, type DatosCategoria } from '@equitrak/shared'
import { redirect, type ActionFunctionArgs } from 'react-router'

/** Resultado de la action de categorías: la categoría guardada, o el aviso y los errores por campo. */
export type CategoriaActionResult =
  | { type: 'success'; categoria?: Categoria }
  | { type: 'error'; message: string; fieldErrors?: Record<string, string> }

/**
 * Lo que la vista envía a la action. El método dice la operación: POST crea,
 * PATCH renombra y DELETE elimina la categoría del id.
 */
export type CategoriaSubmission = Partial<DatosCategoria> & { id?: number }

const unexpectedError = 'Ocurrió un error inesperado. Inténtelo de nuevo.'
const connectionError =
  'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.'

/** Lleva al login si la sesión caducó; la ruta raíz ya lo hace al entrar. */
function redirectIfSignedOut(response: Response) {
  if (response.status === 401) throw redirect('/login')
}

/** Loader de la vista: todas las categorías con cuántos equipos agrupa cada una. */
export async function categoriasLoader(): Promise<Categoria[]> {
  const response = await fetch('/api/categorias')
  redirectIfSignedOut(response)
  if (!response.ok) throw response

  return (await response.json()) as Categoria[]
}

/** Convierte una respuesta de error de la API (ADR 0011) en el aviso y los errores por campo. */
async function toErrorResult(response: Response): Promise<CategoriaActionResult> {
  const body = errorApiSchema.safeParse(await response.json().catch(() => null))
  if (!body.success) return { type: 'error', message: unexpectedError }

  const { mensaje, campos } = body.data.error
  return { type: 'error', message: mensaje, ...(campos && { fieldErrors: campos }) }
}

/** Crea, renombra o elimina una categoría con los valores ya validados de la vista. */
export async function categoriasAction({
  request,
}: ActionFunctionArgs): Promise<CategoriaActionResult> {
  const method = request.method.toUpperCase()
  const { id, ...values } = (await request.json()) as CategoriaSubmission
  const url = id === undefined ? '/api/categorias' : `/api/categorias/${id}`

  let response: Response
  try {
    response = await fetch(url, {
      method,
      ...(method !== 'DELETE' && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    })
  } catch {
    return { type: 'error', message: connectionError }
  }

  redirectIfSignedOut(response)
  if (!response.ok) return toErrorResult(response)
  if (response.status === 204) return { type: 'success' }
  return { type: 'success', categoria: (await response.json()) as Categoria }
}
