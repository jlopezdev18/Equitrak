import { createHash } from 'node:crypto'
import type { DatosLogin, DatosRegistro } from '@equitrak/shared'
import request, { type Response } from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../test/datos-de-prueba.ts'
import { cifrarContrasena, verificarContrasena } from './contrasenas.ts'
import { personal, sesiones } from './schema.ts'

const unDia = 24 * 60 * 60 * 1000

/** Cuenta aprobada de ana@gmail.com y el 9999-0000 con la contraseña «prueba123». */
async function crearCuentaAprobada(datos: Partial<typeof personal.$inferInsert> = {}) {
  return crearPersonal({
    correo: 'ana@gmail.com',
    telefono: '9999-0000',
    estadoCuenta: 'aprobada',
    hashContrasena: await cifrarContrasena('prueba123'),
    ...datos,
  })
}

function iniciarSesion(datos: Partial<DatosLogin> = {}, app = crearAppDePrueba()) {
  return request(app)
    .post('/api/auth/login')
    .send({ identifier: 'ana@gmail.com', password: 'prueba123', remember: false, ...datos })
}

/** La cabecera Set-Cookie de la sesión, o undefined si la respuesta no la envía. */
function cookieDeSesion(respuesta: Response): string | undefined {
  const cookies = respuesta.get('Set-Cookie') ?? []
  return cookies.find((cookie) => cookie.startsWith('equitrak_sesion='))
}

function tokenDe(cookie: string | undefined): string {
  return cookie?.split(';')[0].split('=')[1] ?? ''
}

function hashDe(token: string): Buffer {
  return createHash('sha256').update(token).digest()
}

/** Inicia sesión con la cuenta de crearCuentaAprobada y devuelve el token de la cookie. */
async function tokenDeSesion(): Promise<string> {
  return tokenDe(cookieDeSesion(await iniciarSesion()))
}

function consultarYo(token?: string) {
  const peticion = request(crearAppDePrueba()).get('/api/auth/yo')
  return token === undefined ? peticion : peticion.set('Cookie', `equitrak_sesion=${token}`)
}

const noAutenticado = {
  error: { codigo: 'NO_AUTENTICADO', mensaje: 'Inicie sesión para continuar.' },
}

function datosRegistro(datos: Partial<DatosRegistro> = {}): DatosRegistro {
  return {
    name: 'Ana López',
    email: 'ana@gmail.com',
    phone: '9999-0000',
    password: 'prueba123',
    passwordConfirm: 'prueba123',
    terms: true,
    ...datos,
  }
}

function registrar(datos: object) {
  return request(crearAppDePrueba()).post('/api/auth/registro').send(datos)
}

