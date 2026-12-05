import { Outlet } from 'react-router'
import { useCurrentAccount } from '../auth/session.ts'

/**
 * Muestra las rutas hijas solo al admin. La API aplica la misma regla con
 * requiereRol: este aviso evita que un empleado vea una vista que no puede usar.
 */
export default function RequireAdmin() {
  const { rol } = useCurrentAccount()
  if (rol === 'admin') return <Outlet />

  return (
    <>
      <title>Acceso denegado — Equitrak</title>
      <h1>Acceso denegado</h1>
      <p>Esta sección es solo para administradores.</p>
    </>
  )
}
