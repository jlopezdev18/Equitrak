import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from './routes.tsx'
import { account, dashboardHeading, mockApi, noSession, requestsTo } from './test/api.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

type TestUser = ReturnType<typeof userEvent.setup>

interface RegistrationInput {
  name: string
  email: string
  phone: string
  password: string
  confirmation: string
  terms: boolean
}

async function renderApp(path = '/login') {
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('form')
  return { user, router }
}

/** Abre el dashboard; la prueba debe simular antes GET /api/auth/yo. */
async function renderDashboard() {
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: ['/dashboard'] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: dashboardHeading })
  return { user, router }
}

async function openRegistration() {
  const app = await renderApp()
  await app.user.click(screen.getByRole('link', { name: 'Regístrese aquí' }))
  return app
}

async function fillRegistration(user: TestUser, overrides: Partial<RegistrationInput> = {}) {
  const values: RegistrationInput = {
    name: 'Ana López',
    email: 'ana@gmail.com',
    phone: '9999-0000',
    password: 'prueba123',
    confirmation: 'prueba123',
    terms: true,
    ...overrides,
  }
  for (const [key, label] of [
    ['name', 'Nombre y apellido'],
    ['email', 'Correo electrónico'],
    ['phone', 'Teléfono de contacto'],
    ['password', 'Contraseña'],
    ['confirmation', 'Confirmar contraseña'],
  ] as const) {
    if (values[key]) await user.type(screen.getByLabelText(label, { exact: true }), values[key])
  }
  if (values.terms) await user.click(screen.getByRole('checkbox', { name: /Acepto/ }))
}

async function submitRegistration(user: TestUser) {
  await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
}

/** Sustituye fetch por una respuesta JSON de POST /api/auth/registro. */
function respondToRegistration(status: number, body: unknown) {
  return mockApi({ 'POST /api/auth/registro': { status, body } })
}

async function submitLogin(
  user: TestUser,
  { remember = false, identifier = 'ana@gmail.com' } = {},
) {
  await user.type(screen.getByLabelText('Correo o teléfono'), identifier)
  await user.type(screen.getByLabelText('Contraseña', { exact: true }), ' clave123 ')
  if (remember) await user.click(screen.getByRole('checkbox', { name: 'Recordarme' }))
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
}

const invalidCredentials = {
  status: 401,
  body: {
    error: {
      codigo: 'CREDENCIALES_INVALIDAS',
      mensaje: 'Correo electrónico, teléfono o contraseña incorrectos.',
    },
  },
}

async function expectStatus(message: RegExp) {
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(message))
}

