import { useFetcher } from 'react-router'
import type { logoutAction } from '../actions.ts'

interface SignOutLinkProps {
  prompt: string
}

/**
 * «Cerrar sesión» con el estilo de los enlaces inferiores de las plantillas. Usa
 * la action `/logout`, como el botón de la cabecera, y avisa si no se pudo.
 */
export default function SignOutLink({ prompt }: SignOutLinkProps) {
  const logout = useFetcher<typeof logoutAction>()
  const error = logout.data instanceof Response ? undefined : logout.data?.message

  return (
    <>
      <p className="auth-switch">
        {prompt}{' '}
        <button
          className="switch-link"
          type="button"
          disabled={logout.state !== 'idle'}
          onClick={() => void logout.submit(null, { method: 'post', action: '/logout' })}
        >
          Cerrar sesión
        </button>
      </p>
      {error ? (
        <p className="message show sign-out-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