describe('POST /api/auth/registro', () => {
  it('responde 201 y crea una cuenta pendiente de admin', async () => {
    const respuesta = await registrar(datosRegistro())

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
      rol: 'admin',
      estadoCuenta: 'pendiente',
      debeCambiarContrasena: false,
    })
    const filas = await baseDePruebas().select().from(personal)
    expect(filas).toMatchObject([
      { id: respuesta.body.id, rol: 'admin', estadoCuenta: 'pendiente', activo: true },
    ])
  })

  it('guarda la contraseña cifrada con argon2id y no la devuelve', async () => {
    const respuesta = await registrar(
      datosRegistro({ password: ' clave123 ', passwordConfirm: ' clave123 ' }),
    )

    const [{ hashContrasena }] = await baseDePruebas().select().from(personal)
    expect(hashContrasena).toMatch(/^\$argon2id\$/)
    await expect(verificarContrasena(' clave123 ', hashContrasena)).resolves.toBe(true)
    expect(JSON.stringify(respuesta.body)).not.toContain('clave123')
    expect(respuesta.body).not.toHaveProperty('hashContrasena')
  })

  it('guarda el correo en minúsculas y sin espacios externos en ningún campo', async () => {
    const respuesta = await registrar(
      datosRegistro({ name: '  Ana López ', email: ' Ana@Gmail.com ', phone: ' 9999-0000 ' }),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
    })
  })

  it('responde 409 con el error en el campo de correo si ya está registrado', async () => {
    await registrar(datosRegistro({ email: 'ana@gmail.com' }))

    const respuesta = await registrar(datosRegistro({ email: ' ANA@gmail.com ' }))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CORREO_REGISTRADO',
        mensaje: 'Revise los campos marcados.',
        campos: { email: 'Ya existe una cuenta con este correo electrónico.' },
      },
    })
    expect(await baseDePruebas().select().from(personal)).toHaveLength(1)
  })

  it('responde 409 con el error en el campo de teléfono si ya está registrado, aunque se escriba distinto', async () => {
    await registrar(datosRegistro({ phone: '9999-0000' }))

    const respuesta = await registrar(
      datosRegistro({ email: 'otra@gmail.com', phone: '+504 9999 0000' }),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'TELEFONO_REGISTRADO',
        mensaje: 'Revise los campos marcados.',
        campos: { phone: 'Ya existe una cuenta con este teléfono.' },
      },
    })
    expect(await baseDePruebas().select().from(personal)).toHaveLength(1)
  })

  it('responde 400 con un mensaje por campo y no crea la cuenta si los datos no son válidos', async () => {
    const respuesta = await registrar(
      datosRegistro({ email: 'ana@', phone: '123', passwordConfirm: 'otra1234', terms: false }),
    )

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: {
          email: 'Por favor, ingrese un correo electrónico válido.',
          phone: 'Por favor, ingrese un número de teléfono válido.',
          passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
          terms:
            'Debe aceptar los Términos del servicio y la Política de privacidad para continuar.',
        },
      },
    })
    expect(await baseDePruebas().select().from(personal)).toEqual([])
  })

  it('responde 400 si falta el cuerpo de la petición', async () => {
    const respuesta = await request(crearAppDePrueba()).post('/api/auth/registro')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.codigo).toBe('VALIDACION')
  })
})