describe('Rutas de autenticación', () => {
  it.each(['/'])('redirige %s a /login', async (path) => {
    const { router } = await renderApp(path)
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.getByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('mantiene la vista de registro al abrir o recargar /registro', async () => {
    await renderApp('/registro')
    expect(screen.getByRole('form', { name: 'Crear cuenta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre y apellido')).not.toHaveFocus()
  })

  it('vuelve a login con el historial y enfoca el primer campo', async () => {
    const { router } = await openRegistration()
    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.getByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo o teléfono')).toHaveFocus()
  })

  it.each([
    ['/login', 'Iniciar sesión — Equitrak'],
    ['/registro', 'Crear cuenta — Equitrak'],
  ])('pone el título de %s', async (path, title) => {
    await renderApp(path)
    await waitFor(() => expect(document.title).toBe(title))
  })
})

describe('UI de autenticación', () => {
  it('UI-01: muestra login con el enlace inferior y los controles iniciales', async () => {
    await renderApp('/')
    expect(screen.getByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    const identifier = screen.getByLabelText('Correo o teléfono')
    expect(identifier).toHaveAttribute('type', 'text')
    expect(identifier).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveAttribute('type', 'password')
    expect(screen.getByRole('checkbox', { name: 'Recordarme' })).not.toBeChecked()
    expect(screen.getByRole('link', { name: 'Regístrese aquí' })).toHaveAttribute(
      'href',
      '/registro',
    )
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).not.toBeInTheDocument()
  })

  it('UI-02: muestra los cinco campos de registro en el orden definido', async () => {
    await openRegistration()
    const fields = screen.getAllByRole<HTMLInputElement>('textbox')
    expect(fields.map((field) => field.labels?.[0]?.textContent)).toEqual([
      'Nombre y apellido',
      'Correo electrónico',
      'Teléfono de contacto',
    ])
    const form = screen.getByRole('form', { name: 'Crear cuenta' })
    expect(
      [...form.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])')].map(
        (field) => field.labels?.[0]?.textContent,
      ),
    ).toEqual([
      'Nombre y apellido',
      'Correo electrónico',
      'Teléfono de contacto',
      'Contraseña',
      'Confirmar contraseña',
    ])
    expect(screen.queryByLabelText(/empresa/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('checkbox', { name: /Acepto/ })).not.toBeChecked()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })

  it('UI-03: navega por los enlaces inferiores, limpia errores y enfoca el primer campo', async () => {
    const { user, router } = await renderApp()
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    await user.click(screen.getByRole('link', { name: 'Regístrese aquí' }))
    expect(router.state.location.pathname).toBe('/registro')
    expect(screen.getByLabelText('Nombre y apellido')).toHaveFocus()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.queryByRole('form', { name: 'Iniciar sesión' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Inicie sesión aquí' }))
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.getByLabelText('Correo o teléfono')).toHaveFocus()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it.each([
    ['login', 'Contraseña', 'Mostrar contraseña', 'Ocultar contraseña'],
    ['registro', 'Contraseña', 'Mostrar contraseña', 'Ocultar contraseña'],
    [
      'registro',
      'Confirmar contraseña',
      'Mostrar confirmación de contraseña',
      'Ocultar confirmación de contraseña',
    ],
  ])(
    'UI-04: alterna la visibilidad de %s / %s sin perder el valor',
    async (view, label, show, hide) => {
      const { user } = view === 'registro' ? await openRegistration() : await renderApp()
      const field = screen.getByLabelText(label, { exact: true })
      await user.type(field, 'clave123')
      await user.click(screen.getByRole('button', { name: show }))
      expect(field).toHaveAttribute('type', 'text')
      expect(field).toHaveValue('clave123')
      expect(screen.getByRole('button', { name: hide })).toHaveAttribute('aria-pressed', 'true')
      if (view === 'registro') {
        const other = label === 'Contraseña' ? 'Confirmar contraseña' : 'Contraseña'
        expect(screen.getByLabelText(other, { exact: true })).toHaveAttribute('type', 'password')
      }
      await user.click(screen.getByRole('button', { name: hide }))
      expect(field).toHaveAttribute('type', 'password')
      expect(screen.getByRole('button', { name: show })).toHaveAttribute('aria-pressed', 'false')
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    },
  )

  it('UI-05: permite recorrer y enviar login con teclado y enfoca el primer error', async () => {
    mockApi({ 'POST /api/auth/login': invalidCredentials })
    const { user } = await renderApp()
    await user.tab()
    const identifier = screen.getByLabelText('Correo o teléfono')
    expect(identifier).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(identifier).toHaveFocus()
    expect(identifier).toHaveAttribute('aria-invalid', 'true')
    expect(identifier).toHaveAccessibleDescription(
      'Por favor, ingrese su correo electrónico o teléfono.',
    )
    await user.type(identifier, 'ana@gmail.com')
    await user.tab()
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveFocus()
    await user.keyboard('clave123{Enter}')
    await expectStatus(/incorrectos/)
  })

  it.each([
    ['name', '', 'Nombre y apellido'],
    ['name', '   ', 'Nombre y apellido'],
    ['email', '', 'Correo electrónico'],
    ['phone', '', 'Teléfono de contacto'],
    ['phone', '   ', 'Teléfono de contacto'],
    ['password', '', 'Contraseña'],
    ['confirmation', '', 'Confirmar contraseña'],
  ])('UI-06: valida el campo obligatorio %s con valor %j', async (key, value, label) => {
    const { user } = await openRegistration()
    await fillRegistration(user, { [key]: value })
    await submitRegistration(user)
    expect(screen.getByLabelText(label, { exact: true })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(label, { exact: true })).toHaveFocus()
    expect(screen.getByRole('status')).not.toHaveTextContent(/validado/)
  })

  it.each([
    ['login', 'Correo o teléfono', 'ana@gmail'],
    ['registro', 'Correo electrónico', 'correo-invalido'],
  ])('UI-07: rechaza correo inválido en %s', async (view, label, value) => {
    const { user } = view === 'registro' ? await openRegistration() : await renderApp()
    await user.type(screen.getByLabelText(label), value)
    if (view === 'registro')
      await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana López')
    await user.click(
      screen.getByRole('button', { name: view === 'registro' ? 'Crear cuenta' : 'Iniciar sesión' }),
    )
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(/correo electrónico válido/)
  })

  it.each(['correo-invalido', '123456'])(
    'UI-31: rechaza en el login lo que no es correo ni teléfono: %j',
    async (value) => {
      const { user } = await renderApp()
      await user.type(screen.getByLabelText('Correo o teléfono'), value)
      await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
      expect(screen.getByLabelText('Correo o teléfono')).toHaveAccessibleDescription(
        'Por favor, ingrese un correo electrónico o un teléfono válido.',
      )
    },
  )

  it.each([
    ['1234567', false],
    ['12345678', true],
    [' 123456 ', true],
  ] as const)('UI-08: valida la longitud de contraseña preservando %j', async (password, valid) => {
    respondToRegistration(201, {})
    const { user } = await openRegistration()
    await fillRegistration(user, { password, confirmation: password })
    await submitRegistration(user)
    const field = screen.getByLabelText('Contraseña', { exact: true })
    expect(field).toHaveValue(password)
    if (valid) await expectStatus(/pendiente de aprobación/)
    else {
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByRole('status')).toHaveTextContent(/al menos 8 caracteres/)
    }
  })

  it.each([
    [{ confirmation: 'diferente123' }, /contraseñas no coinciden/],
    [{ terms: false }, /aceptar los Términos/],
  ] as const)(
    'UI-09: rechaza confirmación o aceptación incorrecta: %j',
    async (overrides, message) => {
      const { user } = await openRegistration()
      await fillRegistration(user, overrides)
      await submitRegistration(user)
      expect(screen.getByRole('status')).toHaveTextContent(message)
      if ('terms' in overrides && overrides.terms === false)
        expect(screen.getByRole('checkbox', { name: /Acepto/ })).toHaveFocus()
    },
  )

  it('UI-09: con varios errores, anuncia y enfoca la confirmación antes que los términos', async () => {
    const { user } = await openRegistration()
    await fillRegistration(user, { confirmation: 'diferente123', terms: false })
    await submitRegistration(user)
    expect(screen.getByRole('status')).toHaveTextContent(/contraseñas no coinciden/)
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveFocus()
    expect(screen.getByRole('checkbox', { name: /Acepto/ })).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([
    ['', 'clave123', 'Correo o teléfono'],
    ['ana@gmail.com', '', 'Contraseña'],
  ])('UI-10: exige correo y contraseña en login (%s / %s)', async (identifier, password, label) => {
    const { user } = await renderApp()
    if (identifier) await user.type(screen.getByLabelText('Correo o teléfono'), identifier)
    if (password) await user.type(screen.getByLabelText('Contraseña', { exact: true }), password)
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(screen.getByLabelText(label, { exact: true })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(label, { exact: true })).toHaveFocus()
  })

  it.each([
    ['', false],
    ['123456', false],
    [' 1234567 ', true],
  ] as const)('UI-11: valida el teléfono %j', async (phone, valid) => {
    respondToRegistration(201, {})
    const { user } = await openRegistration()
    await fillRegistration(user, { phone })
    await submitRegistration(user)
    if (valid) await expectStatus(/pendiente de aprobación/)
    else
      expect(screen.getByLabelText('Teléfono de contacto')).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([false, true])(
    'UI-12: envía el login a la API con Recordarme=%s y navega al dashboard',
    async (remember) => {
      const fetchSpy = mockApi({
        'POST /api/auth/login': { status: 200, body: account },
        // Sin sesión al abrir el login; con sesión al cargar el dashboard.
        'GET /api/auth/yo': [noSession, { status: 200, body: account }],
      })
      const { user, router } = await renderApp()
      await submitLogin(user, { remember })
      expect(
        await screen.findByRole('heading', { level: 1, name: dashboardHeading }),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cuenta de Ana López' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/dashboard')
      const [init] = requestsTo(fetchSpy, '/api/auth/login')
      expect(JSON.parse(String(init?.body))).toEqual({
        identifier: 'ana@gmail.com',
        password: ' clave123 ',
        remember,
      })
    },
  )

  it('UI-32: inicia sesión con el teléfono tal como se escribió', async () => {
    const fetchSpy = mockApi({
      'POST /api/auth/login': { status: 200, body: account },
      'GET /api/auth/yo': [noSession, { status: 200, body: account }],
    })
    const { user, router } = await renderApp()
    await submitLogin(user, { identifier: '+504 9999-0000' })
    await screen.findByRole('heading', { level: 1, name: dashboardHeading })
    expect(router.state.location.pathname).toBe('/dashboard')
    const [init] = requestsTo(fetchSpy, '/api/auth/login')
    expect(JSON.parse(String(init?.body))).toMatchObject({ identifier: '+504 9999-0000' })
  })

  it.each([
    [
      'credenciales incorrectas (401)',
      invalidCredentials,
      /Correo electrónico, teléfono o contraseña incorrectos/,
    ],
    [
      'una cuenta pendiente (403)',
      {
        status: 403,
        body: {
          error: {
            codigo: 'CUENTA_PENDIENTE',
            mensaje:
              'Su cuenta está pendiente de aprobación. Un administrador debe aprobarla antes de que pueda iniciar sesión.',
          },
        },
      },
      /pendiente de aprobación/,
    ],
  ] as const)(
    'UI-20: avisa de %s y permanece en el login con los datos',
    async (_case, response, message) => {
      mockApi({ 'POST /api/auth/login': response })
      const { user, router } = await renderApp()
      await submitLogin(user)
      await expectStatus(message)
      expect(router.state.location.pathname).toBe('/login')
      expect(screen.getByLabelText('Correo o teléfono')).toHaveValue('ana@gmail.com')
      expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveValue(' clave123 ')
    },
  )

  it('UI-20: avisa si no hay conexión al iniciar sesión', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const { user, router } = await renderApp()
    await submitLogin(user)
    await expectStatus(/No se pudo conectar con el servidor/)
    expect(router.state.location.pathname).toBe('/login')
  })

  it.each(['/login', '/registro'])('UI-23: con sesión, %s redirige al dashboard', async (path) => {
    mockApi({ 'GET /api/auth/yo': { status: 200, body: account } })
    const router = createMemoryRouter(routes, { initialEntries: [path] })
    render(<RouterProvider router={router} />)
    expect(
      await screen.findByRole('heading', { level: 1, name: dashboardHeading }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('UI-23: sin conexión, /login se muestra igualmente', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const { router } = await renderApp('/login')
    expect(router.state.location.pathname).toBe('/login')
  })

  it('UI-21: el dashboard sin sesión redirige al login', async () => {
    mockApi({ 'GET /api/auth/yo': { status: 401, body: {} } })
    const { router } = await renderApp('/dashboard')
    expect(router.state.location.pathname).toBe('/login')
  })

  it('UI-22: cierra la sesión en la API y vuelve al login', async () => {
    const fetchSpy = mockApi({
      // Con sesión en el dashboard; sin ella al volver al login.
      'GET /api/auth/yo': [{ status: 200, body: account }, noSession],
      'POST /api/auth/logout': { status: 204 },
    })
    const { user, router } = await renderDashboard()
    await user.click(screen.getByRole('button', { name: 'Cuenta de Ana López' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(screen.getByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' })
  })

  it('UI-22: avisa si no hay conexión al cerrar sesión y permanece en el dashboard', async () => {
    mockApi({
      'GET /api/auth/yo': { status: 200, body: account },
      'POST /api/auth/logout': 'offline',
    })
    const { user, router } = await renderDashboard()
    await user.click(screen.getByRole('button', { name: 'Cuenta de Ana López' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    // El layout tiene además la región de los avisos: se busca el mensaje.
    expect(await screen.findByText(/No se pudo cerrar la sesión/)).toHaveAttribute('role', 'status')
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('UI-13: envía el registro a la API y avisa que la cuenta queda pendiente', async () => {
    const fetchSpy = respondToRegistration(201, { id: 1, estadoCuenta: 'pendiente' })
    const { user, router } = await openRegistration()
    await fillRegistration(user)
    await submitRegistration(user)
    await expectStatus(/cuenta quedó pendiente de aprobación/)
    const requests = requestsTo(fetchSpy, '/api/auth/registro')
    expect(requests).toHaveLength(1)
    const [init] = requests
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'Ana López',
      email: 'ana@gmail.com',
      phone: '9999-0000',
      password: 'prueba123',
      passwordConfirm: 'prueba123',
      terms: true,
    })
    expect(screen.getByRole('form', { name: 'Crear cuenta' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/registro')
  })

  it('UI-17: muestra junto al correo el error de un correo ya registrado', async () => {
    respondToRegistration(409, {
      error: {
        codigo: 'CORREO_REGISTRADO',
        mensaje: 'Revise los campos marcados.',
        campos: { email: 'Ya existe una cuenta con este correo electrónico.' },
      },
    })
    const { user } = await openRegistration()
    await fillRegistration(user)
    await submitRegistration(user)
    const email = screen.getByLabelText('Correo electrónico')
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(email).toHaveAccessibleDescription('Ya existe una cuenta con este correo electrónico.')
    expect(screen.getByRole('status')).not.toHaveTextContent(/pendiente de aprobación/)
  })

  it('UI-18: muestra cada error de validación del servidor junto a su campo', async () => {
    respondToRegistration(400, {
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: {
          name: 'Por favor, ingrese su nombre y apellido.',
          phone: 'Por favor, ingrese un número de teléfono válido.',
        },
      },
    })
    const { user } = await openRegistration()
    await fillRegistration(user)
    await submitRegistration(user)
    const name = screen.getByLabelText('Nombre y apellido')
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(name).toHaveAccessibleDescription('Por favor, ingrese su nombre y apellido.')
    expect(screen.getByLabelText('Teléfono de contacto')).toHaveAccessibleDescription(
      'Por favor, ingrese un número de teléfono válido.',
    )
    expect(screen.getByLabelText('Correo electrónico')).not.toHaveAttribute('aria-invalid')
  })

  it.each([
    [
      'la API responde 500',
      () =>
        respondToRegistration(500, {
          error: { codigo: 'INTERNO', mensaje: 'Ocurrió un error inesperado.' },
        }),
      /Ocurrió un error inesperado/,
    ],
    [
      'no hay conexión',
      () => vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch')),
      /No se pudo conectar con el servidor/,
    ],
  ] as const)(
    'UI-19: avisa del error y conserva los datos si %s',
    async (_case, respond, message) => {
      respond()
      const { user } = await openRegistration()
      await fillRegistration(user)
      await submitRegistration(user)
      await expectStatus(message)
      expect(screen.getByRole('form', { name: 'Crear cuenta' })).toBeInTheDocument()
      expect(screen.getByLabelText('Correo electrónico')).toHaveValue('ana@gmail.com')
    },
  )

  it.each(['login', 'registro'])('UI-14: limpia el feedback al editar %s', async (view) => {
    const { user } = view === 'registro' ? await openRegistration() : await renderApp()
    await user.click(
      screen.getByRole('button', { name: view === 'registro' ? 'Crear cuenta' : 'Iniciar sesión' }),
    )
    const field = screen.getByLabelText(
      view === 'registro' ? 'Nombre y apellido' : 'Correo o teléfono',
    )
    expect(field).toHaveAttribute('aria-invalid', 'true')
    await user.type(field, 'a')
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('UI-14: limpia el aviso de la API al editar después de enviar', async () => {
    mockApi({ 'POST /api/auth/login': invalidCredentials })
    const { user } = await renderApp()
    await submitLogin(user)
    await expectStatus(/incorrectos/)
    await user.type(screen.getByLabelText('Correo o teléfono'), 'x')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('UI-15: permite cambiar Recordarme sin alterar los campos', async () => {
    const { user } = await renderApp()
    await user.type(screen.getByLabelText('Correo o teléfono'), 'ana@gmail.com')
    await user.type(screen.getByLabelText('Contraseña', { exact: true }), 'clave123')
    const remember = screen.getByRole('checkbox', { name: 'Recordarme' })
    expect(remember).not.toBeChecked()
    await user.click(remember)
    expect(remember).toBeChecked()
    await user.click(remember)
    expect(remember).not.toBeChecked()
    expect(screen.getByLabelText('Correo o teléfono')).toHaveValue('ana@gmail.com')
    expect(screen.getByLabelText('Contraseña', { exact: true })).toHaveValue('clave123')
  })

  it.each([
    [
      'login',
      'button',
      '¿Olvidó su contraseña?',
      /^Comuníquese con un administrador para que le genere una contraseña temporal\.$/,
    ],
    ['registro', 'link', 'Términos del servicio', /Vista previa.*Términos/],
    ['registro', 'link', 'Política de privacidad', /Vista previa.*Política/],
  ])('UI-16: muestra el aviso de %s / %s / %s', async (view, role, name, message) => {
    const { user } = view === 'registro' ? await openRegistration() : await renderApp()
    await user.click(screen.getByRole(role, { name }))
    expect(screen.getByRole('status')).toHaveTextContent(message)
    expect(
      screen.getByRole('form', { name: view === 'registro' ? 'Crear cuenta' : 'Iniciar sesión' }),
    ).toBeInTheDocument()
  })
})
