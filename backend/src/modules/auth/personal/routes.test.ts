import type { DatosNuevoEmpleado } from '@equitrak/shared'
import { eq } from 'drizzle-orm'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../../test/base-de-pruebas.ts'
import { crearPersonal } from '../../../test/datos-de-prueba.ts'
import { cifrarContrasena, verificarContrasena } from '../contrasenas.ts'
import { personal, sesiones } from '../schema.ts'
import { generarToken, hashDelToken } from '../sesiones.ts'

type DatosPersonal = Partial<typeof personal.$inferInsert>

/** Guarda una sesión vigente del miembro y devuelve su cabecera Cookie. */
async function cookieDe(personalId: number): Promise<string> {
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  return `equitrak_sesion=${token}`
}

/** Miembro aprobado con una sesión abierta. */
async function conSesion(datos: DatosPersonal = {}) {
  const miembro = await crearPersonal({ estadoCuenta: 'aprobada', ...datos })
  return { miembro, cookie: await cookieDe(miembro.id) }
}

/** Peticiones a /api/personal con la cookie dada, o sin sesión. */
function api(cookie?: string) {
  const app = request(crearAppDePrueba())
  const firmar = <T extends request.Test>(peticion: T) =>
    cookie ? peticion.set('Cookie', cookie) : peticion

  return {
    listar: (consulta = '') => firmar(app.get(`/api/personal${consulta}`)),
    crear: (datos: object) => firmar(app.post('/api/personal').send(datos)),
    decidir: (id: number | string, datos: object) =>
      firmar(app.post(`/api/personal/${id}/aprobacion`).send(datos)),
    cambiar: (id: number | string, datos: object) =>
      firmar(app.patch(`/api/personal/${id}`).send(datos)),
    generarTemporal: (id: number | string) =>
      firmar(app.post(`/api/personal/${id}/contrasena-temporal`)),
  }
}

async function comoAdmin() {
  const { miembro: admin, cookie } = await conSesion({ rol: 'admin', nombreCompleto: 'Admin' })
  return { admin, ...api(cookie) }
}

/** Lo que responde GET /api/auth/yo con la cookie: 200 si la sesión sigue viva. */
async function estadoDeLaSesion(cookie: string): Promise<number> {
  const respuesta = await request(crearAppDePrueba()).get('/api/auth/yo').set('Cookie', cookie)
  return respuesta.status
}

/** Cuenta con la contraseña «prueba123» que inicia sesión con su correo. */
async function crearConContrasena(datos: DatosPersonal) {
  return crearPersonal({ hashContrasena: await cifrarContrasena('prueba123'), ...datos })
}

function iniciarSesion(correo: string, password = 'prueba123') {
  return request(crearAppDePrueba())
    .post('/api/auth/login')
    .send({ identifier: correo, password, remember: false })
}

async function sesionesDe(personalId: number) {
  return baseDePruebas().select().from(sesiones).where(eq(sesiones.personalId, personalId))
}

const accesoDenegado = {
  error: { codigo: 'ACCESO_DENEGADO', mensaje: 'No tiene permiso para realizar esta acción.' },
}

const noEncontrado = {
  error: { codigo: 'NO_ENCONTRADO', mensaje: 'El miembro del personal no existe.' },
}

describe('protección de /api/personal', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await api().listar()

    expect(respuesta.status).toBe(401)
  })

  it.each([
    ['GET /api/personal', (cliente: ReturnType<typeof api>) => cliente.listar()],
    [
      'POST /api/personal/:id/aprobacion',
      (cliente: ReturnType<typeof api>, id: number) => cliente.decidir(id, { decision: 'aprobar' }),
    ],
    [
      'PATCH /api/personal/:id',
      (cliente: ReturnType<typeof api>, id: number) => cliente.cambiar(id, { activo: false }),
    ],
    [
      'POST /api/personal/:id/contrasena-temporal',
      (cliente: ReturnType<typeof api>, id: number) => cliente.generarTemporal(id),
    ],
  ])('un empleado recibe 403 en %s y no cambia nada', async (_ruta, pedir) => {
    const { cookie } = await conSesion({ rol: 'empleado' })
    const pendiente = await crearPersonal()

    const respuesta = await pedir(api(cookie), pendiente.id)

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    const [guardado] = await baseDePruebas()
      .select()
      .from(personal)
      .where(eq(personal.id, pendiente.id))
    expect(guardado).toMatchObject({ estadoCuenta: 'pendiente', activo: true })
  })
})

