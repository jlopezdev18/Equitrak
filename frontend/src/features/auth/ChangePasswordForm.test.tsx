import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'
import {
  account,
  dashboardHeading,
  mockApi,
  noSession,
  requestsTo,
  type MockResponse,
} from '../../test/api.ts'

/** Cuenta que entró con una contraseña temporal generada por un admin (ADR 0006). */
const temporaryAccount = { ...account, debeCambiarContrasena: true }

const withTemporaryPassword: MockResponse = { status: 200, body: temporaryAccount }

function renderAt(path: string) {
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router }
}

/** Abre /cambiar-contrasena con la sesión de la contraseña temporal. */
async function openChangePassword(responses: Record<string, MockResponse | MockResponse[]> = {}) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': withTemporaryPassword, ...responses })
  const app = renderAt('/cambiar-contrasena')
  await screen.findByRole('form', { name: 'Cambiar contraseña' })
  return { ...app, fetchSpy }
}

function newPasswordField() {
  return screen.getByLabelText('Nueva contraseña')
}

function confirmationField() {
  return screen.getByLabelText('Confirmar contraseña')
}

async function submitChange(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  confirmation = password,
) {
  if (password) await user.type(newPasswordField(), password)
  if (confirmation) await user.type(confirmationField(), confirmation)
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
}

describe('Cambio obligatorio de la contraseña temporal', () => {
  it('UI-24: al iniciar sesión con una contraseña temporal va a la pantalla de cambio', async () => {
    mockApi({
      'POST /api/auth/login': withTemporaryPassword,
      'GET /api/auth/yo': [noSession, withTemporaryPassword],
    })
    const { user, router } = renderAt('/login')
    await user.type(await screen.findByLabelText('Correo o teléfono'), 'ana@gmail.com')
    await user.type(screen.getByLabelText('Contraseña', { exact: true }), 'Kp7mXq3rTz9w')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('form', { name: 'Cambiar contraseña' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/cambiar-contrasena')
    expect(screen.getByText(/Ana López, su contraseña es temporal/)).toBeInTheDocument()
    expect(newPasswordField()).toHaveAttribute('type', 'password')
    expect(newPasswordField()).toHaveAttribute('autocomplete', 'new-password')
    expect(confirmationField()).toHaveAttribute('type', 'password')
    expect(newPasswordField()).toHaveFocus()
    await waitFor(() => expect(document.title).toBe('Cambiar contraseña — Equitrak'))
  })

  it.each(['/dashboard', '/personal', '/login'])(
    'UI-25: con una contraseña temporal, %s lleva a la pantalla de cambio',
    async (path) => {
      mockApi({ 'GET /api/auth/yo': withTemporaryPassword })
      const { router } = renderAt(path)

      expect(await screen.findByRole('form', { name: 'Cambiar contraseña' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/cambiar-contrasena')
    },
  )

  it.each<[string, MockResponse, string]>([
    ['sin sesión', noSession, '/login'],
    ['con una contraseña normal', { status: 200, body: account }, '/dashboard'],
  ])('UI-26: %s, /cambiar-contrasena lleva a %s', async (_caso, yo, destination) => {
    mockApi({ 'GET /api/auth/yo': yo })
    const { router } = renderAt('/cambiar-contrasena')

    await waitFor(() => expect(router.state.location.pathname).toBe(destination))
    expect(screen.queryByRole('form', { name: 'Cambiar contraseña' })).not.toBeInTheDocument()
  })

  it.each([
    ['', '', 'Nueva contraseña', 'Por favor, ingrese su contraseña.'],
    ['1234567', '1234567', 'Nueva contraseña', 'La contraseña debe tener al menos 8 caracteres.'],
    ['nueva1234', '', 'Confirmar contraseña', 'Por favor, confirme su contraseña.'],
    [
      'nueva1234',
      'nueva12345',
      'Confirmar contraseña',
      'Las contraseñas no coinciden. Por favor, verifíquelas.',
    ],
  ])(
    'UI-27: valida %j / %j sin enviar nada a la API',
    async (password, confirmation, label, message) => {
      const { user, fetchSpy } = await openChangePassword()

      await submitChange(user, password, confirmation)

      const field = screen.getByLabelText(label)
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveAccessibleDescription(message)
      expect(field).toHaveFocus()
      expect(screen.getByRole('status')).toHaveTextContent(message)
      expect(requestsTo(fetchSpy, '/api/auth/contrasena')).toEqual([])
    },
  )

  it('UI-28: cambia la contraseña en la API y pasa al dashboard', async () => {
    const { user, router, fetchSpy } = await openChangePassword({
      'GET /api/auth/yo': [withTemporaryPassword, { status: 200, body: account }],
      'POST /api/auth/contrasena': { status: 200, body: account },
    })

    await submitChange(user, ' nueva1234 ')

    expect(
      await screen.findByRole('heading', { level: 1, name: dashboardHeading }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
    const [init] = requestsTo(fetchSpy, '/api/auth/contrasena')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({
      password: ' nueva1234 ',
      passwordConfirm: ' nueva1234 ',
    })
  })

  it('UI-29: muestra junto al campo el error de la API si repite la contraseña temporal', async () => {
    const { user, router } = await openChangePassword({
      'POST /api/auth/contrasena': {
        status: 400,
        body: {
          error: {
            codigo: 'CONTRASENA_REPETIDA',
            mensaje: 'Revise los campos marcados.',
            campos: { password: 'La contraseña nueva debe ser distinta de la temporal.' },
          },
        },
      },
    })

    await submitChange(user, 'Kp7mXq3rTz9w')

    await waitFor(() => expect(newPasswordField()).toHaveAttribute('aria-invalid', 'true'))
    expect(newPasswordField()).toHaveAccessibleDescription(
      'La contraseña nueva debe ser distinta de la temporal.',
    )
    expect(router.state.location.pathname).toBe('/cambiar-contrasena')
  })

  it('UI-29: sin conexión avisa, se queda en la pantalla y conserva lo escrito', async () => {
    const { user, router } = await openChangePassword({ 'POST /api/auth/contrasena': 'offline' })

    await submitChange(user, 'nueva1234')

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(/No se pudo conectar con el servidor/),
    )
    expect(router.state.location.pathname).toBe('/cambiar-contrasena')
    expect(newPasswordField()).toHaveValue('nueva1234')
  })

  it('UI-29: si la sesión ya no existe, vuelve al login', async () => {
    const { user, router } = await openChangePassword({
      'GET /api/auth/yo': [withTemporaryPassword, noSession],
      'POST /api/auth/contrasena': noSession,
    })

    await submitChange(user, 'nueva1234')

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('UI-30: «Cerrar sesión» cierra la sesión en la API y vuelve al login', async () => {
    const { user, router, fetchSpy } = await openChangePassword({
      'GET /api/auth/yo': [withTemporaryPassword, noSession],
      'POST /api/auth/logout': { status: 204 },
    })

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(screen.getByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' })
  })

  it('UI-30: si no se puede cerrar la sesión, lo avisa y se queda en la pantalla', async () => {
    const { user, router } = await openChangePassword({ 'POST /api/auth/logout': 'offline' })

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo cerrar la sesión/)
    expect(router.state.location.pathname).toBe('/cambiar-contrasena')
  })
})
