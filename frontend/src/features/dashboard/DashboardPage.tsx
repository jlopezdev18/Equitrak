import { useCurrentAccount } from '../auth/session.ts'

/** Provisional hasta JOS-59, que muestra el dashboard del personal. */
export default function DashboardPage() {
  const { nombreCompleto, correo } = useCurrentAccount()

  return (
    <>
      <title>Dashboard — Equitrak</title>
      <h1>Dashboard</h1>
      <p>
        Sesión iniciada como {nombreCompleto} ({correo}).
      </p>
    </>
  )
}