describe('GET /api/personal', () => {
  it('lista al personal ordenado por nombre, sin la contraseña, con los datos para paginar', async () => {
    const { admin, listar } = await comoAdmin()
    const pendiente = await crearPersonal({
      nombreCompleto: 'Carla Mejía',
      correo: 'carla@gmail.com',
    })

    const respuesta = await listar()

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      datos: [
        {
          id: admin.id,
          nombreCompleto: 'Admin',
          correo: admin.correo,
          telefono: admin.telefono,
          rol: 'admin',
          estadoCuenta: 'aprobada',
          activo: true,
        },
        {
          id: pendiente.id,
          nombreCompleto: 'Carla Mejía',
          correo: 'carla@gmail.com',
          telefono: pendiente.telefono,
          rol: 'empleado',
          estadoCuenta: 'pendiente',
          activo: true,
        },
      ],
      pagina: 1,
      limite: 20,
      total: 2,
    })
  })

  it('con ?estado=pendiente lista solo las cuentas pendientes sin rechazar', async () => {
    const { listar } = await comoAdmin()
    const pendiente = await crearPersonal({ nombreCompleto: 'Beto' })
    await crearPersonal({ nombreCompleto: 'Rechazado', activo: false })
    await crearPersonal({ nombreCompleto: 'Empleado', estadoCuenta: 'aprobada' })

    const respuesta = await listar('?estado=pendiente')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ total: 1, datos: [{ id: pendiente.id }] })
  })

  it('pagina con ?pagina=&limite=', async () => {
    const { listar } = await comoAdmin()
    await crearPersonal({ nombreCompleto: 'Beto' })
    const carla = await crearPersonal({ nombreCompleto: 'Carla' })

    const respuesta = await listar('?pagina=3&limite=1')

    expect(respuesta.body).toMatchObject({
      pagina: 3,
      limite: 1,
      total: 3,
      datos: [{ id: carla.id }],
    })
  })

  it.each(['?pagina=0', '?pagina=abc', '?limite=0', '?limite=101', '?estado=aprobada'])(
    'responde 400 con la consulta %s',
    async (consulta) => {
      const { listar } = await comoAdmin()

      const respuesta = await listar(consulta)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error.codigo).toBe('VALIDACION')
    },
  )
})

describe('POST /api/personal', () => {
  function datosEmpleado(datos: Partial<DatosNuevoEmpleado> = {}): DatosNuevoEmpleado {
    return {
      name: 'Luis Mejía',
      phone: '9999-1234',
      email: '',
      password: 'clave123',
      passwordConfirm: 'clave123',
      ...datos,
    }
  }

  it('responde 201 con un empleado aprobado y activo, sin correo', async () => {
    const { crear } = await comoAdmin()

    const respuesta = await crear(datosEmpleado())

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      nombreCompleto: 'Luis Mejía',
      correo: null,
      telefono: '9999-1234',
      rol: 'empleado',
      estadoCuenta: 'aprobada',
      activo: true,
    })
  })

  it('guarda la contraseña cifrada, definitiva y sin devolverla', async () => {
    const { crear } = await comoAdmin()

    const respuesta = await crear(
      datosEmpleado({ password: ' clave123 ', passwordConfirm: ' clave123 ' }),
    )

    const [guardado] = await baseDePruebas()
      .select()
      .from(personal)
      .where(eq(personal.id, respuesta.body.id))
    await expect(verificarContrasena(' clave123 ', guardado.hashContrasena)).resolves.toBe(true)
    expect(guardado.debeCambiarContrasena).toBe(false)
    expect(JSON.stringify(respuesta.body)).not.toContain('clave123')
  })

  it('guarda el correo en minúsculas y sin espacios externos en ningún campo', async () => {
    const { crear } = await comoAdmin()

    const respuesta = await crear(
      datosEmpleado({ name: ' Luis Mejía ', phone: ' 9999-1234 ', email: ' Luis@Gmail.com ' }),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({
      nombreCompleto: 'Luis Mejía',
      telefono: '9999-1234',
      correo: 'luis@gmail.com',
    })
  })

  it('responde 409 con el error en el teléfono si ya está registrado, aunque se escriba distinto', async () => {
    const { crear } = await comoAdmin()
    await crearPersonal({ telefono: '9999-1234' })

    const respuesta = await crear(datosEmpleado({ phone: '+504 9999 1234' }))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'TELEFONO_REGISTRADO',
        mensaje: 'Revise los campos marcados.',
        campos: { phone: 'Ya existe una cuenta con este teléfono.' },
      },
    })
  })

  it('responde 409 con el error en el correo si ya está registrado', async () => {
    const { crear } = await comoAdmin()
    await crearPersonal({ correo: 'luis@gmail.com' })

    const respuesta = await crear(datosEmpleado({ email: 'LUIS@gmail.com' }))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'CORREO_REGISTRADO',
      campos: { email: 'Ya existe una cuenta con este correo electrónico.' },
    })
  })

  it('responde 400 con un mensaje por campo y no crea la cuenta si los datos no son válidos', async () => {
    const { crear } = await comoAdmin()

    const respuesta = await crear(datosEmpleado({ phone: '123', passwordConfirm: 'otra1234' }))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos: {
        phone: 'Por favor, ingrese un número de teléfono válido.',
        passwordConfirm: 'Las contraseñas no coinciden. Por favor, verifíquelas.',
      },
    })
    expect(await baseDePruebas().select().from(personal)).toHaveLength(1)
  })

  it('un empleado recibe 403 y no se crea la cuenta', async () => {
    const { cookie } = await conSesion({ rol: 'empleado' })

    const respuesta = await api(cookie).crear(datosEmpleado())

    expect(respuesta.status).toBe(403)
    expect(respuesta.body).toEqual(accesoDenegado)
    expect(await baseDePruebas().select().from(personal)).toHaveLength(1)
  })
})

