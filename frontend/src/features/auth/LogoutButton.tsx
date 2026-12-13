import { useFetcher } from 'react-router'
import type { logoutAction } from './actions.ts'

/** Cierra la sesión con la action `/logout` y avisa si no se pudo. */
export default function LogoutButton() {
  const logout = useFetcher<typeof logoutAction>()
  const error = logout.data instanceof Response ? undefined : logout.data?.message

  return (
    <logout.Form className="logout" method="post" action="/logout">
      <button type="submit" disabled={logout.state !== 'idle'}>
        <svg className="logout-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
          <path d="M10 8l-4 4 4 4" />
          <path d="M6 12h10" />
        </svg>
        Cerrar sesión
      </button>
      <p className="logout-error" role="status">
        {error}
      </p>
    </logout.Form>
  )
}
