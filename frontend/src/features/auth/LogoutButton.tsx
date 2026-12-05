import { useFetcher } from 'react-router'
import type { logoutAction } from './actions.ts'

/** Cierra la sesión con la action `/logout` y avisa si no se pudo. */
export default function LogoutButton() {
  const logout = useFetcher<typeof logoutAction>()
  const error = logout.data instanceof Response ? undefined : logout.data?.message

  return (
    <logout.Form className="logout" method="post" action="/logout">
      <button type="submit" disabled={logout.state !== 'idle'}>
        Cerrar sesión
      </button>
      <p className="logout-error" role="status">
        {error}
      </p>
    </logout.Form>
  )
}