describe('POST /api/auth/login', () => {
  it('responde 200 con la cuenta y guarda la sesión con el hash del token de la cookie', async () => {
    const { id } = await crearCuentaAprobada()

    const respuesta = await iniciarSesion({ identifier: ' Ana@Gmail.com ' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      id,
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
      rol: 'empleado',
      estadoCuenta: 'aprobada',
      debeCambiarContrasena: false,
    })
    const token = tokenDe(cookieDeSesion(respuesta))
    expect(token).toMatch(/^[\w-]{43}$/)
    const filas = await baseDePruebas().select().from(sesiones)
    expect(filas).toMatchObject([{ id: hashDe(token), personalId: id }])
  })

  it('sin «Recordarme» la cookie dura hasta cerrar el navegador y la sesión, un día', async () => {
    await crearCuentaAprobada()

    const respuesta = await iniciarSesion({ remember: false })

    const cookie = cookieDeSesion(respuesta)
    expect(cookie).toMatch(/; Path=\/; HttpOnly; SameSite=Lax$/)
    expect(cookie).not.toMatch(/Max-Age|Expires|Secure/)
    const [sesion] = await baseDePruebas().select().from(sesiones)
    expect(sesion.recordarme).toBe(false)
    expect(sesion.expiraEn.getTime() - Date.now()).toBeCloseTo(unDia, -4)
  })

  it('con «Recordarme» la cookie y la sesión duran 30 días', async () => {
    await crearCuentaAprobada()

    const respuesta = await iniciarSesion({ remember: true })

    const cookie = cookieDeSesion(respuesta)
    expect(cookie).toContain('; Max-Age=2592000;')
    expect(cookie).toMatch(/; HttpOnly; SameSite=Lax$/)
    const [sesion] = await baseDePruebas().select().from(sesiones)
    expect(sesion.recordarme).toBe(true)
    expect(sesion.expiraEn.getTime() - Date.now()).toBeCloseTo(30 * unDia, -4)
  })

  it('marca la cookie como Secure cuando la app lo indica, como en producción', async () => {
    await crearCuentaAprobada()

    const respuesta = await iniciarSesion({}, crearAppDePrueba({ cookieSegura: true }))

    expect(cookieDeSesion(respuesta)).toMatch(/; HttpOnly; Secure; SameSite=Lax$/)
  })

  it.each(['9999-0000', '99990000', ' +504 9999 0000 ', '50499990000'])(
    'inicia sesión con el teléfono escrito como %j',
    async (identifier) => {
      const { id } = await crearCuentaAprobada()

      const respuesta = await iniciarSesion({ identifier })

      expect(respuesta.status).toBe(200)
      expect(respuesta.body).toMatchObject({ id })
      expect(cookieDeSesion(respuesta)).toBeDefined()
    },
  )

  it('un empleado sin correo inicia sesión con su teléfono', async () => {
    const { id } = await crearCuentaAprobada({ correo: null, telefono: '3333-4444' })

    const respuesta = await iniciarSesion({ identifier: '3333-4444' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, correo: null, rol: 'empleado' })
  })

  it('un admin también inicia sesión con su teléfono', async () => {
    const { id } = await crearCuentaAprobada({ rol: 'admin' })

    const respuesta = await iniciarSesion({ identifier: '9999-0000' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id, rol: 'admin' })
  })

  it.each([
    ['el correo no está registrado', { identifier: 'otra@gmail.com' }],
    ['el teléfono no está registrado', { identifier: '9999-1111' }],
    ['la contraseña del teléfono es incorrecta', { identifier: '9999-0000', password: 'otra1234' }],
    ['la contraseña es incorrecta', { password: 'otra1234' }],
    ['la contraseña difiere en espacios', { password: ' prueba123 ' }],
  ])(
    'responde 401 con un mensaje genérico y sin sesión si %s',
    async (_caso, datos: Partial<DatosLogin>) => {
      await crearCuentaAprobada()

      const respuesta = await iniciarSesion(datos)

      expect(respuesta.status).toBe(401)
      expect(respuesta.body).toEqual({
        error: {
          codigo: 'CREDENCIALES_INVALIDAS',
          mensaje: 'Correo electrónico, teléfono o contraseña incorrectos.',
        },
      })
      expect(cookieDeSesion(respuesta)).toBeUndefined()
      expect(await baseDePruebas().select().from(sesiones)).toEqual([])
    },
  )

  it.each([
    [
      'pendiente de aprobación',
      { estadoCuenta: 'pendiente' as const },
      'CUENTA_PENDIENTE',
      'Su cuenta está pendiente de aprobación. Un administrador debe aprobarla antes de que pueda iniciar sesión.',
    ],
    [
      'desactivada',
      { activo: false },
      'CUENTA_INACTIVA',
      'Su cuenta está desactivada. Comuníquese con un administrador.',
    ],
    [
      'pendiente y desactivada',
      { estadoCuenta: 'pendiente' as const, activo: false },
      'CUENTA_INACTIVA',
      'Su cuenta está desactivada. Comuníquese con un administrador.',
    ],
  ])(
    'responde 403 con un mensaje claro y sin sesión si la cuenta está %s',
    async (_caso, cuenta, codigo, mensaje) => {
      await crearCuentaAprobada(cuenta)

      const respuesta = await iniciarSesion()

      expect(respuesta.status).toBe(403)
      expect(respuesta.body).toEqual({ error: { codigo, mensaje } })
      expect(cookieDeSesion(respuesta)).toBeUndefined()
      expect(await baseDePruebas().select().from(sesiones)).toEqual([])
    },
  )

  it('con una contraseña temporal inicia sesión y avisa que debe cambiarla', async () => {
    await crearCuentaAprobada({ debeCambiarContrasena: true })

    const respuesta = await iniciarSesion()

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ debeCambiarContrasena: true })
    expect(cookieDeSesion(respuesta)).toBeDefined()
  })

  it('no revela el estado de la cuenta si la contraseña es incorrecta', async () => {
    await crearCuentaAprobada({ estadoCuenta: 'pendiente', activo: false })

    const respuesta = await iniciarSesion({ password: 'otra1234' })

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('CREDENCIALES_INVALIDAS')
  })

  it('responde 400 con un mensaje por campo y no crea la sesión si los datos no son válidos', async () => {
    const respuesta = await iniciarSesion({ identifier: 'ana@', password: '' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      identifier: 'Por favor, ingrese un correo electrónico válido.',
      password: 'Por favor, ingrese su contraseña.',
    })
    expect(cookieDeSesion(respuesta)).toBeUndefined()
  })
})