describe('POST /api/personal/:id/aprobacion', () => {
  it('aprueba una cuenta pendiente, que ya puede iniciar sesión', async () => {
    const { decidir } = await comoAdmin()
    const cuenta = await crearConContrasena({ correo: 'nueva@gmail.com' })

    const respuesta = await decidir(cuenta.id, { decision: 'aprobar' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id: cuenta.id, estadoCuenta: 'aprobada', activo: true })
    expect(respuesta.body).not.toHaveProperty('hashContrasena')
    expect((await iniciarSesion('nueva@gmail.com')).status).toBe(200)
  })

  it('rechaza una cuenta pendiente: queda inactiva, no se borra y no puede iniciar sesión', async () => {
    const { decidir, listar } = await comoAdmin()
    const cuenta = await crearConContrasena({ correo: 'nueva@gmail.com' })

    const respuesta = await decidir(cuenta.id, { decision: 'rechazar' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: cuenta.id,
      estadoCuenta: 'pendiente',
      activo: false,
    })
    const login = await iniciarSesion('nueva@gmail.com')
    expect(login.status).toBe(403)
    expect(login.body.error.codigo).toBe('CUENTA_INACTIVA')
    expect((await listar('?estado=pendiente')).body.total).toBe(0)
  })

  it('aprueba una cuenta rechazada y la vuelve a activar', async () => {
    const { decidir } = await comoAdmin()
    const cuenta = await crearPersonal({ activo: false })

    const respuesta = await decidir(cuenta.id, { decision: 'aprobar' })

    expect(respuesta.body).toMatchObject({ estadoCuenta: 'aprobada', activo: true })
  })

  it.each(['aprobar', 'rechazar'])(
    'responde 409 al %s una cuenta ya aprobada, sin cambiarla',
    async (decision) => {
      const { decidir } = await comoAdmin()
      const cuenta = await crearPersonal({ estadoCuenta: 'aprobada' })

      const respuesta = await decidir(cuenta.id, { decision })

      expect(respuesta.status).toBe(409)
      expect(respuesta.body).toEqual({
        error: { codigo: 'CUENTA_NO_PENDIENTE', mensaje: 'La cuenta ya está aprobada.' },
      })
      const [guardada] = await baseDePruebas()
        .select()
        .from(personal)
        .where(eq(personal.id, cuenta.id))
      expect(guardada.activo).toBe(true)
    },
  )

  it('responde 400 si la decisión no es válida', async () => {
    const { decidir } = await comoAdmin()
    const cuenta = await crearPersonal()

    const respuesta = await decidir(cuenta.id, { decision: 'borrar' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      decision: 'Indique si aprueba o rechaza la cuenta.',
    })
  })

  it.each([999, 'abc', 0])('responde 404 con el id %j', async (id) => {
    const { decidir } = await comoAdmin()

    const respuesta = await decidir(id, { decision: 'aprobar' })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })
})

