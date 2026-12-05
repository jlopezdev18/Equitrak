import { useLoaderData } from 'react-router'
import type { requireAccount } from '../auth/session.ts'

/**
 * Destino provisional después de iniciar sesión. JOS-39 lo sustituye por el
 * layout de la aplicación y JOS-59, por el dashboard del personal.
 */
export default function DashboardPage() {
  const { nombreCompleto, correo } = useLoaderData<typeof requireAccount>()

  return (
    <main>
      <title>Panel — Equitrak</title>
      <h1>Panel de Equitrak</h1>
      <p>
        Sesión iniciada como {nombreCompleto} ({correo}).
      </p>
    </main>
  )
}