describe('GET /api/auth/yo', () => {
  it('responde 200 con la cuenta de la sesión actual', async () => {
    const { id } = await crearCuentaAprobada()
    const token = await tokenDeSesion()

    const respuesta = await consultarYo(token)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      id,
      nombreCompleto: 'Ana López',
      correo: 'ana@gmail.com',
      telefono: '9999-0000',
      rol: 'empleado',
      estadoCuenta: 'aprobada',
      debeCambiarContrasena: false,
    })
  })

  it('con una contraseña temporal responde 200 con la cuenta marcada', async () => {
    await crearCuentaAprobada({ debeCambiarContrasena: true })
    const token = await tokenDeSesion()

    const respuesta = await consultarYo(token)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ debeCambiarContrasena: true })
  })

  it('encuentra la cookie de sesión entre otras cookies', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()

    const respuesta = await request(crearAppDePrueba())
      .get('/api/auth/yo')
      .set('Cookie', `tema=oscuro; equitrak_sesion=${token}; idioma=es`)

    expect(respuesta.status).toBe(200)
  })

  it('responde 401 sin cookie de sesión', async () => {
    const respuesta = await consultarYo()

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
  })

  it('responde 401 si el token no corresponde a ninguna sesión', async () => {
    const respuesta = await consultarYo('a'.repeat(43))

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
  })

  it('responde 401 si la sesión se borró en el servidor', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()
    await baseDePruebas().delete(sesiones)

    const respuesta = await consultarYo(token)

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
  })

  it('responde 401 y borra la sesión si ya caducó', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()
    await baseDePruebas()
      .update(sesiones)
      .set({ expiraEn: new Date(Date.now() - 1000) })

    const respuesta = await consultarYo(token)

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
    expect(await baseDePruebas().select().from(sesiones)).toEqual([])
  })
})

describe('POST /api/auth/logout', () => {
  function cerrarSesion(token?: string) {
    const peticion = request(crearAppDePrueba()).post('/api/auth/logout')
    return token === undefined ? peticion : peticion.set('Cookie', `equitrak_sesion=${token}`)
  }

  it('responde 204, borra la sesión en el servidor y expira la cookie', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()

    const respuesta = await cerrarSesion(token)

    expect(respuesta.status).toBe(204)
    expect(cookieDeSesion(respuesta)).toMatch(
      /^equitrak_sesion=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax$/,
    )
    expect(await baseDePruebas().select().from(sesiones)).toEqual([])
  })

  it('invalida la sesión: el mismo token ya no autentica', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()

    await cerrarSesion(token)

    expect((await consultarYo(token)).status).toBe(401)
  })

  it('solo cierra la sesión de la cookie, no las otras de la misma cuenta', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()
    const otroToken = await tokenDeSesion()

    await cerrarSesion(token)

    expect((await consultarYo(otroToken)).status).toBe(200)
  })

  it('responde 204 y expira la cookie aunque no haya sesión', async () => {
    const respuesta = await cerrarSesion()

    expect(respuesta.status).toBe(204)
    expect(cookieDeSesion(respuesta)).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT')
  })
})