describe('PATCH /api/personal/:id', () => {
  it('cambia el rol de un empleado a admin y borra sus sesiones', async () => {
    const { cambiar } = await comoAdmin()
    const { miembro, cookie } = await conSesion({ rol: 'empleado' })

    const respuesta = await cambiar(miembro.id, { rol: 'admin' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id: miembro.id, rol: 'admin', activo: true })
    expect(await sesionesDe(miembro.id)).toEqual([])
    expect(await estadoDeLaSesion(cookie)).toBe(401)
  })

  it('quita el rol de admin a otro admin', async () => {
    const { cambiar } = await comoAdmin()
    const { miembro } = await conSesion({ rol: 'admin' })

    const respuesta = await cambiar(miembro.id, { rol: 'empleado' })

    expect(respuesta.body).toMatchObject({ rol: 'empleado' })
  })

  it('desactiva a un miembro, que pierde la sesión en su siguiente petición y no puede volver a entrar', async () => {
    const { admin, cambiar } = await comoAdmin()
    const miembro = await crearConContrasena({ correo: 'beto@gmail.com', estadoCuenta: 'aprobada' })
    const cookie = await cookieDe(miembro.id)

    const respuesta = await cambiar(miembro.id, { activo: false })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ id: miembro.id, activo: false })
    expect(await estadoDeLaSesion(cookie)).toBe(401)
    expect((await iniciarSesion('beto@gmail.com')).status).toBe(403)
    expect(await sesionesDe(admin.id)).toHaveLength(1)
  })

  it('reactiva a un miembro desactivado, que vuelve a iniciar sesión', async () => {
    const { cambiar } = await comoAdmin()
    const miembro = await crearConContrasena({
      correo: 'beto@gmail.com',
      estadoCuenta: 'aprobada',
      activo: false,
    })

    const respuesta = await cambiar(miembro.id, { activo: true })

    expect(respuesta.body).toMatchObject({ activo: true })
    expect((await iniciarSesion('beto@gmail.com')).status).toBe(200)
  })

  it.each<[string, object]>([
    ['desactivarse', { activo: false }],
    ['quitarse el rol de admin', { rol: 'empleado' }],
  ])('un admin no puede %s a sí mismo', async (_caso, cambio) => {
    const { admin, cambiar } = await comoAdmin()

    const respuesta = await cambiar(admin.id, cambio)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CAMBIO_PROPIO',
        mensaje: 'No puede desactivarse ni quitarse el rol de admin a sí mismo.',
      },
    })
    const [guardado] = await baseDePruebas()
      .select()
      .from(personal)
      .where(eq(personal.id, admin.id))
    expect(guardado).toMatchObject({ rol: 'admin', activo: true })
    expect(await sesionesDe(admin.id)).toHaveLength(1)
  })

  it('un cambio que no altera nada en la propia cuenta responde 200 y conserva la sesión', async () => {
    const { admin, cambiar } = await comoAdmin()

    const respuesta = await cambiar(admin.id, { rol: 'admin', activo: true })

    expect(respuesta.status).toBe(200)
    expect(await sesionesDe(admin.id)).toHaveLength(1)
  })

  it('responde 409 con una cuenta pendiente, que se aprueba o rechaza aparte', async () => {
    const { cambiar } = await comoAdmin()
    const pendiente = await crearPersonal()

    const respuesta = await cambiar(pendiente.id, { rol: 'admin' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CUENTA_PENDIENTE',
        mensaje: 'Apruebe o rechace la cuenta antes de cambiarla.',
      },
    })
  })

  it('responde 400 si no hay nada que cambiar', async () => {
    const { cambiar } = await comoAdmin()
    const miembro = await crearPersonal({ estadoCuenta: 'aprobada' })

    const respuesta = await cambiar(miembro.id, {})

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      datos: 'Indique el rol o el estado que desea cambiar.',
    })
  })

  it('responde 404 si el miembro no existe', async () => {
    const { cambiar } = await comoAdmin()

    const respuesta = await cambiar(999, { activo: false })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })
})

