import { redirect, useRouteLoaderData } from 'react-router'

/** Cuenta del personal con la sesión iniciada, como la devuelve GET /api/auth/yo. */
export interface CurrentAccount {
  id: number
  nombreCompleto: string
  /** Los empleados pueden no tener correo: entran con su teléfono (JOS-73). */
  correo: string | null
  telefono: string
  rol: 'admin' | 'empleado'
  estadoCuenta: 'pendiente' | 'aprobada'
  /** Entró con una contraseña temporal y debe cambiarla antes de seguir (ADR 0006). */
  debeCambiarContrasena: boolean
}

/** Pantalla obligatoria de cambio de la contraseña temporal. */
export const CHANGE_PASSWORD_PATH = '/cambiar-contrasena'

/** La cuenta de la sesión, o la redirección al login si la API responde 401. */
async function fetchAccount(): Promise<CurrentAccount> {
  const response = await fetch('/api/auth/yo')
  if (response.status === 401) throw redirect('/login')
  if (!response.ok) throw response

  return (await response.json()) as CurrentAccount
}

/**
 * Loader de las vistas que necesitan sesión: devuelve la cuenta actual o lleva
 * al login si la API responde 401. Con una contraseña temporal lleva a cambiarla,
 * porque la API rechaza todo lo demás. Es el loader de la ruta raíz del personal.
 */
export async function requireAccount(): Promise<CurrentAccount> {
  const account = await fetchAccount()
  if (account.debeCambiarContrasena) throw redirect(CHANGE_PASSWORD_PATH)
  return account
}

/**
 * Loader de la pantalla de cambio de contraseña: solo la ve quien entró con una
 * contraseña temporal. Sin sesión lleva al login y, sin contraseña temporal, al
 * dashboard.
 */
export async function requireTemporaryPassword(): Promise<CurrentAccount> {
  const account = await fetchAccount()
  if (!account.debeCambiarContrasena) throw redirect('/dashboard')
  return account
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