describe('POST /api/auth/contrasena', () => {
  function cambiarContrasena(token: string | undefined, datos: object) {
    const peticion = request(crearAppDePrueba()).post('/api/auth/contrasena').send(datos)
    return token === undefined ? peticion : peticion.set('Cookie', `equitrak_sesion=${token}`)
  }

  const contrasenaNueva = { password: 'nueva1234', passwordConfirm: 'nueva1234' }

  /** Cuenta con la contraseña temporal «prueba123» y una sesión iniciada con ella. */
  async function sesionTemporal() {
    const cuenta = await crearCuentaAprobada({ debeCambiarContrasena: true })
    return { cuenta, token: await tokenDeSesion() }
  }

  function listarClientes(token: string) {
    return request(crearAppDePrueba())
      .get('/api/clientes')
      .set('Cookie', `equitrak_sesion=${token}`)
  }

  it('con la contraseña temporal, la API solo permite cambiarla', async () => {
    const { token } = await sesionTemporal()

    const respuesta = await listarClientes(token)

    expect(respuesta.status).toBe(403)
    expect(respuesta.body.error.codigo).toBe('CONTRASENA_TEMPORAL')
  })

  it('cambia la contraseña y la sesión actual accede con normalidad', async () => {
    const { cuenta, token } = await sesionTemporal()

    const respuesta = await cambiarContrasena(token, contrasenaNueva)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id: cuenta.id, debeCambiarContrasena: false })
    expect(respuesta.body).not.toHaveProperty('hashContrasena')
    expect((await listarClientes(token)).status).toBe(200)
    const [guardada] = await baseDePruebas().select().from(personal)
    expect(guardada.debeCambiarContrasena).toBe(false)
    await expect(verificarContrasena('nueva1234', guardada.hashContrasena)).resolves.toBe(true)
  })

  it('después del cambio se entra con la contraseña nueva y no con la temporal', async () => {
    const { token } = await sesionTemporal()

    await cambiarContrasena(token, contrasenaNueva)

    expect((await iniciarSesion({ password: 'prueba123' })).status).toBe(401)
    const login = await iniciarSesion({ password: 'nueva1234' })
    expect(login.status).toBe(200)
    expect(login.body.debeCambiarContrasena).toBe(false)
  })

  it('cierra las otras sesiones de la cuenta y conserva la actual', async () => {
    const { token } = await sesionTemporal()
    const otroToken = await tokenDeSesion()

    await cambiarContrasena(token, contrasenaNueva)

    expect((await consultarYo(otroToken)).status).toBe(401)
    expect((await consultarYo(token)).status).toBe(200)
  })

  it('responde 400 con un mensaje por campo y no cambia nada si los datos no son válidos', async () => {
    const { token } = await sesionTemporal()

    const respuesta = await cambiarContrasena(token, { password: 'corta', passwordConfirm: 'otra' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      password: 'La contraseña debe tener al menos 8 caracteres.',
      passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
    })
    const [guardada] = await baseDePruebas().select().from(personal)
    expect(guardada.debeCambiarContrasena).toBe(true)
  })

  it('responde 400 en el campo de la contraseña si repite la temporal', async () => {
    const { token } = await sesionTemporal()

    const respuesta = await cambiarContrasena(token, {
      password: 'prueba123',
      passwordConfirm: 'prueba123',
    })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CONTRASENA_REPETIDA',
        mensaje: 'Revise los campos marcados.',
        campos: { password: 'La contraseña nueva debe ser distinta de la temporal.' },
      },
    })
    const [guardada] = await baseDePruebas().select().from(personal)
    expect(guardada.debeCambiarContrasena).toBe(true)
  })

  it('responde 409 si la contraseña de la cuenta no es temporal', async () => {
    await crearCuentaAprobada()
    const token = await tokenDeSesion()

    const respuesta = await cambiarContrasena(token, contrasenaNueva)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CONTRASENA_NO_TEMPORAL',
        mensaje: 'Su contraseña no es temporal; no hace falta cambiarla.',
      },
    })
    await expect(
      verificarContrasena(
        'prueba123',
        (await baseDePruebas().select().from(personal))[0].hashContrasena,
      ),
    ).resolves.toBe(true)
  })

  it('responde 401 sin sesión', async () => {
    const respuesta = await cambiarContrasena(undefined, contrasenaNueva)

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
  })
})