describe('POST /api/personal/:id/contrasena-temporal', () => {
  async function guardadoDe(id: number) {
    const [fila] = await baseDePruebas().select().from(personal).where(eq(personal.id, id))
    return fila
  }

  it('genera una contraseña temporal, la devuelve una sola vez y guarda solo su hash', async () => {
    const { generarTemporal } = await comoAdmin()
    const miembro = await crearConContrasena({ correo: 'beto@gmail.com', estadoCuenta: 'aprobada' })

    const respuesta = await generarTemporal(miembro.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.get('Cache-Control')).toBe('no-store')
    expect(respuesta.body).toEqual({
      miembro: expect.objectContaining({ id: miembro.id, activo: true }),
      contrasenaTemporal: expect.stringMatching(/^[A-Za-z2-9]{12}$/),
    })
    expect(respuesta.body.miembro).not.toHaveProperty('hashContrasena')
    const guardado = await guardadoDe(miembro.id)
    expect(guardado.debeCambiarContrasena).toBe(true)
    expect(guardado.hashContrasena).not.toContain(respuesta.body.contrasenaTemporal)
    await expect(
      verificarContrasena(respuesta.body.contrasenaTemporal, guardado.hashContrasena),
    ).resolves.toBe(true)
  })

  it('borra las sesiones del miembro y no las del admin', async () => {
    const { admin, generarTemporal } = await comoAdmin()
    const { miembro, cookie } = await conSesion()

    await generarTemporal(miembro.id)

    expect(await sesionesDe(miembro.id)).toEqual([])
    expect(await estadoDeLaSesion(cookie)).toBe(401)
    expect(await sesionesDe(admin.id)).toHaveLength(1)
  })

  it('el miembro entra con la temporal, no con la anterior, y debe cambiarla', async () => {
    const { generarTemporal } = await comoAdmin()
    const miembro = await crearConContrasena({ correo: 'beto@gmail.com', estadoCuenta: 'aprobada' })

    const { contrasenaTemporal } = (await generarTemporal(miembro.id)).body

    expect((await iniciarSesion('beto@gmail.com')).status).toBe(401)
    const login = await iniciarSesion('beto@gmail.com', contrasenaTemporal)
    expect(login.status).toBe(200)
    expect(login.body.debeCambiarContrasena).toBe(true)
  })

  it('genera una contraseña distinta cada vez', async () => {
    const { generarTemporal } = await comoAdmin()
    const miembro = await crearPersonal({ estadoCuenta: 'aprobada' })

    const primera = await generarTemporal(miembro.id)
    const segunda = await generarTemporal(miembro.id)

    expect(segunda.status).toBe(200)
    expect(segunda.body.contrasenaTemporal).not.toBe(primera.body.contrasenaTemporal)
  })

  it.each<[string, DatosPersonal, string, string]>([
    [
      'una cuenta pendiente',
      { estadoCuenta: 'pendiente' },
      'CUENTA_PENDIENTE',
      'Apruebe o rechace la cuenta antes de cambiarla.',
    ],
    [
      'una cuenta inactiva',
      { estadoCuenta: 'aprobada', activo: false },
      'CUENTA_INACTIVA',
      'Reactive la cuenta antes de generar una contraseña temporal.',
    ],
  ])('responde 409 con %s, sin cambiarla', async (_caso, datos, codigo, mensaje) => {
    const { generarTemporal } = await comoAdmin()
    const miembro = await crearPersonal(datos)

    const respuesta = await generarTemporal(miembro.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({ error: { codigo, mensaje } })
    const guardado = await guardadoDe(miembro.id)
    expect(guardado.hashContrasena).toBe(miembro.hashContrasena)
    expect(guardado.debeCambiarContrasena).toBe(false)
  })

  it('un admin no puede generarse una contraseña temporal a sí mismo', async () => {
    const { admin, generarTemporal } = await comoAdmin()

    const respuesta = await generarTemporal(admin.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'CAMBIO_PROPIO',
        mensaje: 'No puede generarse una contraseña temporal a sí mismo.',
      },
    })
    expect(await sesionesDe(admin.id)).toHaveLength(1)
    expect((await guardadoDe(admin.id)).debeCambiarContrasena).toBe(false)
  })

  it.each([999, 'abc', 0])('responde 404 con el id %j', async (id) => {
    const { generarTemporal } = await comoAdmin()

    const respuesta = await generarTemporal(id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual(noEncontrado)
  })
})
