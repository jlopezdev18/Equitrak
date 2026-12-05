import { redirect } from 'react-router'

/** Cuenta del personal con la sesión iniciada, como la devuelve GET /api/auth/yo. */
export interface CurrentAccount {
  id: number
  nombreCompleto: string
  correo: string
  telefono: string
  rol: 'admin' | 'empleado'
  estadoCuenta: 'pendiente' | 'aprobada'
}

/**
 * Loader de las vistas que necesitan sesión: devuelve la cuenta actual o lleva
 * al login si la API responde 401. JOS-39 lo extiende con los roles.
 */
export async function requireAccount(): Promise<CurrentAccount> {
  const response = await fetch('/api/auth/yo')
  if (response.status === 401) throw redirect('/login')
  if (!response.ok) throw response

  return (await response.json()) as CurrentAccount
}
