import { redirect, useRouteLoaderData } from 'react-router'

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
 * al login si la API responde 401. Es el loader de la ruta raíz del personal.
 */
export async function requireAccount(): Promise<CurrentAccount> {
  const response = await fetch('/api/auth/yo')
  if (response.status === 401) throw redirect('/login')
  if (!response.ok) throw response

  return (await response.json()) as CurrentAccount
}

/** Id de la ruta raíz del personal, cuyo loader es requireAccount. */
export const ROOT_ROUTE_ID = 'raiz'

/** Cuenta de la sesión que cargó la ruta raíz. Solo vale dentro de esa ruta. */
export function useCurrentAccount(): CurrentAccount {
  const account = useRouteLoaderData<typeof requireAccount>(ROOT_ROUTE_ID)
  if (!account) throw new Error('useCurrentAccount debe usarse dentro de la ruta raíz.')
  return account
}

/**
 * Loader del login y el registro: con una sesión vigente lleva al dashboard. Si
 * no hay sesión o la API no responde, muestra el formulario.
 */
export async function redirectIfSignedIn(): Promise<null> {
  const response = await fetch('/api/auth/yo').catch(() => null)
  if (response?.ok) throw redirect('/dashboard')
  return null
}
