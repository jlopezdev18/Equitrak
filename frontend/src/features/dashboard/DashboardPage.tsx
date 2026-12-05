import { useFetcher, useLoaderData } from 'react-router'
import type { logoutAction } from '../auth/actions.ts'
import type { requireAccount } from '../auth/session.ts'

/**
 * Destino provisional después de iniciar sesión. JOS-39 lo sustituye por el
 * layout de la aplicación y JOS-59, por el dashboard del personal.
 */
export default function DashboardPage() {
  const { nombreCompleto, correo } = useLoaderData<typeof requireAccount>()
  const logout = useFetcher<typeof logoutAction>()
  const logoutError = logout.data instanceof Response ? undefined : logout.data?.message

  return (
    <main>
      <title>Panel — Equitrak</title>
      <h1>Panel de Equitrak</h1>
      <p>
        Sesión iniciada como {nombreCompleto} ({correo}).
      </p>
      <logout.Form method="post" action="/logout">
        <button type="submit" disabled={logout.state !== 'idle'}>
          Cerrar sesión
        </button>
      </logout.Form>
      <p role="status">{logoutError}</p>
    </main>
  )
}
